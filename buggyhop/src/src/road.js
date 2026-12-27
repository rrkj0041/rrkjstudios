// Everything on and next to the racing surface: road, ramps, walls, pads, crates, arches, signs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './levels.js';
import { lineY, pieceAt, ROAD_W } from './sim.js';
import { ball, bend, box, canvasTex, cyl, FONT, fuse, time, Tris } from './kit.js';

const HALF = ROAD_W / 2;
const VIEW_BACK = 90; // road drawn behind the start line
const VIEW_AHEAD = 330; // and past the last physics piece
const hex = (h) => `#${h.toString(16).padStart(6, '0')}`;

// ---- Textures ---------------------------------------------------------------------------------
const texCache = new Map();
const cached = (key, make) => {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
};

const roadTex = (theme, id) => cached(`road-${id}`, () => canvasTex(512, 512, (c) => {
  const { base, speck, line, dash, candy } = theme.road;
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 512);
  const r = rng(5);
  for (let i = 0; i < 9000; i++) {
    const v = speck + (r() - 0.5) * 110;
    c.fillStyle = `rgba(${v},${v},${v + 6},${0.1 + r() * 0.14})`;
    c.fillRect(r() * 512, r() * 512, 1 + r() * 2.4, 1 + r() * 2.4);
  }
  // Worn wheel tracks.
  for (const x of [150, 235, 277, 362]) {
    const g = c.createLinearGradient(x - 26, 0, x + 26, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, candy ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.17)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - 26, 0, 52, 512);
  }
  if (candy) {
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.arc(30 + r() * 452, r() * 512, 1.5 + r() * 3, 0, 7);
      c.fill();
    }
  }
  c.fillStyle = line;
  c.fillRect(20, 0, 13, 512);
  c.fillRect(479, 0, 13, 512);
  c.fillStyle = dash;
  c.beginPath();
  c.roundRect(250, 40, 12, 190, 6);
  c.roundRect(250, 296, 12, 190, 6);
  c.fill();
}, { repeat: true, keep: true }));

const plankTex = () => cached('plank', () => canvasTex(512, 512, (c) => {
  const r = rng(9);
  for (let i = 0; i < 16; i++) {
    const l = 46 + r() * 14;
    c.fillStyle = `hsl(28 46% ${l}%)`;
    c.fillRect(0, i * 32, 512, 32);
    c.strokeStyle = `hsl(26 40% ${l - 9}% / .6)`;
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      const y = i * 32 + 5 + r() * 22;
      c.moveTo(0, y);
      c.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(40,20,5,.6)';
    c.fillRect(0, i * 32, 512, 3);
    for (const x of [22, 490]) {
      c.beginPath();
      c.arc(x, i * 32 + 17, 4, 0, 7);
      c.fill();
    }
  }
}, { repeat: true, keep: true }));

const rampTex = () => cached('ramp', () => canvasTex(512, 512, (c) => {
  c.fillStyle = '#ff8a1f';
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#ffb545';
  for (let i = -1; i < 3; i++) {
    const y = i * 256;
    c.beginPath();
    c.moveTo(0, y + 250);
    c.lineTo(256, y + 90);
    c.lineTo(512, y + 250);
    c.lineTo(512, y + 370);
    c.lineTo(256, y + 210);
    c.lineTo(0, y + 370);
    c.fill();
  }
  c.fillStyle = '#ffffff';
  c.fillRect(14, 0, 16, 512);
  c.fillRect(482, 0, 16, 512);
}, { repeat: true, keep: true }));

const padTex = () => cached('pad', () => canvasTex(256, 256, (c) => {
  c.fillStyle = '#053b52';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#3df5ff';
  for (let i = -1; i < 3; i++) {
    const y = i * 128;
    c.beginPath();
    c.moveTo(28, y + 118);
    c.lineTo(128, y + 34);
    c.lineTo(228, y + 118);
    c.lineTo(228, y + 78);
    c.lineTo(128, y - 6);
    c.lineTo(28, y + 78);
    c.fill();
  }
}, { repeat: true, keep: true }));

const textTex = (text, bg1, bg2, w = 1024, h = 192) => canvasTex(w, h, (c) => {
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  if (text === 'FINISH') {
    for (let y = 0; y < 4; y++) for (let x = 0; x < w / (h / 4); x++) {
      c.fillStyle = (x + y) % 2 ? '#15171c' : '#ffffff';
      c.fillRect((x * h) / 4, (y * h) / 4, h / 4, h / 4);
    }
    c.fillStyle = '#ff3d57';
    c.beginPath();
    c.roundRect(w * 0.2, h * 0.1, w * 0.6, h * 0.8, 40);
    c.fill();
  }
  c.font = `italic 900 ${h * 0.66}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.fillText(text, w / 2 + 6, h * 0.55 + 6);
  c.fillStyle = '#fff';
  c.fillText(text, w / 2, h * 0.55);
});

const signTex = (kind) => cached(`sign-${kind}`, () => canvasTex(256, 256, (c) => {
  c.translate(128, 128);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#20242e';
  c.beginPath();
  c.roundRect(-84, -84, 168, 168, 22);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.beginPath();
  c.roundRect(-74, -74, 148, 148, 16);
  c.fill();
  c.rotate(-Math.PI / 4);
  c.fillStyle = '#20242e';
  if (kind === 'jump') {
    c.beginPath();
    c.moveTo(-58, 34);
    c.lineTo(16, 34);
    c.lineTo(16, -6);
    c.closePath();
    c.fill();
    c.lineWidth = 11;
    c.strokeStyle = '#20242e';
    c.beginPath();
    c.arc(34, 22, 46, Math.PI * 1.25, Math.PI * 1.85);
    c.stroke();
    c.beginPath();
    c.moveTo(58, 12);
    c.lineTo(84, 0);
    c.lineTo(64, -22);
    c.fill();
  } else {
    c.font = `900 110px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('!', 0, 8);
  }
}, { keep: true }));

// ---- Shared geometry ----------------------------------------------------------------------------
const keep = (g) => {
  g.userData.keep = true;
  return g;
};
const barrierShape = new THREE.Shape([[-0.42, 0], [0.42, 0], [0.4, 0.22], [0.2, 0.42], [0.17, 0.92], [0.08, 1], [-0.08, 1], [-0.17, 0.92], [-0.2, 0.42], [-0.4, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)));
const barrierGeo = keep(new THREE.ExtrudeGeometry(barrierShape, { depth: 3.02, bevelEnabled: false }).translate(0, 0, -1.51));

export function makeCoinGeometry() {
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 0.2 : 0.42;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r);
  }
  const prep = (g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    return n;
  };
  return keep(mergeGeometries([
    prep(new THREE.TorusGeometry(0.66, 0.12, 8, 28)),
    prep(new THREE.CylinderGeometry(0.64, 0.64, 0.1, 28).rotateX(Math.PI / 2)),
    prep(new THREE.ExtrudeGeometry(star, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -0.11)),
  ]));
}

// ---- Build --------------------------------------------------------------------------------------
export function buildRoad(root, def, track, theme, land, lamb) {
  const add = (geo, mat, { cast = false, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    m.frustumCulled = false;
    root.add(m);
    return m;
  };
  const animated = [];
  const first = track.pieces[0];
  const last = track.pieces[track.pieces.length - 1];
  const pieces = [
    { ...first, z0: -VIEW_BACK, z1: 0 },
    ...track.pieces,
    { ...last, z0: last.z1, z1: last.z1 + VIEW_AHEAD },
  ];

  // Surfaces, grouped by texture.
  const strips = { road: [], plank: [], ramp: [] };
  const sides = new Tris();
  const [skirt, skirtDark] = theme.skirt.map((h) => new THREE.Color(h));
  const wood = [new THREE.Color(0x9a6a3c), new THREE.Color(0x7a4f29)];
  for (const p of pieces) {
    const w = p.sx / 2;
    const kind = p.ramp > 1.5 ? 'ramp' : p.open && !theme.floating ? 'plank' : 'road';
    // Long pieces are cut up so that the bend shader has vertices to work with.
    const n = Math.max(1, Math.ceil((p.z1 - p.z0) / 5));
    for (let i = 0; i < n; i++) {
      const at = (k) => {
        const z = p.z0 + ((p.z1 - p.z0) * k) / n;
        return [z, p.y0 + ((p.y1 - p.y0) * k) / n];
      };
      const [za, ya] = at(i);
      const [zb, yb] = at(i + 1);
      strips[kind].push([w, za, ya, zb, yb]);
      const c = p.open && !theme.floating ? wood : [skirt, skirtDark];
      const deep = (z, y) => (p.open || theme.floating ? y - 1 : Math.min(y - 1, land.base(z) - 1.2));
      for (const s of [-1, 1]) {
        const [a, b] = [[s * w, ya, za], [s * w, yb, zb]];
        const [d, e] = [[s * w, deep(zb, yb), zb], [s * w, deep(za, ya), za]];
        if (s > 0) sides.quad(a, b, d, e, i % 2 ? c[0] : c[1]);
        else sides.quad(b, a, e, d, i % 2 ? c[0] : c[1]);
      }
      if (p.open || theme.floating) sides.quad([-w, ya - 1, za], [w, ya - 1, za], [w, yb - 1, zb], [-w, yb - 1, zb], c[1]);
    }
    // End caps at gaps.
    const capped = (z) => track.gaps.some((g) => Math.abs(g.z0 - z) < 0.01 || Math.abs(g.z1 - z) < 0.01);
    for (const [z, y, dir] of [[p.z0, p.y0, -1], [p.z1, p.y1, 1]]) {
      if (!capped(z)) continue;
      const low = p.open || theme.floating ? y - 1 : Math.min(y - 1, land.base(z) - 1.2);
      const q = [[-w, y, z], [w, y, z], [w, low, z], [-w, low, z]];
      if (dir > 0) q.reverse();
      sides.quad(...q, skirtDark);
    }
  }
  const surface = (list, tile) => {
    const pos = [];
    const uv = [];
    for (const [w, za, ya, zb, yb] of list) {
      const v = [[-w, ya, za, 1, za], [-w, yb, zb, 1, zb], [w, yb, zb, 0, zb], [w, ya, za, 0, za]];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(v[i][0], v[i][1] + 0.02, v[i][2]);
        uv.push(v[i][3], v[i][4] / tile);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.88, ...o });
  add(surface(strips.road, 14), std({ map: roadTex(theme, def.biome), roughness: theme.road.candy ? 0.4 : 0.88 }));
  if (strips.plank.length) add(surface(strips.plank, 9), std({ map: plankTex() }));
  if (strips.ramp.length) add(surface(strips.ramp, 7), std({ map: rampTex(), roughness: 0.6 }));
  add(sides.build(), lamb, { cast: true });

  // Ice: a glossy sheet just above the road.
  if (track.ice.length) {
    const list = track.ice.flatMap((i) => Array.from({ length: 8 }, (_, k) => [6.1, i.z0 + ((i.z1 - i.z0) * k) / 8, i.y + 0.015, i.z0 + ((i.z1 - i.z0) * (k + 1)) / 8, i.y + 0.015]));
    add(surface(list, 9), std({ color: theme.floating ? 0xd6b8ff : 0xaee6ff, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.78 }));
  }

  // Side barriers.
  const slots = [];
  for (const p of pieces) {
    if (p.open) continue;
    const n = Math.round((p.z1 - p.z0) / 3) || 1;
    const step = (p.z1 - p.z0) / n;
    const pitch = -Math.atan2(p.y1 - p.y0, p.z1 - p.z0);
    for (let i = 0; i < n; i++) {
      const z = p.z0 + step * (i + 0.5);
      if (z > last.z1 + 200) continue;
      slots.push([z, p.y0 + ((p.y1 - p.y0) * (i + 0.5)) / n, pitch, step / 3 / Math.cos(pitch)]);
    }
  }
  const walls = new THREE.InstancedMesh(barrierGeo, new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: theme.floating ? 0x55306a : 0 }), slots.length * 2);
  const d = new THREE.Object3D();
  const color = new THREE.Color();
  slots.forEach(([z, y, pitch, len], i) => {
    for (const s of [0, 1]) {
      d.position.set((s ? 1 : -1) * (HALF + 0.42), y - 0.02, z);
      d.rotation.set(pitch, 0, 0);
      d.scale.set(1, 1, len);
      d.updateMatrix();
      walls.setMatrixAt(i * 2 + s, d.matrix);
      walls.setColorAt(i * 2 + s, color.set(theme.wall[Math.floor(z / 3) & 1]));
    }
  });
  walls.castShadow = true;
  walls.receiveShadow = true;
  walls.frustumCulled = false;
  root.add(walls);

  // Bridges: posts and rope lights along the open edges.
  const parts = [];
  for (const p of track.pieces.filter((q) => q.open)) {
    for (let z = p.z0 + 2; z < p.z1; z += 6) {
      for (const s of [-1, 1]) {
        const x = s * (p.sx / 2 - 0.12);
        if (theme.floating) parts.push({ g: ball(0.2, 1), c: 0x7ffbe6, p: [x, p.y0 + 0.15, z] });
        else {
          parts.push({ g: box(0.24, 0.55, 0.24), c: 0x7a4f29, p: [x, p.y0 + 0.25, z] }, { g: box(0.3, 0.12, 0.3), c: 0xffe066, p: [x, p.y0 + 0.56, z] });
          parts.push({ g: cyl(0.32, 0.45, theme.canyon, 6), c: 0x6d4524, c2: 0x8a5a30, p: [x * 0.8, p.y0 - 1 - theme.canyon / 2, z] });
        }
      }
    }
  }
  // Wall blocks to steer around.
  for (const w of track.walls) {
    parts.push({ g: new RoundedBoxGeometry(w.w, 1.2, 1.4, 2, 0.14), c: 0xe23b4e, p: [w.x, w.y + 0.6, w.z], flat: false });
    const n = Math.max(2, Math.round(w.w / 1.1));
    for (let i = 0; i < n; i++) parts.push({ g: box(0.42, 1.0, 0.05), c: 0xffffff, p: [w.x - w.w / 2 + (w.w * (i + 0.5)) / n, w.y + 0.6, w.z - 0.71], r: [0, 0, 0.45] });
    for (const s of [-1, 1]) parts.push({ g: cyl(0.12, 0.12, 0.5, 8), c: 0x30343f, p: [w.x + s * (w.w / 2 - 0.4), w.y + 1.4, w.z] }, { g: ball(0.2, 1), c: 0xffb020, p: [w.x + s * (w.w / 2 - 0.4), w.y + 1.75, w.z] });
  }
  // Tyre stacks before and after each jump, and flag poles beside it.
  for (const j of track.jumps) {
    for (const s of [-1, 1]) {
      const x = s * (HALF + 1.5);
      const y = theme.floating ? j.y0 - 0.6 : j.y0;
      if (!theme.floating) for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 3 - k; i++) parts.push({ g: new THREE.TorusGeometry(0.42, 0.2, 6, 12), c: k % 2 ? 0xf2f2f2 : 0x23262e, p: [x + s * 0.7, y + 0.15 + k * 0.36, j.z0 - 3 + i * 1.1], r: [Math.PI / 2, 0, 0] });
      }
      parts.push({ g: cyl(0.07, 0.07, 5.5, 6), c: 0xf4f4f4, p: [x, j.y1 + 1.4, j.z1 - 1] });
    }
  }
  if (parts.length) {
    const m = add(fuse(parts), lamb, { cast: true });
    m.castShadow = true;
  }

  // Waving flags at each jump.
  if (track.jumps.length) {
    const g = new THREE.PlaneGeometry(2.6, 1.3, 8, 2).translate(1.3, 0, 0);
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uBend = bend;
      sh.uniforms.uTime = time;
      sh.vertexShader = `uniform float uTime;\n${sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float fw = position.x * 0.4; transformed.z += sin(position.x * 2.4 - uTime * 7.0) * 0.28 * fw; transformed.y += sin(position.x * 1.6 - uTime * 5.0) * 0.1 * fw;')}`;
    };
    mat.customProgramCacheKey = () => 'flag';
    const flags = new THREE.InstancedMesh(g, mat, track.jumps.length * 2);
    track.jumps.forEach((j, i) => {
      for (const s of [0, 1]) {
        const x = (s ? 1 : -1) * (HALF + 1.5);
        d.position.set(x, j.y1 + 3.5, j.z1 - 1);
        d.rotation.set(0, s ? 0 : Math.PI, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        flags.setMatrixAt(i * 2 + s, d.matrix);
        flags.setColorAt(i * 2 + s, color.set(theme.accent[i % theme.accent.length]));
      }
    });
    flags.frustumCulled = false;
    root.add(flags);
  }

  // Boost pads.
  if (track.pads.length) {
    const g = track.pads.map((p) => new THREE.PlaneGeometry(4.6, 5).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(p.x, p.y + 0.07, p.z));
    const map = padTex();
    const m = add(mergeGeometries(g), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.5, 1.5, 1.5) }));
    m.receiveShadow = false;
    animated.push((t) => { map.offset.y = -((t * 1.6) % 1); });
    const rails = track.pads.flatMap((p) => [-1, 1].map((s) => ({ g: box(0.22, 0.2, 5), c: 0x3df5ff, p: [p.x + s * 2.4, p.y + 0.1, p.z] })));
    add(fuse(rails), new THREE.MeshBasicMaterial({ vertexColors: true }), { receive: false });
  }

  // Crates: one pyramid per marker. The pieces fly off as particles when hit.
  const crates = track.crates.map((c, i) => {
    const list = [];
    for (const [x, y, z, r] of [[-1.05, 0.5, 0, 0.1], [0, 0.5, 0.15, -0.08], [1.05, 0.5, 0, 0.12], [-0.5, 1.48, 0.05, 0.25], [0.55, 1.48, 0, -0.2], [0, 2.44, 0.05, 0.3]]) {
      list.push({ g: new RoundedBoxGeometry(0.96, 0.96, 0.96, 1, 0.06), c: 0xb8773a, c2: 0xe0a05a, p: [x, y, z], r: [0, r, 0] });
      for (const e of [-0.38, 0.38]) list.push({ g: box(1.0, 0.16, 1.0), c: 0x8a5426, p: [x, y + e, z], r: [0, r, 0] });
    }
    const m = new THREE.Mesh(fuse(list), lamb);
    m.position.set(c.x, c.y, c.z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.i = i;
    root.add(m);
    return m;
  });

  // Inflatable arches.
  const arch = (z, text, c1, c2) => {
    const y = lineY(track, z);
    const curve = new THREE.CatmullRomCurve3([[-9.6, -0.6], [-9.6, 5], [-7.6, 8.4], [-3, 9.6], [3, 9.6], [7.6, 8.4], [9.6, 5], [9.6, -0.6]].map(([a, b]) => new THREE.Vector3(a, b, 0)));
    const tube = new THREE.TubeGeometry(curve, 44, 0.95, 12).toNonIndexed();
    const u = tube.attributes.uv;
    const col = new Float32Array(u.count * 3);
    const [a, b] = [new THREE.Color(c1), new THREE.Color(c2)];
    for (let i = 0; i < u.count; i += 3) {
      const m = (u.getX(i) + u.getX(i + 1) + u.getX(i + 2)) / 3;
      const c = Math.floor(m * 11) % 2 ? a : b;
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    tube.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const g = new THREE.Group();
    const body = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
    body.castShadow = true;
    const sign = new THREE.Mesh(new RoundedBoxGeometry(9.4, 1.9, 0.5, 2, 0.12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    sign.position.set(0, 9.3, -0.9);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(9.1, 1.65), new THREE.MeshBasicMaterial({ map: textTex(text, c1, c2) }));
    face.position.set(0, 9.3, -1.17);
    face.rotation.y = Math.PI;
    g.add(body, sign, face);
    g.position.set(0, y, z);
    root.add(g);
  };
  arch(30, 'START', '#16b364', '#0fa3a3');
  arch(track.finishZ, 'FINISH', '#ff3d57', '#ffffff');
  for (const c of track.checkpoints) arch(c.z, 'CHECKPOINT', '#2f7df0', '#7a4fe0');
  // Chequered line on the road at the finish.
  const check = canvasTex(256, 64, (c) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
      c.fillStyle = (x + y) % 2 ? '#fff' : '#15171c';
      c.fillRect(x * 16, y * 16, 16, 16);
    }
  });
  add(new THREE.PlaneGeometry(13, 3.2).rotateX(-Math.PI / 2).translate(0, lineY(track, track.finishZ) + 0.06, track.finishZ), std({ map: check }));

  // Warning signs before each jump and distance boards every 100 m.
  const posts = [];
  const sign = (tex, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    m.position.set(x, y + 2.7, z);
    m.rotation.y = Math.PI + (x > 0 ? -0.25 : 0.25) * -1;
    root.add(m);
    posts.push({ g: cyl(0.07, 0.07, 2.6, 6), c: 0xd7dbe2, p: [x, y + 1.3, z + 0.08] });
  };
  for (const j of track.jumps) {
    const z = j.z0 - 16;
    const p = pieceAt(track, z);
    if (p && !p.open) for (const s of [-1, 1]) sign(signTex('jump'), s * (HALF + 1.9), lineY(track, z), z, 2.2, 2.2);
  }
  for (let z = 100; z < track.finishZ - 20; z += 100) {
    const p = pieceAt(track, z);
    if (!p || p.open) continue;
    const tex = canvasTex(256, 128, (c) => {
      c.fillStyle = '#fff';
      c.beginPath();
      c.roundRect(4, 4, 248, 120, 26);
      c.fill();
      c.fillStyle = hex(theme.wall[0]);
      c.beginPath();
      c.roundRect(12, 12, 232, 104, 20);
      c.fill();
      c.fillStyle = '#fff';
      c.font = `italic 900 64px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${z}m`, 126, 68);
    });
    sign(tex, HALF + 1.8, lineY(track, z), z, 2.4, 1.2);
  }
  if (posts.length) add(fuse(posts), lamb, { cast: true });

  return { crates, update: (t) => animated.forEach((f) => f(t)) };
}
