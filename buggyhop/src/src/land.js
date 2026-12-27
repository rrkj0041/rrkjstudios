// Terrain: one low-poly height field per level that follows the road, opens into canyons under the
// jumps and bridges, and rises into mountains further out.
import * as THREE from 'three';
import { BEND_GLSL, bend, fbm, noise, smooth, time, Tris } from './kit.js';

const COLS = [7.7, 9.6, 13, 18, 24, 31, 40, 51, 65, 84, 108, 138, 174, 218, 270, 330];
const XS = [...COLS.map((x) => -x).reverse(), ...COLS];
export const LAND_BACK = -90;
export const LAND_AHEAD = 430;
const FAR = 42;

export class Land {
  constructor(track, theme) {
    this.track = track;
    this.theme = theme;
    // Ground line: the road line with the jump crests taken out, so ramps stand up from the ground.
    const crest = new Set();
    for (const j of track.jumps) crest.add(j.z1);
    for (const g of track.gaps) if (crest.has(g.z0)) crest.add(g.z1);
    this.line = track.profile.filter((p) => !crest.has(p.z));
    // Canyons: gaps and wall-less bridges, joined up when they touch.
    const holes = [
      ...track.gaps.map((g) => [g.z0, g.z1]),
      ...track.pieces.filter((p) => p.open).map((p) => [p.z0 + 1.5, p.z1 - 1.5]),
    ].sort((a, b) => a[0] - b[0]);
    this.canyons = [];
    for (const [a, b] of holes) {
      const last = this.canyons[this.canyons.length - 1];
      if (last && a - last.b < 5) last.b = Math.max(last.b, b);
      else this.canyons.push({ a, b });
    }
    for (const c of this.canyons) c.y = Math.min(this.base(c.a), this.base(c.b)) - theme.canyon;
    this.#grid();
  }

  base(z) {
    const p = this.line;
    if (z <= p[0].z) return p[0].y;
    for (let i = 1; i < p.length; i++) {
      if (z <= p[i].z) return p[i - 1].y + ((p[i].y - p[i - 1].y) * (z - p[i - 1].z)) / (p[i].z - p[i - 1].z || 1);
    }
    return p[p.length - 1].y;
  }
  canyonAt(z) { return this.canyons.find((c) => z > c.a && z < c.b); }
  riverX(z) { return 45 + 11 * Math.sin(z / 62) + 5 * Math.sin(z / 23); }

  height(x, z) {
    const th = this.theme;
    const ax = Math.abs(x);
    const g = this.base(z);
    const c = this.canyonAt(z);
    let y = g - 0.22;
    if (th.sea) {
      const w = fbm(x / 34 + 50, z / 34);
      y += smooth(9, 22, ax) * (w - 0.35) * 5;
      y -= smooth(24 + w * 26, 62 + w * 26, ax) * 13;
      const isle = Math.max(0, fbm(x / 95 + 9, z / 95 + 4) - 0.5) * 5;
      y += smooth(95, 170, ax) * isle * th.mountains;
    } else {
      y += smooth(10, 60, ax) * (fbm(x / 55, z / 55) - 0.38) * th.hills * 2;
      let m = 1 - Math.abs(fbm(x / 120 + 31, z / 120 + 12) * 2 - 1);
      m = th.mesa ? Math.round(m * 5) / 5 : m * m;
      y += smooth(78, 215, ax) * (m * 1.15 + noise(x / 26, z / 26) * 0.2) * th.mountains;
      if (th.river) y -= 5.5 * (1 - smooth(6, 14, Math.abs(x - this.riverX(z))));
    }
    if (c) y += (c.y - y) * (1 - smooth(58, 112, ax));
    return y;
  }

  #grid() {
    const zs = new Set();
    const end = this.track.finishZ + LAND_AHEAD;
    for (let z = LAND_BACK; z <= end; z += 6) if (!this.canyons.some((c) => Math.abs(z - c.a) < 2.5 || Math.abs(z - c.b) < 2.5)) zs.add(z);
    for (const c of this.canyons) for (const z of [c.a - 0.05, c.a + 0.9, c.b - 0.9, c.b + 0.05]) zs.add(z);
    this.zs = [...zs].sort((a, b) => a - b);
    this.ys = this.zs.map((z, i) => XS.map((x, j) => {
      // Rough up the grid a little so it does not look like a grid.
      const ax = Math.abs(x);
      if (ax > 100) {
        // The far slopes only need big facets; following every row there gives thin striped triangles.
        const k = Math.floor(z / FAR);
        return this.far(j, k) + (this.far(j, k + 1) - this.far(j, k)) * (z / FAR - k);
      }
      return this.height(x, z) + (ax > 14 ? (noise(i * 1.7, j * 2.3) - 0.5) * Math.min(3, ax * 0.03) : 0);
    }));
  }

  // Height of the far slopes at column j, n steps of FAR along the road.
  far(j, n) {
    return this.height(XS[j], n * FAR) + (noise(n * 1.7, j * 2.3) - 0.5) * 9;
  }

  // Height of the mesh itself, so that trees stand on it.
  sample(x, z) {
    const find = (arr, v) => {
      let lo = 0;
      let hi = arr.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (arr[m] <= v) lo = m;
        else hi = m;
      }
      return lo;
    };
    const i = find(this.zs, z);
    const j = find(XS, x);
    const u = (x - XS[j]) / (XS[j + 1] - XS[j]);
    const v = (z - this.zs[i]) / (this.zs[i + 1] - this.zs[i]);
    const [a, b, c, d] = [this.ys[i][j], this.ys[i][j + 1], this.ys[i + 1][j], this.ys[i + 1][j + 1]];
    return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  }

  build(root, material) {
    const th = this.theme;
    const col = (h) => new THREE.Color(h);
    const ground = th.ground.map(col);
    const cliff = th.cliff.map(col);
    const peak = th.peak.map(col);
    const bank = col(th.bank);
    const out = new THREE.Color();
    const rock = new THREE.Color();
    const n = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const faceColor = (a, b, c) => {
      e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      n.crossVectors(e1, e2).normalize();
      const x = (a[0] + b[0] + c[0]) / 3;
      const y = (a[1] + b[1] + c[1]) / 3;
      const z = (a[2] + b[2] + c[2]) / 3;
      const up = Math.abs(n.y);
      const rel = y - this.base(z);
      const k = noise(x / 13 + 3, z / 13);
      const speck = noise(x * 1.3, z * 1.3);
      out.copy(ground[0]).lerp(ground[1], smooth(0.35, 0.75, k)).lerp(ground[2], smooth(0.62, 0.9, noise(x / 21, z / 21 + 8)) * 0.8);
      if (Math.abs(x) < 9.7) out.lerp(bank, 0.55);
      if (th.sea) out.lerp(bank, smooth(0.6, -2.2, rel));
      if (rel > 15) out.lerp(peak[0], smooth(15, 32, rel)).lerp(peak[1], smooth(34, 58, rel));
      if (th.mesa) {
        if (up < 0.62) out.copy(cliff[0]).lerp(cliff[1], Math.sin(y * 1.1) > 0 ? 0.9 : 0.1);
      } else {
        // Soft blends: hard limits turned the long triangles of the far slopes into stripes.
        rock.copy(cliff[0]).lerp(cliff[1], smooth(0.3, 0.7, k));
        out.lerp(rock, smooth(0.72, 0.42, up) * (rel > 15 ? 0.55 : 1));
        if (!th.sea) out.lerp(peak[2], smooth(40, 62, rel + (k - 0.5) * 14));
      }
      return out.multiplyScalar(0.94 + speck * 0.12);
    };
    // Split along the road so that what is behind the camera can be skipped.
    const ROWS = 26;
    for (let start = 0; start < this.zs.length - 1; start += ROWS) {
      const t = new Tris();
      for (let i = start; i < Math.min(start + ROWS, this.zs.length - 1); i++) {
        const [z0, z1] = [this.zs[i], this.zs[i + 1]];
        for (let j = 0; j < XS.length - 1; j++) {
          const [x0, x1] = [XS[j], XS[j + 1]];
          if (Math.min(Math.abs(x0), Math.abs(x1)) > 100) continue; // see the far slopes below
          const a = [x0, this.ys[i][j], z0];
          const b = [x1, this.ys[i][j + 1], z0];
          const c = [x0, this.ys[i + 1][j], z1];
          const d = [x1, this.ys[i + 1][j + 1], z1];
          t.tri(a, d, b, faceColor(a, d, b));
          t.tri(a, c, d, faceColor(a, c, d));
        }
      }
      const mesh = new THREE.Mesh(t.build(), material);
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingSphere();
      mesh.geometry.boundingSphere.radius += 60; // room for the bend
      root.add(mesh);
    }
    // Far slopes: one big facet pair per FAR metres, meeting the finer grid along straight edges.
    const t = new Tris();
    const last = Math.ceil(this.zs[this.zs.length - 1] / FAR);
    for (let n = Math.floor(LAND_BACK / FAR); n < last; n++) {
      for (let j = 0; j < XS.length - 1; j++) {
        if (Math.min(Math.abs(XS[j]), Math.abs(XS[j + 1])) <= 100) continue;
        const at = (dj, dn) => [XS[j + dj], this.far(j + dj, n + dn), (n + dn) * FAR];
        const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
        t.tri(a, d, b, faceColor(a, d, b));
        t.tri(a, c, d, faceColor(a, c, d));
      }
    }
    const mesh = new THREE.Mesh(t.build(), material);
    mesh.frustumCulled = false;
    root.add(mesh);
  }

  // River strip and canyon floors. The strip dives into each canyon, which reads as a waterfall.
  buildWater(root, material) {
    const t = new Tris();
    const white = new THREE.Color(1, 1, 1);
    const level = (c) => c.y + 1.6;
    if (this.theme.river) {
      for (let i = 0; i < this.zs.length - 1; i++) {
        const [z0, z1] = [this.zs[i], this.zs[i + 1]];
        const at = (z) => {
          const c = this.canyonAt(z);
          return { x: this.riverX(z), y: c ? level(c) + 0.1 : this.base(z) - 2.9 };
        };
        const [p, q] = [at(z0), at(z1)];
        t.quad([p.x - 13, p.y, z0], [q.x - 13, q.y, z1], [q.x + 13, q.y, z1], [p.x + 13, p.y, z0], white);
      }
    }
    if (!this.theme.sea && !this.theme.floating) {
      for (const c of this.canyons) t.quad([-112, level(c), c.a], [-112, level(c), c.b], [112, level(c), c.b], [112, level(c), c.a], white);
    }
    if (!t.pos.length) return;
    const mesh = new THREE.Mesh(t.build(), material);
    mesh.frustumCulled = false;
    root.add(mesh);
  }
}

export function waterMaterial([deep, light]) {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { deep: { value: new THREE.Color(deep) }, light: { value: new THREE.Color(light) } }]),
    vertexShader: `${BEND_GLSL}
      varying vec3 vW; varying vec3 vN;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal;
        vec4 mvPosition = bendView(viewMatrix * w);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 deep; uniform vec3 light; uniform float uTime; varying vec3 vW; varying vec3 vN;
      #include <common>
      #include <fog_pars_fragment>
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        bool fall = abs(vN.y) < 0.6;
        vec2 p = fall ? vec2(vW.x * 0.9, vW.y * 0.25 + uTime * 5.0) : vW.xz * 0.16;
        float a = n(p + vec2(uTime * 0.25, uTime * 0.12)), b = n(p * 2.3 - vec2(uTime * 0.2, uTime * 0.31));
        float w = a * 0.6 + b * 0.4;
        vec3 c = mix(deep, light, smoothstep(0.25, 0.75, w));
        c = mix(c, vec3(1.0), fall ? smoothstep(0.35, 0.8, w) : smoothstep(0.72, 0.76, w) * 0.75);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uTime = time;
  m.uniforms.uBend = bend;
  m.side = THREE.DoubleSide;
  return m;
}
