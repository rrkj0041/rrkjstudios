// Game rules and vehicle physics. No rendering in here, so test/levels.test.mjs can run it in Node.
import { Body, Box, ContactMaterial, Material, RaycastVehicle, SAPBroadphase, Vec3, World } from 'cannon-es';

export const DT = 1 / 60;
export const ROAD_W = 14;
export const SLAB = 1; // road thickness
const FALL_DEPTH = 14; // how far below the road counts as a fall

export function buildTrack(def) {
  const t = { pieces: [], coins: [], pads: [], walls: [], crates: [], ice: [], jumps: [], gaps: [], checkpoints: [], profile: [{ z: 0, y: 0 }] };
  let z = 0;
  let y = 0;
  let lastCheckpoint = 0;
  const flat = (len, w = ROAD_W, open = false) => {
    t.pieces.push({ x: 0, y: y - SLAB / 2, z: z + len / 2, sx: w, sy: SLAB, sz: len, rotX: 0, z0: z, z1: z + len, y0: y, y1: y, open });
    z += len;
    t.profile.push({ z, y });
  };
  flat(def.start);
  for (const s of def.segments) {
    const at = z + (s.dz ?? 0);
    if (s.t === 'flat') {
      if (s.len >= 16 && !s.open && z - lastCheckpoint > 130) {
        t.checkpoints.push({ z: z + 4, y });
        lastCheckpoint = z;
      }
      flat(s.len, s.w, s.open);
    } else if (s.t === 'ramp') {
      const a = Math.atan2(s.rise, s.len);
      const ny = Math.cos(a);
      const nz = -Math.sin(a);
      t.pieces.push({
        x: 0, y: y + s.rise / 2 - (ny * SLAB) / 2, z: z + s.len / 2 - (nz * SLAB) / 2,
        sx: ROAD_W, sy: SLAB, sz: Math.hypot(s.len, s.rise) + 0.3, rotX: -a, z0: z, z1: z + s.len, y0: y, y1: y + s.rise, ramp: s.rise,
      });
      if (s.rise > 1.5) t.jumps.push({ z0: z, z1: z + s.len, y0: y, y1: y + s.rise });
      z += s.len;
      y += s.rise;
      t.profile.push({ z, y });
    } else if (s.t === 'gap') {
      t.gaps.push({ z0: z, z1: z + s.len, y0: y, y1: y - (s.drop ?? 0) });
      z += s.len;
      y -= s.drop ?? 0;
      t.profile.push({ z, y });
    } else if (s.t === 'coins') {
      // Coins sit above whatever road ends up under them, so heights are filled in at the end.
      for (let i = 0; i < s.n; i++) {
        const wave = s.wave ? Math.sin((i / Math.max(1, s.n - 1)) * Math.PI * 2) * s.wave : 0;
        t.coins.push({ x: (s.x ?? 0) + wave, z: at + i * s.spacing, h: s.height });
      }
    } else if (s.t === 'pad') t.pads.push({ x: s.x, z: at, y });
    else if (s.t === 'wall') t.walls.push({ x: s.x, z: at, y, w: s.w });
    else if (s.t === 'crates') t.crates.push({ x: s.x, z: at, y, n: s.n });
    else if (s.t === 'ice') t.ice.push({ z0: at, z1: at + s.len, y });
  }
  t.finishZ = z;
  flat(46);
  for (const c of t.coins) c.y = lineY(t, c.z) + c.h;
  for (const p of t.pads) p.y = lineY(t, p.z);
  return t;
}

// Height of the ideal road line at z. Gaps are bridged with a straight line.
export function lineY(track, z) {
  const p = track.profile;
  let hi = p.length - 1;
  if (z <= p[0].z) return p[0].y;
  if (z >= p[hi].z) return p[hi].y;
  let lo = 0;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p[m].z <= z) lo = m;
    else hi = m;
  }
  const a = p[lo];
  const b = p[hi];
  return a.y + ((b.y - a.y) * (z - a.z)) / (b.z - a.z || 1);
}

export const pieceAt = (track, z) => track.pieces.find((p) => z >= p.z0 && z <= p.z1);

export const BASE_STATS = { engine: 700, boostForce: 2400, grip: 2.2, suspension: 0.35, stiffness: 45 };

const X_AXIS = new Vec3(1, 0, 0);
const wrap = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);

export class Sim {
  constructor(def, stats = BASE_STATS) {
    this.def = def;
    this.stats = stats;
    this.track = buildTrack(def);
    this.world = new World({ gravity: new Vec3(0, -22, 0) });
    this.world.defaultContactMaterial.friction = 0.3;
    this.world.broadphase = new SAPBroadphase(this.world);
    this.world.broadphase.axisIndex = 2;

    const car = new Material('car');
    const slick = new Material('slick'); // side walls: slide along instead of catching
    this.world.addContactMaterial(new ContactMaterial(car, slick, { friction: 0, restitution: 0.1 }));

    for (const p of this.track.pieces) {
      this.#box(p.x, p.y, p.z, p.sx, p.sy, p.sz, p.rotX);
      if (p.open) continue;
      for (const s of [-1, 1]) {
        const x = s * (ROAD_W / 2 + 1.6);
        this.#box(x, p.y + 2.5 * Math.cos(p.rotX), p.z + 2.5 * Math.sin(p.rotX), 3, 5, p.sz, p.rotX, slick);
      }
    }
    for (const w of this.track.walls) this.#box(w.x, w.y + 0.6, w.z, w.w, 1.2, 1.4, 0, slick);

    this.coinsGot = new Set();
    this.padsHit = new Set();
    this.cratesHit = new Set();
    this.events = []; // things the renderer reacts to; drained with takeEvents()
    this.finished = false;
    this.fell = false;
    this.boostLeft = 1;
    this.airTime = 0;
    this.flips = 0;
    this.flipAcc = 0;
    this.prevPitch = 0;
    this.tiltArmed = false;
    this.bigAirs = 0;
    this.stuck = 0;
    this.checkpoint = -1;
    this.acc = 0;
    this.#buildVehicle(car);
    this.prev = {};
    this.#remember();
  }

  #box(x, y, z, sx, sy, sz, rotX, material) {
    const b = new Body({ mass: 0, shape: new Box(new Vec3(sx / 2, sy / 2, sz / 2)), material });
    b.position.set(x, y, z);
    b.quaternion.setFromAxisAngle(X_AXIS, rotX);
    b.updateAABB();
    this.world.addBody(b);
  }

  #buildVehicle(material) {
    this.chassis = new Body({ mass: 150, shape: new Box(new Vec3(0.9, 0.35, 1.8)), material });
    this.chassis.position.set(0, 1.2, 4);
    this.chassis.angularDamping = 0.5;
    this.vehicle = new RaycastVehicle({ chassisBody: this.chassis, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
    for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) {
      this.vehicle.addWheel({
        radius: 0.5,
        directionLocal: new Vec3(0, -1, 0),
        suspensionStiffness: this.stats.stiffness,
        suspensionRestLength: this.stats.suspension,
        frictionSlip: this.stats.grip,
        dampingRelaxation: 2.5,
        dampingCompression: 4.4,
        maxSuspensionForce: 1e5,
        rollInfluence: 0.01,
        axleLocal: new Vec3(-1, 0, 0),
        chassisConnectionPointLocal: new Vec3(x, -0.1, z),
        maxSuspensionTravel: 0.4,
        customSlidingRotationalSpeed: -30,
        useCustomSlidingRotationalSpeed: true,
      });
    }
    this.vehicle.addToWorld(this.world);
  }

  get z() { return this.chassis.position.z; }
  get speed() { return this.chassis.velocity.length(); }
  get grounded() { return this.vehicle.wheelInfos.filter((w) => w.isInContact).length; }
  get progress() { return Math.max(0, Math.min(1, this.z / this.track.finishZ)); }
  takeEvents() { return this.events.splice(0); }

  step(dt, input) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= DT) {
      this.#remember();
      this.#fixed(input);
      this.acc -= DT;
    }
  }

  // State before the latest step. The renderer blends from here by alpha, for smooth motion at any refresh rate.
  get alpha() { return Math.min(1, this.acc / DT); }
  #remember() {
    const { position: p, quaternion: q } = this.chassis;
    Object.assign(this.prev, { x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w });
  }

  // Put the buggy back on the road, upright and still. Used by checkpoints and rescues.
  place(z) {
    const c = this.chassis;
    c.position.set(0, lineY(this.track, z) + 1.2, z);
    c.quaternion.set(0, 0, 0, 1);
    c.velocity.setZero();
    c.angularVelocity.setZero();
    this.fell = false;
    this.stuck = 0;
    this.flipAcc = 0;
    this.airTime = 0;
    this.boostLeft = 1;
    this.#remember();
  }

  // Closest place at or behind z that is flat, walled, and leaves room to build up speed again.
  safeZ(z) {
    const ok = this.track.pieces.filter((p) => p.y0 === p.y1 && !p.open && p.z1 - p.z0 >= 14 && p.z0 + 5 <= z);
    const p = ok[ok.length - 1] ?? this.track.pieces[0];
    return p.z0 + 5;
  }

  respawnAtCheckpoint() {
    this.padsHit.clear();
    this.place(this.track.checkpoints[this.checkpoint]?.z ?? 4);
  }

  #fixed(input) {
    const { chassis, vehicle, track, stats } = this;
    const vz = chassis.velocity.z;
    const steer = -input.steer * Math.max(0.12, 0.45 - Math.abs(vz) * 0.008);
    vehicle.setSteeringValue(steer, 0);
    vehicle.setSteeringValue(steer, 1);

    // The brake pedal also reverses once the buggy has stopped, so you can back out of a corner.
    const reversing = input.brake > 0 && vz < 1.5;
    const force = reversing ? (vz > -8 ? -stats.engine * 0.5 : 0) : vz < 30 ? input.gas * stats.engine : 0;
    for (let i = 0; i < 4; i++) {
      vehicle.applyEngineForce(-force * 0.5, i);
      vehicle.setBrake(reversing ? 0 : input.brake * 60, i);
    }

    const wheels = this.grounded;
    if (input.boost && this.boostLeft > 0) {
      this.boostLeft = Math.max(0, this.boostLeft - DT / 2.5);
      if (vz < 38) chassis.applyLocalForce(new Vec3(0, 0, stats.boostForce), new Vec3(0, 0, 0));
    } else if (!input.boost && wheels > 0) this.boostLeft = Math.min(1, this.boostLeft + DT / 9);

    const fwd = chassis.vectorToWorldFrame(new Vec3(0, 0, 1));
    const up = chassis.vectorToWorldFrame(new Vec3(0, 1, 0));
    const right = chassis.vectorToWorldFrame(new Vec3(1, 0, 0));
    const pitch = Math.atan2(fwd.y, fwd.z);
    const spin = chassis.angularVelocity;

    if (wheels === 0) {
      this.flipAcc += wrap(pitch - this.prevPitch);
      if (Math.abs(this.flipAcc) >= Math.PI * 1.8) {
        this.flips++;
        this.flipAcc = 0;
        this.events.push({ type: 'flip', n: this.flips });
      }
      this.airTime += DT;
      // Tilting is a deliberate move: a pedal already held at take-off does nothing, a pedal pressed
      // again in the air tilts the buggy. Left alone, the nose settles along the flight path.
      if (input.tilt === 0) this.tiltArmed = true;
      if (this.tiltArmed && input.tilt) spin.x -= input.tilt * 0.13;
      else {
        const level = Math.atan2(chassis.velocity.y, Math.max(6, vz)) * 0.45;
        spin.x += (wrap(pitch - level) * 9 - spin.x * 3.4) * DT;
      }
      spin.z = spin.z * 0.95 - right.y * 6 * DT;
      spin.y = spin.y * 0.95 - fwd.x * 4 * DT;
    } else {
      if (this.airTime > 1.05 && up.y > 0.5) {
        this.bigAirs++;
        this.events.push({ type: 'bigair', time: this.airTime });
      }
      this.flipAcc = 0;
      this.airTime = 0;
      this.tiltArmed = false;
      // Straighten up gently when nobody is steering, so the buggy does not wander off line.
      if (!input.steer && vz > 4) spin.y -= (fwd.x * 3 + spin.y * 1.5) * DT;
      const z = chassis.position.z;
      const ice = track.ice.some((i) => z > i.z0 && z < i.z1);
      for (const w of vehicle.wheelInfos) w.frictionSlip = ice ? 0.75 : stats.grip;
    }
    this.prevPitch = pitch;

    this.world.step(DT);
    this.#rules(up, input);
  }

  #rules(up, input) {
    const { track, chassis } = this;
    const p = chassis.position;
    track.coins.forEach((c, i) => {
      if (this.coinsGot.has(i) || Math.abs(c.z - p.z) > 3) return;
      if (Math.hypot(p.x - c.x, (p.y - c.y) * 0.8, p.z - c.z) < 2.2) {
        this.coinsGot.add(i);
        this.events.push({ type: 'coin', i, x: c.x, y: c.y, z: c.z });
      }
    });
    track.pads.forEach((s, i) => {
      if (this.padsHit.has(i) || Math.abs(s.z - p.z) > 2.6 || Math.abs(s.x - p.x) > 2.8 || p.y - s.y > 1.8) return;
      this.padsHit.add(i);
      chassis.velocity.z = Math.max(chassis.velocity.z, Math.min(33, chassis.velocity.z + 9));
      this.boostLeft = Math.min(1, this.boostLeft + 0.35);
      this.events.push({ type: 'pad', x: s.x, y: s.y, z: s.z });
    });
    track.crates.forEach((c, i) => {
      if (this.cratesHit.has(i) || Math.abs(c.z - p.z) > 2.6 || Math.abs(c.x - p.x) > 2.4 || p.y - c.y > 2.6) return;
      this.cratesHit.add(i);
      chassis.velocity.z *= 0.9;
      this.events.push({ type: 'crates', i, x: c.x, y: c.y, z: c.z });
    });
    track.checkpoints.forEach((c, i) => {
      if (i <= this.checkpoint || p.z < c.z) return;
      this.checkpoint = i;
      this.events.push({ type: 'checkpoint', y: c.y, z: c.z });
    });

    // Missed a jump: stay inside the gap instead of sliding through the ground on the far side.
    if (p.y < lineY(track, p.z) - 2) {
      const g = track.gaps.find((k) => p.z > k.z1 - 1.8 && p.z < k.z1 + 4);
      if (g && p.y < g.y1 - 1.5) {
        p.z = g.z1 - 1.8;
        this.chassis.velocity.z = Math.min(0, this.chassis.velocity.z * -0.15);
      }
    }
    if (this.finished || this.fell) return;
    if (p.z >= track.finishZ) this.finished = true;
    else if (p.y < lineY(track, p.z) - FALL_DEPTH) this.fell = true;
    else if ((up.y < 0.35 && this.speed < 4) || ((input.gas || input.brake) && this.speed < 1)) {
      // On its roof or side, or hung up on the edge of a drop with the pedal down.
      // The old build left the player stuck here for good.
      this.stuck += DT;
      if (this.stuck > (up.y < 0.35 ? 1.1 : 2)) {
        this.place(this.safeZ(p.z));
        this.events.push({ type: 'rescue' });
      }
    } else this.stuck = 0;
  }
}
