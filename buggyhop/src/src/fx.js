// Pooled particles (one draw call) and tumbling crate debris (one instanced mesh).
import * as THREE from 'three';
import { BEND_GLSL, bend, box, fuse } from './kit.js';

const MAX = 900;
const tint = new THREE.Color();
const rnd = (s = 1) => (Math.random() - 0.5) * s;

export class Particles {
  constructor() {
    const f = (n) => new Float32Array(MAX * n);
    Object.assign(this, { pos: f(3), vel: f(3), col: f(3), size: f(1), alpha: f(1), glow: f(1), life: f(1), max: f(1), grav: f(1), s0: f(1), grow: f(1), drag: f(1), next: 0, live: 0 });
    const g = (this.geo = new THREE.BufferGeometry());
    const attr = (name, arr, n) => g.setAttribute(name, new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage));
    attr('position', this.pos, 3);
    attr('aColor', this.col, 3);
    attr('aSize', this.size, 1);
    attr('aAlpha', this.alpha, 1);
    attr('aGlow', this.glow, 1);
    this.scale = { value: 400 };
    // Premultiplied blending: aGlow 0 = soft smoke, 1 = additive light, both in one draw.
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uScale: this.scale, uBend: bend },
      vertexShader: `${BEND_GLSL} attribute vec3 aColor; attribute float aSize, aAlpha, aGlow; varying vec4 vC; varying float vG; uniform float uScale;
        void main() { vC = vec4(aColor, aAlpha); vG = aGlow; vec4 mv = bendView(modelViewMatrix * vec4(position, 1.0)); gl_PointSize = aAlpha > 0.0 ? aSize * uScale / max(1.0, -mv.z) : 0.0; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; varying float vG;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, vG > 0.5 ? 0.0 : 0.45, d) * vC.a; if (a < 0.01) discard;
          gl_FragColor = vec4(vC.rgb * (1.0 + vG), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vG)); }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  emit(x, y, z, vx, vy, vz, color, size, life, { grav = 0, glow = 0, grow = 0.5, drag = 0 } = {}) {
    const i = this.next;
    this.next = (i + 1) % MAX;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    tint.set(color).toArray(this.col, i * 3);
    this.size[i] = this.s0[i] = size;
    this.life[i] = this.max[i] = life;
    this.grav[i] = grav;
    this.glow[i] = glow;
    this.grow[i] = grow;
    this.drag[i] = drag;
  }
  burst(x, y, z, n, color, speed, size, life, opt) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const u = Math.random() * 0.9 + 0.1;
      const s = speed * (0.5 + Math.random() * 0.5);
      this.emit(x, y, z, Math.cos(a) * s * u, s * (1.2 - u), Math.sin(a) * s * u, Array.isArray(color) ? color[i % color.length] : color, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), opt);
    }
  }
  dust(x, y, z, color, n, spread, size) {
    for (let i = 0; i < n; i++) this.emit(x + rnd(spread), y + Math.random() * 0.2, z + rnd(spread), rnd(5), 0.8 + Math.random() * 2, rnd(5), color, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.6, { grav: 0.5, grow: 1.4, drag: 2.5 });
  }
  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.max[i]);
      const k = i * 3;
      const d = 1 - Math.min(0.9, this.drag[i] * dt);
      this.vel[k] *= d;
      this.vel[k + 1] = (this.vel[k + 1] - this.grav[i] * dt) * d;
      this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      this.alpha[i] = this.glow[i] ? t : Math.min(1, t * 1.6) * 0.55;
      this.size[i] = this.s0[i] * (1 + this.grow[i] * (1 - t));
    }
    for (const n of ['position', 'aColor', 'aSize', 'aAlpha', 'aGlow']) this.geo.attributes[n].needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

export class Debris {
  constructor() {
    const N = (this.n = 36);
    const g = fuse([{ g: box(0.62, 0.16, 0.5), c: 0xb8773a, c2: 0xe0a05a }]);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), N);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.bits = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -999, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0, floor: 0 }));
    this.next = 0;
    this.o = new THREE.Object3D();
    this.active = true;
  }
  smash(x, y, z, speed) {
    this.active = true;
    for (let i = 0; i < 18; i++) {
      const b = this.bits[this.next];
      this.next = (this.next + 1) % this.n;
      b.p.set(x + rnd(2.6), y + 0.3 + Math.random() * 2.2, z + rnd(1));
      b.v.set(rnd(13), 4 + Math.random() * 8, speed * (0.45 + Math.random() * 0.6));
      b.w.set(rnd(16), rnd(16), rnd(16));
      b.life = 2.2;
      b.floor = y;
    }
  }
  update(dt) {
    if (!this.active) return;
    this.active = false;
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        this.active = true;
        b.life -= dt;
        b.v.y -= 22 * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < b.floor + 0.1 && b.v.y < 0) {
          b.p.y = b.floor + 0.1;
          b.v.y *= -0.4;
          b.v.x *= 0.6;
          b.v.z *= 0.6;
          b.w.multiplyScalar(0.5);
        }
        b.r.x += b.w.x * dt;
        b.r.y += b.w.y * dt;
        b.r.z += b.w.z * dt;
      }
      this.o.position.copy(b.p);
      this.o.rotation.copy(b.r);
      this.o.scale.setScalar(Math.max(0, Math.min(1, b.life * 2)));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
