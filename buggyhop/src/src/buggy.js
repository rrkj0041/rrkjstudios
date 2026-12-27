// The buggy model. +z is forward. Eight cars share one chassis and differ in kit, colours and finish.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, FONT } from './kit.js';

// What each car carries on top of the shared chassis.
const KIT = {
  pebble: { no: 1, wing: 1 },
  hopper: { no: 2, rack: true },
  biscuit: { no: 3, wing: 1, lights: true },
  zap: { no: 4, wing: 2, fins: true },
  tumbler: { no: 5, rack: true, bull: true },
  mossy: { no: 6, wing: 1, bull: true, lights: true },
  rocketail: { no: 7, wing: 2, rockets: true, fins: true },
  goldcomet: { no: 8, wing: 2, rockets: true, lights: true, gold: true },
};
const WHEELS = [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]];

const rbox = (x, y, z, r = 0.06, seg = 1) => new RoundedBoxGeometry(x, y, z, seg, r);
const tube = (points, r = 0.045, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.25), points.length * 4, r, 7, closed);

// Side profile (z, y) extruded across the car.
function profile(points, width, bevel, creased = 0.7) {
  const s = new THREE.Shape();
  points.forEach((p, i) => {
    if (!i) s.moveTo(p[0], p[1]);
    else if (p.length === 4) s.quadraticCurveTo(...p);
    else s.lineTo(p[0], p[1]);
  });
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return toCreasedNormals(g, creased);
}

function fender(front) {
  const s = new THREE.Shape();
  const [a0, a1] = front ? [0.12, 0.86] : [0.1, 0.92];
  s.absarc(0, 0, 0.76, Math.PI * a0, Math.PI * a1, false);
  s.absarc(0, 0, 0.67, Math.PI * a1, Math.PI * a0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3, curveSegments: 18 });
  g.translate(0, 0, -0.2);
  g.rotateY(-Math.PI / 2);
  return toCreasedNormals(g, 0.7);
}

// Collects geometry per material so that the finished car is a handful of draw calls.
class Builder {
  sets = new Map();
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    if (!this.sets.has(mat)) this.sets.set(mat, []);
    this.sets.get(mat).push(g);
    return this;
  }
  mirror(mat, geo, p, r = [0, 0, 0]) {
    this.add(mat, geo, p, r);
    return this.add(mat, geo, [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]]);
  }
  build(group, cast = true) {
    for (const [mat, list] of this.sets) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast && !mat.transparent;
      m.receiveShadow = !mat.transparent;
      m.frustumCulled = false;
      group.add(m);
    }
    return group;
  }
}

function makeWheel(mats) {
  const b = new Builder();
  const w = 0.24;
  const profilePts = [[0.3, -w * 0.9], [0.42, -w], [0.48, -w * 0.82], [0.5, -w * 0.4], [0.5, w * 0.4], [0.48, w * 0.82], [0.42, w], [0.3, w * 0.9]].map(([x, y]) => new THREE.Vector2(x, y));
  b.add(mats.rubber, new THREE.LatheGeometry(profilePts, 28), [0, 0, 0], [0, 0, Math.PI / 2]);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.17, 0.07, 0.1).rotateY(s * 0.45).translate(s * 0.12, 0.5, 0).rotateX(a + (s > 0 ? 0.17 : 0));
      b.add(mats.rubber, g);
    }
  }
  for (const s of [-1, 1]) {
    b.add(mats.chrome, new THREE.TorusGeometry(0.31, 0.03, 8, 26), [s * 0.215, 0, 0], [0, Math.PI / 2, 0]);
    b.add(mats.dark, new THREE.CircleGeometry(0.3, 22), [s * 0.12, 0, 0], [0, (s * Math.PI) / 2, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.add(mats.rim, rbox(0.05, 0.27, 0.085, 0.02).translate(s * 0.18, 0.165, 0).rotateX(a));
    }
    b.add(mats.rim, new THREE.CylinderGeometry(0.075, 0.095, 0.1, 12), [s * 0.2, 0, 0], [0, 0, (-s * Math.PI) / 2]);
    b.add(mats.chrome, new THREE.SphereGeometry(0.045, 8, 6), [s * 0.25, 0, 0]);
  }
  return b.build(new THREE.Group());
}

function numberPlate(no, color) {
  return canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(128, 128, 118, 0, 7);
    c.fill();
    c.lineWidth = 12;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(128, 128, 100, 0, 7);
    c.stroke();
    c.fillStyle = '#1a1d26';
    c.font = `italic 900 158px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(no, 120, 138);
  });
}

export class Buggy {
  constructor(carId, paint, trim) {
    const kit = KIT[carId] ?? KIT.pebble;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const mats = {
      paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: kit.gold ? 0.85 : 0.12, roughness: kit.gold ? 0.24 : 0.36, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }),
      trim: new THREE.MeshPhysicalMaterial({ color: trim, metalness: 0.15, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
      white: std({ color: 0xf6f7fb, roughness: 0.45 }),
      dark: std({ color: 0x23262f, roughness: 0.75, metalness: 0.1 }),
      seat: std({ color: 0x343946, roughness: 0.9 }),
      rubber: std({ color: 0x1b1c21, roughness: 0.94 }),
      rim: std({ color: kit.gold ? 0xffc63d : 0xe9edf4, roughness: 0.28, metalness: 0.65 }),
      chrome: std({ color: 0xdfe5ee, roughness: 0.14, metalness: 0.95 }),
      glass: std({ color: 0xa9dcf5, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      head: std({ color: 0xffffff, emissive: 0xfff1c4, emissiveIntensity: 1.8 }),
      tail: std({ color: 0xff2438, emissive: 0xff1028, emissiveIntensity: 1.3 }),
      suit: std({ color: 0x2b5fd9, roughness: 0.8 }),
      visor: std({ color: 0x11151f, roughness: 0.08, metalness: 0.6 }),
    };
    this.mats = mats;
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const b = new Builder();

    // Tub and hood.
    b.add(mats.paint, profile([[-1.72, 0.02], [-1.8, 0.3, -1.55, 0.4], [-0.95, 0.42], [-0.72, 0.42, -0.66, 0.24], [0.36, 0.22], [0.44, 0.42, 0.62, 0.44], [1.35, 0.42, 1.86, 0.12], [1.98, 0.02, 1.84, -0.1], [1.3, -0.24], [-1.25, -0.24]], 1.12, 0.1));
    b.add(mats.white, profile([[0.62, 0.52], [1.3, 0.5, 1.8, 0.21], [1.8, 0.15], [0.62, 0.4]], 0.3, 0.02));
    b.add(mats.dark, rbox(1.0, 0.16, 3.1, 0.05), [0, -0.3, 0]);
    // Side pods with a trim stripe.
    b.mirror(mats.paint, rbox(0.36, 0.34, 1.32, 0.12, 3), [0.68, -0.05, -0.02]);
    b.mirror(mats.trim, rbox(0.05, 0.12, 1.0, 0.02), [0.86, -0.02, -0.02]);
    b.mirror(mats.dark, rbox(0.12, 0.06, 1.5, 0.02), [0.9, -0.25, 0]);
    // Fenders sit still; wheels move under them.
    for (const [x, z] of WHEELS) b.add(mats.paint, fender(z > 0), [x * 1.02, -0.36, z], [z > 0 ? 0 : 0, 0, 0]);
    b.mirror(mats.dark, tube([[0.5, 0.05, 1.3], [0.85, 0.2, 1.3]], 0.04), [0, 0, 0]);
    // Cockpit: floor, seats, wheel, driver.
    b.add(mats.seat, rbox(0.96, 0.08, 1.02, 0.03), [0, 0.24, -0.16]);
    for (const x of [-0.26, 0.26]) b.add(mats.seat, rbox(0.42, 0.62, 0.14, 0.06), [x, 0.56, -0.52], [-0.18, 0, 0]).add(mats.trim, rbox(0.14, 0.56, 0.05, 0.02), [x, 0.58, -0.6], [-0.18, 0, 0]);
    b.add(mats.dark, new THREE.TorusGeometry(0.15, 0.028, 8, 20), [0.26, 0.56, 0.2], [-0.5, 0, 0]);
    b.add(mats.dark, rbox(0.98, 0.16, 0.2, 0.05), [0, 0.44, 0.4]);
    b.add(mats.glass, rbox(1.02, 0.4, 0.025, 0.01, 1), [0, 0.68, 0.5], [-0.42, 0, 0]);
    // Roll cage.
    for (const s of [-1, 1]) b.add(mats.trim, tube([[s * 0.55, 0.36, 0.62], [s * 0.52, 0.92, 0.24], [s * 0.48, 1.15, 0.0], [s * 0.48, 1.17, -0.62], [s * 0.52, 0.86, -1.0], [s * 0.56, 0.38, -1.36]], 0.05));
    for (const [y, z] of [[1.14, 0.0], [1.17, -0.62], [0.78, -1.07]]) b.add(mats.trim, new THREE.CylinderGeometry(0.045, 0.045, 0.98, 8), [0, y, z], [0, 0, Math.PI / 2]);
    b.add(mats.trim, tube([[-0.48, 1.12, -0.66], [0.5, 0.5, -1.25]], 0.03)).add(mats.trim, tube([[0.48, 1.12, -0.66], [-0.5, 0.5, -1.25]], 0.03));
    b.add(mats.paint, rbox(1.0, 0.07, 0.72, 0.03), [0, 1.22, -0.32]);
    // Engine and exhausts.
    b.add(mats.dark, rbox(0.62, 0.32, 0.5, 0.05), [0, 0.52, -1.2]);
    b.add(mats.chrome, rbox(0.44, 0.1, 0.4, 0.03), [0, 0.72, -1.2]);
    for (let i = 0; i < 4; i++) b.add(mats.chrome, rbox(0.5, 0.025, 0.36, 0.01, 1), [0, 0.42 + i * 0.06, -1.24]);
    for (const s of [-1, 1]) {
      b.add(mats.chrome, tube([[s * 0.2, 0.42, -1.35], [s * 0.38, 0.34, -1.62], [s * 0.4, 0.5, -1.92]], 0.065));
      b.add(mats.chrome, new THREE.CylinderGeometry(0.095, 0.075, 0.2, 14, 1, true), [s * 0.4, 0.56, -1.98], [-0.75, 0, 0]);
      b.add(mats.dark, new THREE.CircleGeometry(0.075, 12), [s * 0.4, 0.55, -1.97], [Math.PI - 0.75 + 1.57, 0, 0]);
    }
    // Bumpers.
    b.add(mats.chrome, tube([[-0.8, -0.14, -1.72], [-0.62, -0.12, -1.98], [0.62, -0.12, -1.98], [0.8, -0.14, -1.72]], 0.055));
    b.add(mats.chrome, tube([[-0.74, -0.16, 1.72], [-0.55, -0.12, 2.06], [0.55, -0.12, 2.06], [0.74, -0.16, 1.72]], 0.055));
    b.add(mats.chrome, tube([[-0.36, -0.12, 2.06], [-0.3, 0.16, 1.98], [0.3, 0.16, 1.98], [0.36, -0.12, 2.06]], 0.04));
    b.add(mats.chrome, rbox(0.9, 0.03, 0.34, 0.01, 1), [0, -0.24, 1.86], [0.5, 0, 0]);
    // Lights.
    for (const s of [-1, 1]) {
      b.add(mats.chrome, new THREE.CylinderGeometry(0.17, 0.13, 0.18, 18), [s * 0.42, 0.42, 1.44], [Math.PI / 2 - 0.08, 0, 0]);
      b.add(mats.head, new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), [s * 0.42, 0.43, 1.51], [Math.PI / 2 - 0.08, 0, 0], [1, 0.5, 1]);
      b.add(mats.dark, rbox(0.34, 0.17, 0.08, 0.03), [s * 0.4, 0.13, -1.75]);
      b.add(mats.tail, rbox(0.28, 0.11, 0.07, 0.03), [s * 0.4, 0.13, -1.785]);
    }
    b.add(mats.white, rbox(0.34, 0.15, 0.03, 0.01, 1), [0, 0.1, -1.8]);

    // Kit.
    if (kit.wing) {
      const h = kit.wing > 1 ? 1.16 : 0.98;
      const w = kit.wing > 1 ? 1.75 : 1.5;
      b.mirror(mats.dark, rbox(0.05, h - 0.38, 0.12, 0.02), [0.42, 0.38 + (h - 0.38) / 2, -1.56], [-0.12, 0, 0]);
      b.add(mats.trim, rbox(w, 0.06, 0.42, 0.028), [0, h, -1.66], [0.16, 0, 0]);
      if (kit.wing > 1) b.add(mats.paint, rbox(w * 0.94, 0.05, 0.24, 0.02), [0, h + 0.14, -1.86], [0.4, 0, 0]);
      b.mirror(mats.paint, rbox(0.05, 0.3, 0.52, 0.022), [w / 2, h + 0.03, -1.68]);
    }
    if (kit.rack) {
      for (const z of [0.05, -0.22, -0.49]) b.add(mats.chrome, new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), [0, 1.32, z - 0.1], [0, 0, Math.PI / 2]);
      b.mirror(mats.chrome, new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), [0.5, 1.32, -0.32], [Math.PI / 2, 0, 0]);
      b.add(mats.trim, rbox(0.5, 0.2, 0.36, 0.05), [-0.18, 1.44, -0.36]).add(mats.white, rbox(0.3, 0.16, 0.26, 0.05), [0.26, 1.42, -0.28]);
      b.add(mats.rubber, new THREE.TorusGeometry(0.3, 0.13, 10, 22), [0, 0.86, -1.52], [0.5, 0, 0]).add(mats.rim, new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14), [0, 0.86, -1.52], [Math.PI / 2 + 0.5, 0, 0]);
    }
    if (kit.lights) {
      b.add(mats.dark, rbox(0.98, 0.09, 0.09, 0.03), [0, 1.32, 0.02]);
      for (const x of [-0.36, -0.12, 0.12, 0.36]) b.add(mats.chrome, new THREE.CylinderGeometry(0.1, 0.08, 0.1, 14), [x, 1.36, 0.06], [Math.PI / 2, 0, 0]).add(mats.head, new THREE.CircleGeometry(0.085, 14), [x, 1.36, 0.115]);
    }
    if (kit.fins) b.mirror(mats.trim, profile([[-1.72, 0.3], [-1.86, 0.92], [-1.6, 0.86], [-0.95, 0.4]], 0.08, 0.02), [0.52, 0, 0], [0, 0, -0.12]);
    if (kit.bull) {
      b.add(mats.trim, tube([[-0.5, -0.1, 2.0], [-0.44, 0.44, 1.92], [0.44, 0.44, 1.92], [0.5, -0.1, 2.0]], 0.05));
      b.mirror(mats.trim, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), [0.18, 0.2, 1.97]);
    }
    this.jets = [[-0.4, 0.58, -2.05], [0.4, 0.58, -2.05]];
    if (kit.rockets) {
      this.jets = [[-0.72, 0.52, -1.95], [0.72, 0.52, -1.95]];
      for (const s of [-1, 1]) {
        b.add(mats.white, new THREE.CapsuleGeometry(0.17, 0.8, 6, 16), [s * 0.72, 0.52, -1.2], [Math.PI / 2, 0, 0]);
        b.add(mats.trim, new THREE.ConeGeometry(0.175, 0.34, 16), [s * 0.72, 0.52, -0.52], [Math.PI / 2, 0, 0]);
        b.add(mats.trim, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16), [s * 0.72, 0.52, -1.1], [Math.PI / 2, 0, 0]);
        b.add(mats.chrome, new THREE.CylinderGeometry(0.1, 0.19, 0.24, 16, 1, true), [s * 0.72, 0.52, -1.85], [Math.PI / 2, 0, 0]);
      }
    }
    b.build(this.body);

    // Driver, separate so that the head can lean.
    this.driver = new THREE.Group();
    const dr = new Builder();
    dr.add(mats.suit, new THREE.CapsuleGeometry(0.17, 0.26, 6, 12), [0, 0, 0]);
    for (const s of [-1, 1]) dr.add(mats.suit, new THREE.CapsuleGeometry(0.055, 0.32, 4, 8), [s * 0.18, 0.02, 0.2], [Math.PI / 2 - 0.25, 0, -s * 0.25]).add(mats.white, new THREE.SphereGeometry(0.07, 10, 8), [s * 0.13, 0.0, 0.4]);
    dr.add(mats.trim, new THREE.SphereGeometry(0.225, 20, 14), [0, 0.42, 0], [0, 0, 0], [1, 1.04, 1.08]);
    dr.add(mats.white, new THREE.TorusGeometry(0.215, 0.03, 6, 24, Math.PI), [0, 0.43, 0], [0, Math.PI / 2, 0]);
    dr.add(mats.visor, new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI, 0.95, 1.0), [0, 0.42, 0.045], [0, 0, 0], [1.02, 1, 1.05]);
    dr.build(this.driver);
    this.driver.position.set(0.26, 0.56, -0.24);
    this.body.add(this.driver);

    // Race number on the roof and hood.
    const plate = new THREE.MeshStandardMaterial({ map: numberPlate(kit.no, `#${new THREE.Color(paint).getHexString()}`), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), plate);
    roof.rotation.set(-Math.PI / 2, 0, Math.PI);
    roof.position.set(0, 1.262, -0.32);
    if (!kit.rack) this.body.add(roof);
    const hood = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), plate);
    hood.rotation.set(-Math.PI / 2 + 0.24, 0, 0);
    hood.position.set(0, 0.5, 1.2);
    this.body.add(hood);

    // Wheels, arms and springs follow the physics.
    this.wheels = WHEELS.map(() => {
      const w = makeWheel(mats);
      this.group.add(w);
      return w;
    });
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6).translate(0, 0.5, 0);
    const helix = Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2) * 0.075, i / 48, Math.sin((i / 8) * Math.PI * 2) * 0.075));
    const springGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 56, 0.019, 4);
    this.links = WHEELS.flatMap(([x, z], i) => [
      { mesh: new THREE.Mesh(armGeo, mats.chrome), i, from: new THREE.Vector3(x * 0.42, -0.26, z + 0.2) },
      { mesh: new THREE.Mesh(armGeo, mats.chrome), i, from: new THREE.Vector3(x * 0.42, -0.26, z - 0.2) },
      { mesh: new THREE.Mesh(springGeo, mats.trim), i, from: new THREE.Vector3(x * 0.55, 0.2, z) },
    ]);
    for (const l of this.links) this.group.add(l.mesh);

    this.pitch = 0;
    this.roll = 0;
    this.squash = 0;
    this.vPitch = 0;
    this.vRoll = 0;
    this.vSquash = 0;
    this.lean = 0;
  }

  // Body motion on top of the physics: squat, dive, lean and landing squash, as damped springs.
  update(dt, { accel = 0, steer = 0, speed = 0, brake = 0 }) {
    const spring = (x, v, target, k, c) => {
      v += ((target - x) * k - v * c) * dt;
      return [x + v * dt, v];
    };
    dt = Math.min(dt, 1 / 30);
    [this.pitch, this.vPitch] = spring(this.pitch, this.vPitch, -THREE.MathUtils.clamp(accel * 0.0032, -0.07, 0.07), 120, 13);
    [this.roll, this.vRoll] = spring(this.roll, this.vRoll, -steer * Math.min(1, speed / 18) * 0.085, 90, 12);
    [this.squash, this.vSquash] = spring(this.squash, this.vSquash, 0, 190, 15);
    this.lean += (steer * 0.3 - this.lean) * Math.min(1, dt * 8);
    this.body.rotation.set(this.pitch, 0, this.roll);
    this.body.position.y = -this.squash * 0.16;
    this.body.scale.set(1 + this.squash * 0.04, 1 - this.squash * 0.09, 1);
    this.driver.rotation.set(-this.pitch * 2, -this.lean * 0.6, this.lean * 0.6);
    this.mats.tail.emissiveIntensity = brake ? 4 : 1.3;
    for (const l of this.links) {
      const to = this.wheels[l.i].position;
      const dir = tmp.copy(to).sub(l.from);
      l.mesh.position.copy(l.from);
      l.mesh.scale.set(1, dir.length(), 1);
      l.mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    }
  }
  land(force) { this.vSquash += force * 9; }
}
const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
