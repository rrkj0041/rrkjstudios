// Plants, rocks, crowds, clouds, balloons, islands, sky and weather.
import * as THREE from 'three';
import { rng } from './levels.js';
import { ball, BEND_GLSL, bend, box, canvasTex, cone, cyl, FONT, fuse, noise, time, windy } from './kit.js';

const TAU = Math.PI * 2;
const geoCache = new Map();
const shared = (key, make) => {
  if (!geoCache.has(key)) {
    const g = make();
    g.userData.keep = true;
    geoCache.set(key, g);
  }
  return geoCache.get(key);
};
// Push vertices around a little so that round shapes look carved.
const rough = (g, amt, seed = 1) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + (noise(x * 2.3 + seed, z * 2.3 + y * 1.7) - 0.5) * amt;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
};

const PLANTS = {
  pine: (snow) => fuse([
    { g: cyl(0.16, 0.26, 1.4, 6), c: 0x5a3d26, c2: 0x7a5636, p: [0, 0.6, 0] },
    ...[[1.75, 2.1, 1.9], [1.42, 1.9, 3.0], [1.05, 1.7, 4.0], [0.62, 1.4, 4.95]].flatMap(([r, h, y], i) => [
      { g: rough(cone(r, h, 8), 0.22, i), c: snow ? 0x2d6a5b : 0x246b3a, c2: snow ? 0x3f8873 : 0x57b04a, p: [0, y, 0], r: [0, i * 0.7, 0] },
      ...(snow ? [{ g: cone(r * 0.76, h * 0.62, 8), c: 0xdfeaf9, c2: 0xffffff, p: [0, y + h * 0.235, 0], r: [0, i * 0.7, 0] }] : []),
    ]),
  ]),
  tree: () => fuse([
    { g: cyl(0.16, 0.3, 2, 6), c: 0x6b4a2d, c2: 0x8a6440, p: [0, 0.9, 0] },
    { g: rough(ball(1.45, 1), 0.3, 2), c: 0x3c8f3a, c2: 0x8ed44e, p: [0, 2.9, 0], s: [1, 0.92, 1] },
    { g: rough(ball(0.95, 1), 0.3, 4), c: 0x46993c, c2: 0x9bdc58, p: [0.95, 2.35, 0.3] },
    { g: rough(ball(0.85, 1), 0.3, 6), c: 0x46993c, c2: 0x9bdc58, p: [-0.85, 2.5, -0.4] },
    { g: rough(ball(0.8, 1), 0.3, 8), c: 0x5cb043, c2: 0xaee664, p: [0.1, 3.95, -0.1] },
  ]),
  blossom: () => fuse([
    { g: cyl(0.14, 0.26, 1.9, 6), c: 0x6b4a4d, c2: 0x8f6a66, p: [0, 0.9, 0] },
    { g: rough(ball(1.4, 1), 0.3, 3), c: 0xd96aa8, c2: 0xffb8dc, p: [0, 2.8, 0], s: [1.1, 0.85, 1.1] },
    { g: rough(ball(0.85, 1), 0.3, 5), c: 0xe27ab3, c2: 0xffcbe6, p: [1, 2.4, 0.4] },
    { g: rough(ball(0.8, 1), 0.3, 7), c: 0xe27ab3, c2: 0xffd7ec, p: [-0.9, 2.6, -0.3] },
  ]),
  palm: () => {
    const parts = [];
    let [x, y] = [0, 0];
    for (let i = 0; i < 7; i++) {
      const a = 0.05 + i * 0.055;
      parts.push({ g: cyl(0.2 - i * 0.012, 0.25 - i * 0.012, 0.86, 7), c: 0x8a6239, c2: 0xb8894f, p: [x + Math.sin(a) * 0.4, y + 0.4, 0], r: [0, 0, -a] });
      x += Math.sin(a) * 0.8;
      y += Math.cos(a) * 0.8;
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const leaf = new THREE.PlaneGeometry(0.85, 3.1, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, 1.5);
      const p = leaf.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const [lx, lz] = [p.getX(k), p.getZ(k)];
        const t = lz / 3.1;
        p.setXYZ(k, lx * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) * 1.25, 0.55 * Math.sin(t * 2.2) - t * t * 1.9 - Math.abs(lx) * 0.45, lz);
      }
      const back = leaf.clone();
      back.index.array.reverse();
      const o = { c: i % 2 ? 0x2f9a4a : 0x3fb553, c2: i % 2 ? 0x7fd65a : 0x96e066, p: [x, y, 0], r: [0, a, 0] };
      parts.push({ g: leaf, ...o }, { g: back, ...o });
    }
    for (const [a, b] of [[0.22, 0.1], [-0.2, 0.18], [0.02, -0.26]]) parts.push({ g: ball(0.19, 1), c: 0x5d3c20, c2: 0x8a5c33, p: [x + a, y - 0.18, b] });
    return fuse(parts);
  },
  cactus: () => {
    const seg = (r, h) => new THREE.CapsuleGeometry(r, h, 3, 8);
    const [c, c2] = [0x2f8a4d, 0x74c763];
    return fuse([
      { g: seg(0.42, 2.7), c, c2, p: [0, 1.6, 0] },
      { g: seg(0.25, 0.5), c, c2, p: [0.7, 1.5, 0], r: [0, 0, Math.PI / 2] }, { g: seg(0.26, 0.9), c, c2, p: [1.08, 2.1, 0] },
      { g: seg(0.23, 0.45), c, c2, p: [-0.65, 1.1, 0], r: [0, 0, Math.PI / 2] }, { g: seg(0.24, 0.7), c, c2, p: [-1.0, 1.6, 0] },
      { g: ball(0.2, 0), c: 0xff6fa3, p: [0.05, 3.42, 0] }, { g: ball(0.14, 0), c: 0xff6fa3, p: [1.08, 2.85, 0] },
    ]);
  },
  rock: () => fuse([
    { g: rough(new THREE.DodecahedronGeometry(1, 1), 0.7, 1), c: 0x9a9a9a, c2: 0xffffff, p: [0, 0.35, 0], s: [1.3, 0.85, 1] },
    { g: rough(new THREE.DodecahedronGeometry(0.55, 0), 0.6, 5), c: 0x9a9a9a, c2: 0xf0f0f0, p: [1.15, 0.12, 0.5] },
  ]),
  hoodoo: () => fuse([
    { g: rough(cyl(0.9, 1.5, 2.6, 7), 0.25, 1), c: 0xa94c2c, c2: 0xd07a48, p: [0, 1.2, 0] },
    { g: rough(cyl(0.75, 0.85, 1.6, 7), 0.25, 3), c: 0xe09a62, c2: 0xc7693d, p: [0.05, 3.1, 0] },
    { g: rough(cyl(1.35, 0.9, 1.1, 7), 0.3, 6), c: 0xa94c2c, c2: 0xe8a56a, p: [0.05, 4.3, 0] },
  ]),
  bush: () => fuse([
    { g: rough(ball(0.75, 1), 0.35, 1), c: 0x7a7a7a, c2: 0xffffff, p: [0, 0.4, 0], s: [1.2, 0.85, 1.1] },
    { g: rough(ball(0.5, 1), 0.35, 4), c: 0x7a7a7a, c2: 0xffffff, p: [0.75, 0.28, 0.2] },
    { g: rough(ball(0.45, 1), 0.35, 7), c: 0x7a7a7a, c2: 0xf0f0f0, p: [-0.65, 0.25, -0.25] },
  ]),
  grass: () => fuse(Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.4;
    return { g: cone(0.075, 0.55 + (i % 3) * 0.18, 3), c: 0x6f6f6f, c2: 0xffffff, p: [Math.cos(a) * 0.09 * i * 0.6, 0.28, Math.sin(a) * 0.09 * i * 0.6], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] };
  })),
  flower: () => fuse([-0.28, 0.05, 0.3].flatMap((x, k) => [
    { g: cyl(0.025, 0.03, 0.5, 4), c: 0x4a9a3a, p: [x, 0.24, k * 0.17 - 0.2] },
    ...Array.from({ length: 5 }, (_, i) => ({ g: ball(0.09, 0), c: 0xffffff, p: [x + Math.cos(i * 1.257) * 0.11, 0.54, k * 0.17 - 0.2 + Math.sin(i * 1.257) * 0.11] })),
    { g: ball(0.07, 0), c: 0xffd23f, p: [x, 0.58, k * 0.17 - 0.2] },
  ])),
  crystal: () => fuse([[0, 1.3, 0, 0, 0.42, 1.5], [0.5, 0.8, 0.1, -0.35, 0.28, 0.95], [-0.45, 0.7, -0.1, 0.4, 0.25, 0.85], [0.05, 0.6, 0.45, 0.1, 0.22, 0.7]].map(([x, y, z, r, w, h]) => ({ g: new THREE.OctahedronGeometry(1, 0), c: 0x9a9a9a, c2: 0xffffff, p: [x, y, z], r: [z * 0.5, 0, r], s: [w, h, w] }))),
  person: () => fuse([
    { g: new THREE.CapsuleGeometry(0.2, 0.4, 2, 7), c: 0xffffff, p: [0, 0.75, 0] },
    { g: ball(0.17, 1), c: 0xe0a878, p: [0, 1.3, 0] },
    { g: box(0.3, 0.45, 0.2), c: 0x3a4152, p: [0, 0.22, 0] },
    { g: new THREE.CapsuleGeometry(0.06, 0.4, 2, 5), c: 0xe0a878, p: [0.28, 1.12, 0], r: [0, 0, -0.4] },
    { g: new THREE.CapsuleGeometry(0.06, 0.4, 2, 5), c: 0xe0a878, p: [-0.28, 1.12, 0], r: [0, 0, 0.4] },
  ]),
  cloud: () => fuse([[0, 0, 0, 4.4], [4.4, -0.7, 0.6, 3.2], [-4.3, -0.6, -0.4, 3.4], [2, 2, -0.6, 2.9], [-2, 1.6, 0.7, 2.6], [7.3, -1.5, 0, 2], [-7.2, -1.4, 0.3, 2.1]].map(([x, y, z, r]) => ({ g: ball(r, 2), c: 0xffffff, p: [x, y, z], s: [1, 0.82, 0.9], flat: false }))),
};

// ---- Scatter ------------------------------------------------------------------------------------
class Scatter {
  constructor() { this.sets = new Map(); }
  put(key, geo, mat, x, y, z, s, color = 0xffffff, ry = 0, sy = s, cast = false) {
    if (!this.sets.has(key)) this.sets.set(key, { geo, mat, cast, items: [] });
    this.sets.get(key).items.push({ x, y, z, s, sy, ry, color });
  }
  build(root) {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (const { geo, mat, cast, items } of this.sets.values()) {
      // Chunks along the track, so that scenery behind the camera is not drawn.
      const chunks = new Map();
      for (const it of items) {
        const k = Math.floor(it.z / 110);
        if (!chunks.has(k)) chunks.set(k, []);
        chunks.get(k).push(it);
      }
      for (const list of chunks.values()) {
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((it, i) => {
          o.position.set(it.x, it.y, it.z);
          o.rotation.set(0, it.ry, 0);
          o.scale.set(it.s, it.sy, it.s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
          m.setColorAt(i, c.set(it.color));
        });
        m.castShadow = cast;
        m.computeBoundingSphere();
        m.boundingSphere.radius += 60; // room for the bend
        root.add(m);
      }
    }
  }
}

export function buildScenery(root, def, track, theme, land, lamb, density) {
  const id = def.biome;
  const r = rng(def.id * 977 + 13);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const s = new Scatter();
  const plant = (wind) => windy(new THREE.MeshLambertMaterial({ vertexColors: true }), wind);
  const mats = { tree: plant(0.012), palm: plant(0.022), low: plant(0.09), stiff: lamb };
  const geo = (k, ...a) => shared(k + a.join(), () => PLANTS[k](...a));
  const end = track.finishZ + 330;
  const updates = [];

  if (!theme.floating) {
    const shore = (x, z, y) => theme.sea && y - land.base(z) < -1.6;
    const blocked = (x, z) => {
      const c = land.canyons.some((q) => z > q.a - 2.5 && z < q.b + 2.5);
      return c || (theme.river && Math.abs(x - land.riverX(z)) < 15);
    };
    const big = {
      green: () => (r() < 0.55 ? ['pine', geo('pine', false), 0.8 + r() * 0.8] : ['tree', geo('tree'), 0.85 + r() * 0.7]),
      desert: () => (r() < 0.68 ? ['cactus', geo('cactus'), 0.8 + r() * 0.7] : ['hoodoo', geo('hoodoo'), 0.8 + r() * 1.3]),
      snow: () => ['pine-s', geo('pine', true), 0.8 + r() * 0.9],
      tropical: () => (r() < 0.75 ? ['palm', geo('palm'), 0.85 + r() * 0.5] : ['tree', geo('tree'), 0.7 + r() * 0.5]),
    }[id];
    const step = (id === 'desert' ? 5.2 : 2.6) / density;
    for (let z = -70; z < end; z += step) {
      for (const side of [-1, 1]) {
        // Trees thicken away from the road, so that the road stays readable.
        const u = r();
        const x = side * (12.5 + u * u * 95);
        if (blocked(x, z)) continue;
        const y = land.sample(x, z);
        if (shore(x, z, y) || y - land.base(z) > 42) continue;
        const [key, g, k] = big();
        const tint = 0.86 + r() * 0.2;
        s.put(key, g, key === 'palm' ? mats.palm : key === 'cactus' || key === 'hoodoo' ? lamb : mats.tree, x, y - 0.25, z, k, new THREE.Color(tint, tint, tint * (0.9 + r() * 0.1)), r() * TAU, k * (0.9 + r() * 0.3), Math.abs(x) < 28);
      }
    }
    const rockTint = { green: [0xb9b6ac, 0xa8a49a], desert: [0xd98a58, 0xc4703f], snow: [0xa9bad6, 0xc8d6ec], tropical: [0xcbb795, 0xb5a07c] }[id];
    const bushTint = { green: [0x5fb548, 0x86cc4f, 0x4a9f4a], desert: [0xb9a94f, 0x9c9a4a], snow: [0xeaf2ff, 0xd5e4f8], tropical: [0x3fb05a, 0x7fd055, 0xff6fa3] }[id];
    for (let z = -60; z < end; z += 3.4 / density) {
      for (const side of [-1, 1]) {
        const x = side * (9.8 + r() * r() * 46);
        if (blocked(x, z)) continue;
        const y = land.sample(x, z);
        if (shore(x, z, y)) continue;
        if (r() < 0.36) s.put('rock', geo('rock'), lamb, x, y, z, 0.4 + r() * r() * 1.8, pick(rockTint), r() * TAU, undefined, Math.abs(x) < 24);
        else s.put('bush', geo('bush'), mats.tree, x, y, z, 0.6 + r() * 0.7, pick(bushTint), r() * TAU);
      }
    }
    const grassTint = { green: [0x7fd04a, 0xa6e35c, 0x5fb83e], desert: [0xd9b45a, 0xc79a48], snow: [0xc9d8ea, 0xffffff], tropical: [0x7fd650, 0xa8e566] }[id];
    for (let z = -20; z < end - 120; z += (id === 'desert' || id === 'snow' ? 1.6 : 0.5) / density) {
      const x = pick([-1, 1]) * (8.9 + r() * r() * 22);
      if (blocked(x, z)) continue;
      const y = land.sample(x, z);
      if (shore(x, z, y)) continue;
      if (r() < 0.24 && id !== 'snow' && id !== 'desert') s.put('flower', geo('flower'), mats.low, x, y, z, 0.9 + r() * 0.8, pick(theme.accent), r() * TAU);
      else s.put('grass', geo('grass'), mats.low, x, y, z, 0.8 + r() * 0.8, pick(grassTint), r() * TAU);
    }
  } else {
    // Floating islands and a sea of clouds.
    const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffc4e6, emissiveIntensity: 0.32 });
    for (let z = -70; z < end; z += 13 / Math.max(0.7, density)) {
      const x = (r() - 0.5) * 420;
      s.put('sea', geo('cloud'), cloudMat, x, land.base(z) - 38 - r() * 10, z, 2.2 + r() * 2.6, pick([0xffffff, 0xffe3f3, 0xe8dcff]), r() * TAU, 1.3 + r());
    }
    const top = shared('isle-top', () => fuse([{ g: rough(cyl(1, 0.96, 0.24, 14), 0.24, 2), c: 0x5cc79a, c2: 0x9bf0b0 }]));
    const under = shared('isle-rock', () => fuse([{ g: rough(cone(0.95, 1.5, 11).rotateX(Math.PI).translate(0, -0.85, 0), 0.4, 3), c: 0x6a4fae, c2: 0xc0a4ee }, { g: rough(cone(0.4, 0.8, 7).rotateX(Math.PI).translate(0.4, -0.7, 0.3), 0.4, 5), c: 0x7c62b8, c2: 0xb497e6 }]));
    const glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.16 });
    const falls = [];
    for (let z = -30; z < end; z += 15 + r() * 14) {
      const side = pick([-1, 1]);
      const size = 5 + r() * 11;
      const x = side * (size + 13 + r() * 58);
      const y = land.base(z) - 9 + r() * r() * 34 - size * 0.2;
      const ry = r() * TAU;
      s.put('isle', top, lamb, x, y, z, size, 0xffffff, ry, size * 0.8, false);
      s.put('isler', under, lamb, x, y, z, size, 0xffffff, ry);
      const n = Math.round(2 + size * 0.55);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU;
        const d = Math.sqrt(r()) * size * 0.72;
        const at = [x + Math.cos(a) * d, y + size * 0.08, z + Math.sin(a) * d];
        const k = r();
        if (k < 0.45) s.put('blossom', geo('blossom'), mats.tree, ...at, 0.8 + r() * 0.8, 0xffffff, r() * TAU);
        else if (k < 0.65) s.put('tree', geo('tree'), mats.tree, ...at, 0.7 + r() * 0.6, 0xd8ffe6, r() * TAU);
        else s.put('crystal', geo('crystal'), glow, ...at, 0.8 + r() * 1.3, pick(theme.accent), r() * TAU);
      }
      if (size > 9 && falls.length < 9) falls.push(new THREE.PlaneGeometry(2.6, 26).rotateY(Math.PI).translate(x - side * size * 0.9, y - 12.6, z));
    }
    updates.falls = falls;
    // Crystals riding beside the road.
    for (let z = 10; z < track.finishZ; z += 9 / density) s.put('crystal', geo('crystal'), glow, pick([-1, 1]) * (10.5 + r() * 5), land.base(z) - 2.5 + r() * 2, z, 0.7 + r() * 0.8, pick(theme.accent), r() * TAU);
    // Rainbow hoops over the road, well clear of the buggy.
    const bands = [0xff6f91, 0xffb25b, 0xffe66b, 0x7be8a0, 0x6fc6ff, 0xb18cff];
    const hoop = fuse(bands.map((c, i) => ({ g: new THREE.TorusGeometry(19 - i * 0.62, 0.32, 6, 40, Math.PI), c, flat: false })));
    for (let z = 120; z < track.finishZ; z += 170) {
      const m = new THREE.Mesh(hoop, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.12 }));
      m.position.set(0, land.base(z) - 4, z);
      root.add(m);
    }
  }

  // Crowd behind the barriers at the start and the finish.
  const crowdMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  crowdMat.onBeforeCompile = (sh) => {
    sh.uniforms.uBend = bend;
    sh.uniforms.uTime = time;
    sh.vertexShader = `uniform float uTime;\n${sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(sin(uTime * 5.0 + instanceMatrix[3].z * 3.7 + instanceMatrix[3].x)) * 0.28;')}`;
  };
  crowdMat.customProgramCacheKey = () => 'crowd';
  const stands = [];
  const people = [0xff5a4d, 0xffd23f, 0x35a7ff, 0x7be05a, 0xb07cff, 0xffffff, 0xff8fc7];
  for (const z0 of [6, track.finishZ - 14]) {
    for (const side of [-1, 1]) {
      const y0 = land.base(z0 + 8);
      for (let row = 0; row < 3; row++) {
        const [x, y] = [side * (10.4 + row * 1.25), y0 + 0.35 + row * 0.7];
        stands.push({ g: box(1.25, 0.35 + row * 0.7 + 0.7, 20), c: row % 2 ? 0xdfe4ee : theme.wall[0], p: [x, y - (0.35 + row * 0.7 + 0.7) / 2, z0 + 10] });
        for (let i = 0; i < 17; i++) if (r() < 0.55 + density * 0.3) s.put('person', geo('person'), crowdMat, x, y, z0 + 1 + i * 1.12 + r() * 0.4, 0.95 + r() * 0.2, pick(people), -side * Math.PI * 0.5 + (r() - 0.5));
      }
    }
  }
  const stand = new THREE.Mesh(fuse(stands), lamb);
  stand.castShadow = stand.receiveShadow = true;
  root.add(stand);
  s.build(root);

  // Billboards.
  const ads = [['BUGGYHOP', '#ff5a3d', '#ffb020'], ['BOOST!', '#0fa3a3', '#35c2ff'], ['HOP ON', '#7a4fe0', '#ff6fb5']];
  for (let z = 85, i = 0; z < track.finishZ; z += 145, i++) {
    if (land.canyons.some((c) => z > c.a - 6 && z < c.b + 6)) continue;
    const side = i % 2 ? 1 : -1;
    const x = side * 14.5;
    const y = theme.floating ? land.base(z) - 1 : land.sample(x, z);
    const [t, a, b] = ads[i % 3];
    const tex = canvasTex(1024, 448, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.14)';
      for (let k = -2; k < 9; k++) {
        c.beginPath();
        c.moveTo(k * 150, h);
        c.lineTo(k * 150 + 200, 0);
        c.lineTo(k * 150 + 270, 0);
        c.lineTo(k * 150 + 70, h);
        c.fill();
      }
      c.fillStyle = '#fff';
      c.font = `italic 900 ${t.length > 6 ? 170 : 220}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(t, w / 2 - 8, h / 2 + 12);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.7), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 }));
    m.position.set(x, y + 5.2, z);
    m.rotation.y = Math.PI + side * 0.32;
    root.add(m);
    const back = new THREE.Mesh(shared('ad-back', () => fuse([{ g: box(8.9, 4.2, 0.3), c: 0x2a3040, p: [0, 0, -0.2] }, { g: cyl(0.16, 0.16, 6, 7), c: 0x59627a, p: [-2.6, -4.5, -0.25] }, { g: cyl(0.16, 0.16, 6, 7), c: 0x59627a, p: [2.6, -4.5, -0.25] }])), lamb);
    back.position.copy(m.position);
    back.rotation.copy(m.rotation);
    back.castShadow = true;
    root.add(back);
  }

  // Clouds drift around the camera and wrap, so they never run out.
  const puff = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: theme.floating ? 0xffc9e8 : 0xcfe2f5, emissiveIntensity: 0.42 });
  const N = 24;
  const clouds = new THREE.InstancedMesh(geo('cloud'), puff, N);
  const cloud = Array.from({ length: N }, (_, i) => ({ x: (r() - 0.5) * 520, y: 58 + r() * 62, z: (i / N) * 440, s: 1.6 + r() * 2.6, ry: r() * 0.8 - 0.4, v: 0.8 + r() * 1.4 }));
  clouds.frustumCulled = false;
  root.add(clouds);

  // Hot-air balloons.
  const balloons = [];
  if (id !== 'snow') {
    for (let i = 0; i < 4; i++) {
      const cols = theme.accent;
      const env = new THREE.SphereGeometry(4.2, 16, 12);
      const p = env.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) {
        const t = -p.getY(k) / 4.2;
        const f = 1 - t * t * 0.55;
        p.setXYZ(k, p.getX(k) * f, p.getY(k) * 1.35, p.getZ(k) * f);
      }
      const g = env.toNonIndexed();
      g.deleteAttribute('uv');
      const pos = g.attributes.position;
      const col = new Float32Array(pos.count * 3);
      const [a, b] = [new THREE.Color(cols[i % cols.length]), new THREE.Color(0xffffff)];
      for (let k = 0; k < pos.count; k += 3) {
        const mx = pos.getX(k) + pos.getX(k + 1) + pos.getX(k + 2);
        const mz = pos.getZ(k) + pos.getZ(k + 1) + pos.getZ(k + 2);
        const c = Math.floor(((Math.atan2(mz, mx) + Math.PI) / TAU) * 16 - 1e-4) % 2 ? a : b;
        for (let q = 0; q < 3; q++) c.toArray(col, (k + q) * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const o = new THREE.Group();
      const basket = new THREE.Mesh(fuse([{ g: box(1.4, 1, 1.4), c: 0x9a6a3c, c2: 0xc08a4f, p: [0, -8, 0] }, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ g: cyl(0.04, 0.04, 2.6, 4), c: 0x5a4632, p: [x * 0.75, -6.4, z * 0.75] }))]), lamb);
      o.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })), basket);
      const bz = 120 + i * Math.max(120, track.finishZ / 4);
      o.position.set((i % 2 ? 1 : -1) * (46 + r() * 45), land.base(bz) + 34 + r() * 22, bz);
      o.userData = { y: o.position.y, ph: r() * 6 };
      root.add(o);
      balloons.push(o);
    }
  }

  // Birds in a loose V.
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.45, 0, 0, -0.45, 1.7, 0, -0.35, 0, 0, 0.45, 0, 0, -0.45, -1.7, 0, -0.35], 3));
  const birdMat = new THREE.MeshBasicMaterial({ color: id === 'sky' ? 0xffffff : 0x3a4a5e, side: THREE.DoubleSide });
  birdMat.onBeforeCompile = (sh) => {
    sh.uniforms.uBend = bend;
    sh.uniforms.uTime = time;
    sh.vertexShader = `uniform float uTime;\n${sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(position.x) * sin(uTime * 7.0 + instanceMatrix[3].x) * 0.55;')}`;
  };
  birdMat.customProgramCacheKey = () => 'bird';
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, 9);
  birds.frustumCulled = false;
  root.add(birds);

  const o = new THREE.Object3D();
  return {
    falls: updates.falls ?? [],
    update(t, cam) {
      cloud.forEach((c, i) => {
        const x = ((((c.x + t * c.v + 260) % 520) + 520) % 520) - 260;
        const z = cam.z + ((((c.z - cam.z * 0.86) % 440) + 440) % 440) - 20;
        o.position.set(x, cam.y + c.y, z);
        o.rotation.set(0, c.ry, 0);
        o.scale.setScalar(c.s);
        o.updateMatrix();
        clouds.setMatrixAt(i, o.matrix);
      });
      clouds.instanceMatrix.needsUpdate = true;
      for (const b of balloons) {
        b.position.y = b.userData.y + Math.sin(t * 0.5 + b.userData.ph) * 2;
        b.rotation.y = t * 0.12 + b.userData.ph;
      }
      const lap = (t * 9) % 260;
      for (let i = 0; i < 9; i++) {
        const w = i - 4;
        o.position.set(130 - lap + Math.abs(w) * 1.5, cam.y + 26 + Math.sin(t + i) * 0.7, cam.z + 95 + w * 3.4);
        o.rotation.set(0, -Math.PI / 2, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        birds.setMatrixAt(i, o.matrix);
      }
      birds.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- Sky ------------------------------------------------------------------------------------------
export function makeSky() {
  const u = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
    ridge: { value: new THREE.Color() }, ridge2: { value: new THREE.Color() }, ridgeH: { value: 0.1 },
    flags: { value: new THREE.Vector3() }, turn: { value: 0 }, sun: { value: new THREE.Vector3(-0.35, 0.3, 0.88).normalize() }, uTime: time,
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      varying vec3 vP; uniform vec3 top, mid, low, ridge, ridge2, flags, sun; uniform float ridgeH, turn, uTime;
      float h(float n) { return fract(sin(n * 91.345) * 47453.5); }
      float n1(float x, float per) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(mod(i, per)), h(mod(i + 1.0, per)), f); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      // a runs 0..1 around the horizon; every layer repeats exactly once per turn, so there is no seam.
      float peaks(float a, float n) {
        float v = 1.0 - abs(n1(a * n, n) * 2.0 - 1.0);
        v = v * 0.6 + (1.0 - abs(n1(a * n * 3.0, n * 3.0) * 2.0 - 1.0)) * 0.28 + n1(a * n * 8.0, n * 8.0) * 0.1;
        return flags.y > 0.5 ? floor(v * 4.0) / 4.0 + n1(a * n * 12.0, n * 12.0) * 0.03 : v;
      }
      void main() {
        vec3 d = normalize(vP);
        float y = d.y;
        vec3 c = mix(low, mid, smoothstep(-0.02, 0.26, y));
        c = mix(c, top, smoothstep(0.16, 0.85, y));
        float s = max(dot(d, sun), 0.0);
        c += vec3(1.0, 0.92, 0.75) * (pow(s, 7.0) * 0.18 + pow(s, 90.0) * 0.35) + vec3(1.0, 0.97, 0.88) * smoothstep(0.9985, 0.999, s) * 1.6;
        if (flags.z > 0.5 && y > 0.12) {
          vec2 g = vec2(atan(d.x, d.z) * 34.0, y * 46.0); vec2 id = floor(g); float k = h2(id);
          if (k > 0.9) c += smoothstep(0.16, 0.0, length(fract(g) - 0.5)) * (0.55 + 0.45 * sin(uTime * 2.0 + k * 90.0)) * smoothstep(0.12, 0.4, y);
        }
        if (y < ridgeH * 1.3 && y > -0.2) {
        float a = atan(d.x, d.z) / 6.28318530718 + 0.5;
        float r1 = peaks(a + turn * 0.1, 35.0) * ridgeH * 1.25;
        if (y < r1) {
          vec3 m = mix(low, ridge, smoothstep(-0.03, r1, y) * 0.8);
          if (flags.x > 0.5) m = mix(m, vec3(0.97, 0.985, 1.0), smoothstep(0.5, 0.62, y / ridgeH + n1((a + turn * 0.1) * 440.0, 440.0) * 0.16) * 0.85);
          c = m;
        }
        float r2 = peaks(a + turn * 0.16, 54.0) * ridgeH * 0.62;
        if (y < r2) c = mix(low, ridge2, smoothstep(-0.03, ridgeH * 0.5, y) * 0.9);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100; // last of the solid objects, at the far plane: only the visible part is shaded
  return {
    mesh,
    set(t) {
      u.top.value.set(t.sky.top);
      u.mid.value.set(t.sky.mid);
      u.low.value.set(t.sky.low);
      u.ridge.value.set(t.sky.ridge);
      u.ridge2.value.set(t.sky.ridge2);
      u.ridgeH.value = t.sky.ridgeH;
      u.flags.value.set(t.sky.snowRidge ? 1 : 0, t.sky.mesa ? 1 : 0, t.sky.stars ? 1 : 0);
    },
    turn(v) { u.turn.value += v; },
  };
}

// ---- Weather ----------------------------------------------------------------------------------------
// Points in a box that travels with the camera; the shader wraps them, so nothing is updated per frame.
export function makeWeather({ color, size, fall, drift, n, glow }, density) {
  const count = Math.round(n * Math.min(1, density));
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const u = { uCam: { value: new THREE.Vector3() }, uTime: time, uBend: bend, color: { value: new THREE.Color(color).multiplyScalar(glow ? 2 : 1) }, size: { value: size }, scale: { value: 400 } };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `${BEND_GLSL}
      uniform vec3 uCam; uniform float uTime, size, scale; varying float vA;
      void main() {
        vec3 b = vec3(56.0, 30.0, 70.0);
        vec3 p = position * b + vec3(uTime * ${drift.toFixed(2)} + sin(uTime * 0.9 + position.z * 40.0) * 1.4, -uTime * ${fall.toFixed(2)}, 0.0);
        p = mod(p - uCam, b) - b * vec3(0.5, 0.4, 0.12) + uCam;
        vec4 mv = bendView(viewMatrix * vec4(p, 1.0));
        vA = smoothstep(62.0, 40.0, -mv.z) * smoothstep(1.0, 4.0, -mv.z) * (0.6 + 0.4 * sin(uTime * 3.0 + position.x * 60.0));
        gl_PointSize = size * scale * (0.7 + position.y * 0.6) / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform vec3 color; varying float vA; void main() { float a = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5)) * vA * 0.85; if (a < 0.01) discard; gl_FragColor = vec4(color, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 4;
  return { points: p, update(cam, scale) { u.uCam.value.copy(cam); u.scale.value = scale; } };
}
