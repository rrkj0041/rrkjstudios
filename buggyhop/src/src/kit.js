// Shared rendering helpers: the road-bend shader, geometry merging, canvas textures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- World bend -------------------------------------------------------------------------------
// The physics track is a straight line. Bending everything in view space makes the road sweep left
// and right and roll over the horizon, without touching collisions. The depth (shadow) shaders are
// left alone on purpose: shadows are worked out in the unbent world.
export const bend = { value: new THREE.Vector2(0, -0.00035) };
export const time = { value: 0 };

export const BEND_GLSL = `
uniform vec2 uBend;
vec4 bendView(vec4 p) { float d = clamp(-p.z - 7.0, 0.0, 460.0); p.xy += uBend * d * d; return p; }
`;
const PROJECT = '#include <project_vertex>';
const PROJECT_BENT = THREE.ShaderChunk.project_vertex.replace('gl_Position =', 'mvPosition = bendView(mvPosition);\ngl_Position =');
for (const name of ['standard', 'physical', 'lambert', 'basic']) {
  const lib = THREE.ShaderLib[name];
  lib.vertexShader = BEND_GLSL + lib.vertexShader.replace(PROJECT, PROJECT_BENT);
}
THREE.Material.prototype.onBeforeCompile = function onBeforeCompile(shader) {
  shader.uniforms.uBend = bend;
};

// Sway for plants: the higher the vertex, the more it moves.
export function windy(material, amount) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend;
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
      #else
      float ph = 0.0;
      #endif
      float sway = max(position.y, 0.0) * ${amount.toFixed(4)};
      transformed.x += (sin(uTime * 1.7 + ph) + 0.4 * sin(uTime * 4.1 + ph * 2.0)) * sway;
      transformed.z += cos(uTime * 1.3 + ph) * 0.6 * sway;`)}`;
  };
  material.customProgramCacheKey = () => `wind${amount}`;
  return material;
}

// ---- Geometry ---------------------------------------------------------------------------------
const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

// Turns {g, c, c2, p, r, s, flat} into a plain geometry with vertex colours. c2 = colour at the top.
function bake({ g, c = 0xffffff, c2 = c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], flat = true }) {
  let geo = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
  const scale = Array.isArray(s) ? s : [s, s, s];
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...scale)));
  if (flat) geo.computeVertexNormals();
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  tmpA.set(c);
  tmpB.set(c2);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / (max.y - min.y || 1);
    col[i * 3] = tmpA.r + (tmpB.r - tmpA.r) * t;
    col[i * 3 + 1] = tmpA.g + (tmpB.g - tmpA.g) * t;
    col[i * 3 + 2] = tmpA.b + (tmpB.b - tmpA.b) * t;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
export const fuse = (parts) => mergeGeometries(parts.map(bake));

export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cyl = (r1, r2, h, n = 8) => new THREE.CylinderGeometry(r1, r2, h, n);
export const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
export const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

// A list of loose triangles with per-face colour. Used for terrain and road sides.
export class Tris {
  pos = [];
  col = [];
  tri(a, b, c, color) {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b);
  }
  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

// ---- Noise ------------------------------------------------------------------------------------
const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = x - xi;
  const v = y - yi;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * su;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * su;
  return a + (b - a) * sv;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
export const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---- Textures ---------------------------------------------------------------------------------
export function canvasTex(w, h, draw, { repeat = false, keep = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.keep = keep;
  return t;
}

export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    for (const m of [o.material].flat()) {
      if (!m || m.userData.keep) continue;
      if (m.map && !m.map.userData.keep) m.map.dispose();
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}

export const FONT = '"Rubik", "Segoe UI", system-ui, sans-serif';
