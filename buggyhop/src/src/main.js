import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import * as audio from './audio.js';
import { Buggy } from './buggy.js';
import { Debris, Particles } from './fx.js';
import { Input } from './input.js';
import { bend, disposeTree, time } from './kit.js';
import { Land, waterMaterial } from './land.js';
import { coinsFor3, FREE_ROAM, LEVELS, starsFor, totalCoins } from './levels.js';
import * as platform from './platform.js';
import { buildRoad, makeCoinGeometry } from './road.js';
import * as store from './save.js';
import { buildScenery, makeSky, makeWeather } from './scenery.js';
import { lineY, Sim } from './sim.js';
import { PLAYGAMA } from './storage.js';
import { themeFor } from './themes.js';
import { $, createUI, el, icon } from './ui.js';

const { clamp, lerp } = THREE.MathUtils;
// The host platform first: on Playgama nothing may load or draw before the Bridge is up.
await platform.init();
const touch = document.body.classList.contains('touch');
const FLIP_BONUS = 10;
// First-time tips for levels 1 to 3, shown with "Go!".
const TIPS = touch
  ? ['Hold Gas to drive. The arrows steer.', 'Tap the bolt to boost before a ramp.', 'In the air, lift off Gas and press it again to flip.']
  : ['Hold Up or W to drive. Left and Right steer.', 'Press Space to boost before a ramp.', 'In the air, let go of Up and press it again to flip.'];
const AIR_BONUS = 2;

// ---- Quality tiers ------------------------------------------------------------------------------
const TIERS = [
  { ratio: 1, shadow: 0, post: false, density: 0.45 },
  { ratio: 1.5, shadow: 1024, post: false, density: 0.7 },
  { ratio: 1.75, shadow: 2048, post: true, density: 1 },
];
const startTier = (q) => (q === 'high' ? 2 : q === 'low' ? 0 : autoTier);
let autoTier = 1; // measured once at start-up, see pickTier

// ---- Renderer -----------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 90, 420);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 470);
const sky = makeSky();
scene.add(sky.mesh);
const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1);
const sun = new THREE.DirectionalLight(0xffffff, 3);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 42, bottom: -34, near: 1, far: 190 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
const particles = new Particles();
const debris = new Debris();
scene.add(particles.points, debris.mesh);
const lamb = new THREE.MeshLambertMaterial({ vertexColors: true });
lamb.userData.keep = true;

// Post-processing, top tier only: bloom, then a light grade with a vignette and a zoom smear on boost.
let composer = null;
let grade = null;
function buildComposer() {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.55, 0.92));
  composer.addPass(new OutputPass());
  grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, zoom: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float zoom; varying vec2 vUv;
      void main() { vec2 d = vUv - vec2(0.5, 0.52); float r = dot(d, d); vec3 c = texture2D(tDiffuse, vUv).rgb;
        if (zoom > 0.01) { vec2 s = d * r * zoom * 0.05; for (int i = 1; i < 6; i++) c += texture2D(tDiffuse, vUv - s * float(i)).rgb; c /= 6.0; }
        c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.1);
        c *= 1.0 - r * 0.42;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  composer.addPass(grade);
}

let tier = 1;
function resize() {
  const t = TIERS[tier];
  const [w, h] = [Math.max(1, innerWidth), Math.max(1, innerHeight)];
  renderer.setPixelRatio(Math.min(devicePixelRatio, t.ratio));
  renderer.setSize(w, h, false);
  composer?.setPixelRatio(renderer.getPixelRatio());
  composer?.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
function setTier(n) {
  tier = n;
  const t = TIERS[n];
  if (t.post && !composer) buildComposer();
  const on = t.shadow > 0;
  if (renderer.shadowMap.enabled !== on) {
    renderer.shadowMap.enabled = on;
    scene.traverse((o) => [o.material].flat().forEach((m) => m && (m.needsUpdate = true)));
  }
  sun.castShadow = on;
  if (on && sun.shadow.mapSize.x !== t.shadow) {
    sun.shadow.mapSize.set(t.shadow, t.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  resize();
}
addEventListener('resize', resize);

// ---- State --------------------------------------------------------------------------------------
audio.init();
const save = store.load();
await audio.preload((k) => platform.progress(25 + k * 40));
store.hooks.onSave = platform.pushSave;
audio.setMusic(save.settings.music);
await Promise.race([
  Promise.all(['500 16px Rubik', '700 16px Rubik', 'italic 900 16px Rubik'].map((f) => document.fonts.load(f))).catch(() => {}),
  new Promise((r) => setTimeout(r, 1500)),
]);

const input = new Input();
const IDLE = { steer: 0, gas: 0, brake: 0, boost: false, tilt: 0 };
const BRAKE = { ...IDLE, brake: 1 };
const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const m4 = new THREE.Object3D();

let mode = 'menu'; // menu | count | play | over
let paused = false;
let hostPaused = false;
let kind = { type: 'career' };
let index = 0;
let sim;
let theme;
let world; // everything built for the current track
let buggy;
let buggyKey = '';
let clock = 0; // race time
let countdown = 0;
let overTimer = 0;
let bonus = 0;
let slowmo = 0;
let shake = 0;
let wasAir = false;
let fallSpeed = 0;
let boosting = false;
let lastV = 0;
let toastLeft = 0;
let fov = 60;
let camY = 0;
let orbit = 0.6;
let shotCar = null;
const player = new THREE.Vector3();

const coinGeo = makeCoinGeometry();
coinGeo.userData.keep = true;
const coinMat = new THREE.MeshStandardMaterial({ color: 0xffbe1a, metalness: 0.75, roughness: 0.24, emissive: 0xff9500, emissiveIntensity: 0.38 });
coinMat.userData.keep = true;

// Reflections come from a tiny version of the world's own sky.
const pmrem = new THREE.PMREMGenerator(renderer);
let envFor = '';
let envTarget = null;
function makeEnv(id) {
  if (envFor === id) return;
  envFor = id;
  const s = new THREE.Scene();
  const dome = makeSky();
  dome.set(theme);
  s.add(dome.mesh);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: theme.ground[0] }));
  s.add(floor);
  for (const [x, y, z, w, k] of [[-6, 7, -3, 4, 7], [7, 6, 3, 3, 5], [0, 9, 0, 5, 4]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, w * 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) }));
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    s.add(p);
  }
  const keep = bend.value.clone();
  bend.value.set(0, 0);
  const old = envTarget;
  envTarget = pmrem.fromScene(s, 0.02, 0.1, 100);
  scene.environment = envTarget.texture;
  bend.value.copy(keep);
  old?.dispose();
  disposeTree(s);
  scene.environmentIntensity = 0.55;
}

function setBuggy(car, paint) {
  const key = `${car.id}-${paint}`;
  if (buggyKey === key) return;
  buggyKey = key;
  if (buggy) {
    scene.remove(buggy.group);
    disposeTree(buggy.group);
  }
  buggy = new Buggy(car.id, paint, car.cab);
  scene.add(buggy.group);
}
const myPaint = (car) => save.paint[car.id] ?? store.PAINTS[0];

// ---- Loading a track ------------------------------------------------------------------------------
let builtFor = null;
function load(def) {
  const car = store.carById(save.selected);
  setBuggy(car, myPaint(car));
  sim = new Sim(def, store.statsFor(car));
  // Replaying the same track reuses the scenery; only coins and crates come back.
  if (builtFor?.def === def && builtFor.tier === tier) world.crates.forEach((c) => (c.visible = true));
  else buildWorld(def);
  bonus = clock = slowmo = shake = fallSpeed = lastV = 0;
  wasAir = boosting = false;
  particles.clear();
  toast('');
  $('lvl').textContent = kind.type === 'career' ? `Level ${def.id}` : kind.type === 'roam' ? 'Free Roam' : kind.ch.name;
  $('cointotal').textContent = `/ ${totalCoins(def)}`;
  $('railmarks').replaceChildren(...sim.track.checkpoints.map((c) => {
    const i = el('i');
    i.style.left = `${(c.z / sim.track.finishZ) * 100}%`;
    return i;
  }));
  document.documentElement.style.setProperty('--w1', theme.ui[0]);
  document.documentElement.style.setProperty('--w2', theme.ui[1]);
  sync(1);
  snapCamera();
}

function buildWorld(def) {
  if (world) {
    scene.remove(world.root);
    disposeTree(world.root);
  }
  theme = themeFor(def.biome);
  builtFor = { def, tier };
  const root = new THREE.Group();
  const track = sim.track;
  const density = TIERS[tier].density;
  sky.set(theme);
  makeEnv(def.biome);
  scene.fog.color.set(theme.fog[0]);
  scene.fog.near = theme.fog[1];
  scene.fog.far = theme.fog[2];
  renderer.setClearColor(theme.fog[0]);
  sun.color.set(theme.sun[0]);
  sun.intensity = theme.sun[1];
  hemi.color.set(theme.hemi[0]);
  hemi.groundColor.set(theme.hemi[1]);
  hemi.intensity = theme.hemi[2];

  const land = new Land(track, theme);
  const water = waterMaterial(theme.water);
  let sea = null;
  if (!theme.floating) {
    land.build(root, lamb);
    land.buildWater(root, water);
    if (theme.sea) {
      sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1100, 40, 60).rotateX(-Math.PI / 2), water);
      sea.frustumCulled = false;
      root.add(sea);
    }
  }
  const road = buildRoad(root, def, track, theme, land, lamb);
  const scenery = buildScenery(root, def, track, theme, land, lamb, density);
  for (const g of scenery.falls) {
    const m = new THREE.Mesh(g, water);
    m.frustumCulled = false;
    root.add(m);
  }
  const weather = makeWeather(theme.ambient, density);
  root.add(weather.points);
  const coins = new THREE.InstancedMesh(coinGeo, coinMat, Math.max(1, track.coins.length));
  coins.castShadow = true;
  coins.frustumCulled = false;
  root.add(coins);
  scene.add(root);
  world = { root, land, sea, crates: road.crates, road, scenery, weather, coins, popped: new Map() };
}

// ---- Flow -----------------------------------------------------------------------------------------
function start(def, quick) {
  ui.show(null);
  load(def);
  mode = 'count';
  paused = false;
  audio.suspend(false);
  countdown = quick ? 0.75 : 2.4;
  document.body.classList.remove('inmenu');
  if (!quick) toast(kind.type === 'career' ? `Level ${def.id}` : kind.type === 'roam' ? 'Free Roam' : kind.ch.name, kind.type === 'career' ? def.name : kind.type === 'roam' ? 'Take it easy' : kind.ch.text, 9);
}
function toMenu(show) {
  mode = 'menu';
  paused = false;
  audio.suspend(false);
  toast('');
  input.clear();
  document.body.classList.add('inmenu');
  show();
}

const game = {
  play(id) {
    kind = { type: 'career' };
    index = clamp(id - 1, 0, LEVELS.length - 1);
    start(LEVELS[index]);
  },
  roam() {
    kind = { type: 'roam' };
    start(FREE_ROAM);
  },
  challenge(ch) {
    kind = { type: 'challenge', ch };
    start(LEVELS[ch.track - 1]);
  },
  restart: () => start(sim.def, true),
  pause() {
    if (mode !== 'play' && mode !== 'count') return;
    paused = true;
    input.clear();
    audio.suspend(true);
    ui.pause();
  },
  resume() {
    paused = false;
    audio.suspend(false);
    ui.show(null);
  },
  quit: () => toMenu(() => ui.levels()),
  // Home screen backdrop: the world you are about to play, with your buggy on the start line.
  showcase(def) {
    shotCar = null;
    if (sim?.def !== def || mode !== 'menu' || sim.z > 6) load(def);
    else setBuggy(store.carById(save.selected), myPaint(store.carById(save.selected)));
  },
  preview(car, paint) {
    shotCar = car;
    if (sim.z > 6) load(sim.def);
    setBuggy(car, paint);
  },
  quality(name) {
    setTier(startTier(name));
    slowFrames = 0;
  },
  // True while the host (an ad, a hidden tab) holds the game: timers on screens wait.
  held: () => hostPaused || document.hidden,
};
const ui = createUI(save, game);

function toast(text, sub = '', hold = 1.1) {
  const t = $('toast');
  t.replaceChildren(text, ...(sub ? [el('small', '', sub)] : []));
  t.classList.remove('on');
  if (text) {
    void t.offsetWidth; // restart the animation
    t.classList.add('on');
  }
  toastLeft = text ? hold : 0;
}

function finish() {
  mode = 'over';
  overTimer = 1.15;
  audio.sfx.win();
  const p = sim.chassis.position;
  const paper = [...theme.accent, 0xffffff];
  for (const x of [-6, 6]) for (let i = 0; i < 70; i++) {
    particles.emit(p.x * 0.3 + x, p.y + 1, p.z + 9 + Math.random() * 5, -Math.sign(x) * Math.random() * 9, 9 + Math.random() * 11, sim.speed * 0.45 + Math.random() * 6, paper[i % paper.length], 0.42, 2.4, { grav: 13, grow: 0, drag: 0.6 });
  }
}
function showFinish() {
  const def = sim.def;
  const coins = sim.coinsGot.size;
  const run = { coins, flips: sim.flips, stars: 0, time: clock };
  const stats = [[`${coins}/${totalCoins(def)}`, 'Coins'], [`${clock.toFixed(1)}s`, def.par ? `Target ${def.par}s` : 'Time']];
  const levels = { label: 'Levels', icon: 'grid', alt: true, go: () => game.quit() };
  const replay = { label: 'Replay', icon: 'redo', alt: true, go: () => start(def, true) };
  if (kind.type === 'career') {
    run.stars = starsFor(def, coins, clock);
    const first = !(save.stars[def.id] > 0);
    const earned = store.recordFinish(def.id, run.stars, coins, bonus);
    store.trackTasks(run);
    platform.sendScore(store.starCount());
    const next = LEVELS[index + 1];
    const newWorld = next && next.biome !== def.biome;
    ui.result({
      title: next ? `Level ${def.id} complete!` : 'All levels complete!',
      stars: run.stars,
      stats: [...stats, [`+${earned}`, 'Earned']],
      news: next && first ? (newWorld ? `New world: ${themeFor(next.biome).name}!` : `Level ${next.id} unlocked!`) : '',
      text: run.stars === 1 ? 'Collect half the coins for 2 stars' : run.stars === 2 ? `Get ${coinsFor3(def)} coins within ${def.par}s for 3 stars` : '',
      actions: next ? [{ label: `Next: Level ${next.id}`, icon: 'play', go: () => game.play(next.id) }, replay, levels] : [{ ...levels, alt: false }, replay],
      auto: next ? 8 : 0,
    });
  } else if (kind.type === 'roam') {
    store.trackTasks(run);
    const n = store.recordRoam(coins);
    ui.result({ title: 'Nice drive!', stats: [...stats, [`+${n}`, 'Earned']], text: n ? '' : `Free Roam pays up to ${store.ROAM_CAP} coins a day`, actions: [{ label: 'Drive again', icon: 'redo', go: () => start(def, true) }, { ...levels, label: 'Menu', go: () => toMenu(() => ui.home()) }] });
  } else {
    store.trackTasks(run);
    const ok = kind.ch.ok(run, def);
    const n = ok ? store.completeChallenge(kind.ch) : 0;
    ui.result({ title: ok ? 'Challenge done!' : 'Not yet', stats: [...stats, [String(run.flips), 'Flips']], news: n ? `+${n} coins` : '', text: ok ? '' : kind.ch.text, actions: [{ label: 'Try again', icon: 'redo', alt: ok, go: () => start(def, true) }, { label: 'Challenges', icon: 'target', alt: !ok, go: () => toMenu(() => ui.challenges()) }] });
  }
}
function showFall() {
  const saved = sim.checkpoint >= 0;
  const retry = { label: 'Restart level', icon: 'redo', alt: saved, go: () => start(sim.def, true) };
  const levels = { label: 'Levels', icon: 'grid', alt: true, go: () => game.quit() };
  ui.result({
    title: 'You fell!',
    text: 'Hit the ramp fast and straight. Boost on the ramp carries you further.',
    actions: saved ? [{ label: 'Go on from checkpoint', icon: 'flag', go: () => {
      sim.respawnAtCheckpoint();
      sync(1);
      snapCamera();
      ui.show(null);
      mode = 'play';
      toast('Go!', '', 0.6);
    } }, { ...retry, label: 'Restart' }, levels] : [retry, levels],
  });
}

// ---- Keyboard, audio unlock, host ---------------------------------------------------------------
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyR' && mode !== 'menu' && !paused && ui.screen !== 'result') game.restart();
  // Playgama leaves Esc to the browser (it exits full screen), so there only P pauses.
  if ((e.code === 'Escape' && !PLAYGAMA) || e.code === 'KeyP') {
    if (paused) game.resume();
    else game.pause();
  }
});
for (const t of ['pointerdown', 'keydown']) addEventListener(t, audio.unlock);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.pause();
    audio.suspend(true);
  } else if (!paused && !hostPaused) audio.suspend(false);
});
platform.connect({
  pause(on) {
    hostPaused = on;
    audio.suspend(on || paused);
  },
  audio: audio.setHostAudio,
});

// ---- Per-frame ------------------------------------------------------------------------------------
// Copies the physics state onto the models, blended between the last two physics steps.
function sync(alpha) {
  const { chassis, vehicle, prev } = sim;
  player.set(lerp(prev.x, chassis.position.x, alpha), lerp(prev.y, chassis.position.y, alpha), lerp(prev.z, chassis.position.z, alpha));
  q.set(chassis.quaternion.x, chassis.quaternion.y, chassis.quaternion.z, chassis.quaternion.w);
  buggy.group.position.copy(player);
  buggy.group.quaternion.set(prev.qx, prev.qy, prev.qz, prev.qw).slerp(q, alpha);
  q.invert();
  vehicle.wheelInfos.forEach((w, i) => {
    vehicle.updateWheelTransform(i);
    const t = w.worldTransform;
    buggy.wheels[i].position.set(t.position.x - chassis.position.x, t.position.y - chassis.position.y, t.position.z - chassis.position.z).applyQuaternion(q);
    buggy.wheels[i].quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w).premultiply(q);
  });
}

function snapCamera() {
  camY = player.y;
  camera.position.set(player.x * 0.55, player.y + 4.4, player.z - 10.5);
}

function handleEvents() {
  for (const e of sim.takeEvents()) {
    if (e.type === 'coin') {
      audio.sfx.coin();
      world.popped.set(e.i, 0.22);
      particles.burst(e.x, e.y, e.z, 12, [0xffd84a, 0xffffff, 0xffa51f], 7, 0.5, 0.45, { glow: 1, grav: 5, grow: -0.6 });
      const chip = $('coins').parentElement;
      chip.classList.remove('pop');
      void chip.offsetWidth;
      chip.classList.add('pop');
    } else if (e.type === 'pad') {
      audio.sfx.pad();
      particles.burst(e.x, e.y + 0.3, e.z, 22, [0x3df5ff, 0xffffff], 9, 0.6, 0.5, { glow: 1, grow: -0.5 });
    } else if (e.type === 'crates') {
      audio.sfx.crash();
      world.crates[e.i].visible = false;
      debris.smash(e.x, e.y, e.z, sim.speed);
      particles.dust(e.x, e.y + 1, e.z, 0xd9b483, 16, 3, 2);
      shake = Math.max(shake, 0.55);
    } else if (e.type === 'checkpoint') {
      audio.sfx.checkpoint();
      toast('Checkpoint!', '', 0.9);
    } else if (e.type === 'flip') {
      audio.sfx.flip();
      bonus += FLIP_BONUS;
      slowmo = 0.35;
      toast(e.n > 1 ? `Flip x${e.n}!` : 'Flip!', `+${FLIP_BONUS} coins`, 1);
    } else if (e.type === 'bigair') {
      bonus += AIR_BONUS;
      toast('Big air!', `+${AIR_BONUS} coins`, 0.9);
    } else if (e.type === 'rescue') toast('Back on track!', '', 0.9);
  }
}

function drivingFx(dt, ctl) {
  const air = sim.grounded === 0;
  const p = player;
  if (air) fallSpeed = Math.max(fallSpeed, -sim.chassis.velocity.y);
  else if (wasAir) {
    if (fallSpeed > 4) {
      const f = Math.min(1, fallSpeed / 15);
      buggy.land(f);
      audio.sfx.land(fallSpeed);
      particles.dust(p.x, p.y - 0.8, p.z, theme.dust, Math.round(10 + f * 22), 2.6, 1.7);
      if (f > 0.55) shake = Math.max(shake, f * 0.6);
    }
    fallSpeed = 0;
  }
  wasAir = air;

  const on = ctl.boost && sim.boostLeft > 0;
  if (on && !boosting) audio.sfx.boost();
  boosting = on;
  if (on) for (const j of buggy.jets) {
    v.set(...j).applyQuaternion(buggy.group.quaternion).add(p);
    particles.emit(v.x, v.y, v.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, sim.speed * 0.72, Math.random() < 0.5 ? 0xffa030 : 0x40c8ff, 0.85, 0.24, { glow: 1, grow: -0.7 });
  }
  if (!air && sim.speed > 6) {
    const slide = Math.abs(ctl.steer) > 0 && sim.speed > 13;
    for (const i of [2, 3]) {
      if (Math.random() > (slide ? 0.85 : 0.4) * Math.min(1, dt * 60)) continue;
      v.copy(buggy.wheels[i].position).applyQuaternion(buggy.group.quaternion).add(p);
      particles.emit(v.x, v.y - 0.4, v.z - 0.3, (Math.random() - 0.5) * 1.6, 0.7 + Math.random(), sim.speed * 0.25, theme.dust, slide ? 1.3 : 0.9, 0.6, { grow: 1.5, drag: 1 });
    }
  }
}

function drawCoins(dt) {
  sim.track.coins.forEach((c, i) => {
    let s = 1;
    let y = c.y + Math.sin(time.value * 3 + c.z * 0.4) * 0.14;
    if (sim.coinsGot.has(i)) {
      // Collected: a quick pop upwards, then gone.
      const left = world.popped.get(i) ?? 0;
      s = left > 0 ? 1 + (0.22 - left) * 3 : 0;
      y += (0.22 - left) * 9;
      world.popped.set(i, left - dt);
    }
    m4.position.set(c.x, y, c.z);
    m4.rotation.set(0, time.value * 2.8 + c.z * 0.25, 0);
    m4.scale.setScalar(s);
    m4.updateMatrix();
    world.coins.setMatrixAt(i, m4.matrix);
  });
  world.coins.instanceMatrix.needsUpdate = true;
}

function moveCamera(dt, ctl) {
  const tall = camera.aspect < 0.85;
  if (mode === 'menu') {
    // Slow orbit around the buggy; the panels sit left (home) or right (garage) of it.
    orbit += dt * 0.16;
    const garage = ui.screen === 'garage';
    const r = garage ? (tall ? 9.6 : 6) : 7.6;
    const a = Math.PI + Math.sin(orbit) * 0.75 + (garage ? 2.6 : 2.45);
    const side = tall ? 0 : garage ? -1.5 : 1.9;
    v.set(player.x + Math.sin(a) * r, player.y + (tall ? 2.4 : 1.5), player.z + Math.cos(a) * r);
    camera.position.copy(v);
    // Shift the view sideways instead of turning, so the buggy sits beside the panel.
    camera.lookAt(player.x, player.y + (tall ? (garage ? -2.4 : 0.1) : 0.35), player.z);
    camera.translateX(-side);
    fov = tall ? 58 : 46;
  } else {
    const air = sim.grounded === 0;
    const speed = Math.min(sim.speed, 38);
    // After a miss the camera stays up at road level and watches the buggy drop.
    const low = lineY(sim.track, player.z) - 0.5;
    camY += (Math.max(player.y, low) - camY) * (1 - Math.exp(-dt * (air ? 5 : 9)));
    const back = (tall ? 11.2 : 8.6) + speed * 0.055;
    const k = 1 - Math.exp(-dt * 11);
    camera.position.x += (player.x * 0.62 - camera.position.x) * k;
    camera.position.y += (camY + (tall ? 5 : 3.7) + (air ? 0.7 : 0) - camera.position.y) * (1 - Math.exp(-dt * 6));
    camera.position.z += (player.z - back - camera.position.z) * (1 - Math.exp(-dt * 16));
    v.set(player.x * 0.7, camY + 1.25 - clamp(low - player.y, 0, 9) * 0.8, player.z + 9);
    if (shake > 0) {
      const t = time.value * 38;
      camera.position.x += Math.sin(t * 1.3) * shake * 0.16;
      camera.position.y += Math.sin(t * 1.7 + 2) * shake * 0.2;
      shake = Math.max(0, shake - dt * 2.6);
    }
    camera.lookAt(v);
    camera.rotateZ(ctl.steer * -0.012 * Math.min(1, speed / 20));
    fov += ((tall ? 68 : 60) + (speed / 38) * 13 + (boosting ? 7 : 0) - fov) * (1 - Math.exp(-dt * 4));
  }
  if (Math.abs(camera.fov - fov) > 0.02) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

// How much the road appears to curve at this point of the track.
function curveAt(z) {
  const p = sim.def.id * 1.7;
  const ease = clamp((z - 20) / 70, 0, 1);
  return ease * 0.00125 * (Math.sin(z / 78 + p) + 0.55 * Math.sin(z / 33 + p * 2.3));
}

const hud = { dist: $('dist'), spd: $('spd'), coins: $('coins'), arc: $('speedarc'), boost: $('boostarc'), fill: $('railfill'), car: $('railcar'), lines: $('speedlines') };
let shownSpeed = 0;
function drawHud(dt) {
  shownSpeed += (sim.speed * 3.6 - shownSpeed) * (1 - Math.exp(-dt * 12));
  const set = (n, t) => {
    if (n.textContent !== t) n.textContent = t;
  };
  set(hud.dist, String(Math.max(0, Math.round(player.z - 4))));
  set(hud.spd, String(Math.round(shownSpeed)));
  set(hud.coins, String(sim.coinsGot.size));
  hud.arc.style.strokeDasharray = `${Math.min(100, (shownSpeed / 145) * 100)} 200`;
  hud.boost.style.strokeDasharray = `${sim.boostLeft * 100} 200`;
  const pct = `${sim.progress * 100}%`;
  hud.fill.style.width = `calc((100% - 6px) * ${sim.progress})`;
  hud.car.style.left = pct;
  hud.lines.style.opacity = boosting && mode === 'play' ? 0.75 : 0;
}

// Drop a tier when the frame rate stays low. Only in Auto, and only while driving.
let slowFrames = 0;
let fpsTime = 0;
let fpsCount = 0;
function watchFps(dt) {
  if (save.settings.quality !== 'auto' || mode !== 'play' || document.hidden) return;
  fpsTime += dt;
  fpsCount++;
  if (fpsTime < 1.5) return;
  slowFrames = fpsCount / fpsTime < 45 ? slowFrames + 1 : 0;
  fpsTime = fpsCount = 0;
  if (slowFrames >= 2 && tier > 0) {
    // Some browsers cap the frame rate (battery saver). Fewer details would not help there, so keep them.
    if (bench(3) < 20) {
      slowFrames = -12;
      return;
    }
    slowFrames = 0;
    setTier(tier - 1);
    autoTier = tier;
    builtFor.tier = tier; // thin out the scenery on the next track, not in the middle of this one
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000);
  last = now;
  const dt = Math.min(raw, 0.1);
  if (hostPaused) return;
  let ctl = IDLE;
  if (!paused) {
    time.value += dt;
    if (mode === 'menu') sim.step(dt, IDLE);
    else if (mode === 'count') {
      const before = Math.ceil(countdown / 0.6);
      countdown -= dt;
      const left = Math.ceil(countdown / 0.6);
      sim.step(dt, IDLE);
      if (countdown <= 0) {
        mode = 'play';
        const tip = kind.type === 'career' && !(save.stars[sim.def.id] > 0) && TIPS[sim.def.id - 1];
        toast('Go!', tip || '', tip ? 4.5 : 0.7);
        audio.sfx.count(true);
      } else if (left < before && left <= 3) {
        toast(String(left), '', 1);
        audio.sfx.count(false);
      }
    } else if (mode === 'play') {
      ctl = input.read();
      slowmo = Math.max(0, slowmo - dt);
      sim.step(dt * (slowmo > 0 ? 0.45 : 1), ctl);
      clock += dt;
      handleEvents();
      if (sim.finished) finish();
      else if (sim.fell) {
        mode = 'over';
        overTimer = 0.7;
        audio.sfx.lose();
        const p = sim.chassis.position;
        particles.burst(p.x, p.y + 3, p.z, 46, [0xffffff, theme.water[1], theme.water[0]], 10, 0.8, 0.9, { grav: 14, grow: 0.4 });
      }
    } else {
      if (!sim.fell) sim.step(dt, BRAKE);
      sim.takeEvents();
      boosting = false;
      if (overTimer > 0) {
        overTimer -= dt;
        if (overTimer <= 0) {
          (sim.finished ? showFinish : showFall)();
          platform.runEnd(kind.type, sim.def.id);
        }
      }
    }
    if (toastLeft > 0 && (toastLeft -= dt) <= 0) toast('');

    sync(sim.alpha);
    const vz = sim.chassis.velocity.z;
    const accel = dt > 0 ? (vz - lastV) / dt : 0;
    lastV = vz;
    const curve = mode === 'menu' ? 0 : curveAt(player.z);
    bend.value.x += (curve - bend.value.x) * (1 - Math.exp(-dt * 4));
    bend.value.y = mode === 'menu' ? -0.00015 : -0.00042;
    sky.turn(-bend.value.x * 2 * Math.max(0, vz) * dt);
    buggy.update(dt, { accel: clamp(accel, -30, 30), steer: ctl.steer + bend.value.x * 500, speed: sim.speed, brake: ctl.brake });
    if (mode === 'play') drivingFx(dt, ctl);
    drawCoins(dt);
    world.road.update(time.value);
    particles.update(dt);
    debris.update(dt);
    moveCamera(dt, ctl);
    world.scenery.update(time.value, camera.position);
    world.weather.update(camera.position, particles.scale.value);
    if (world.sea) world.sea.position.set(0, world.land.base(camera.position.z + 40) - 5.6, Math.round(camera.position.z / 25) * 25 + 350);
    drawHud(dt);
    watchFps(raw);
    // The shadow camera moves in steps, which keeps shadow edges from crawling.
    v.set(Math.round(player.x / 2) * 2, Math.round(player.y / 2) * 2, Math.round(player.z / 2) * 2 + 10);
    sun.target.position.copy(v);
    sun.position.set(...theme.sunDir);
    if (mode === 'menu') sun.position.z *= -1; // the menu looks at the front of the buggy, so light that side
    sun.position.multiplyScalar(90).add(v);
  }
  audio.engineSound(sim.speed, ctl.gas > 0, mode === 'play' && !paused, sim.airTime > 0.1);
  sky.mesh.position.copy(camera.position);
  particles.scale.value = renderer.domElement.height * 0.75;
  if (TIERS[tier].post) {
    grade.uniforms.zoom.value += ((boosting ? 1 : 0) - grade.uniforms.zoom.value) * 0.15;
    composer.render(dt);
  } else renderer.render(scene, camera);
  platform.firstFrame();
  document.body.classList.remove('booting');
  platform.gameReady();
}

// Average milliseconds to draw the current view, waiting for the GPU each time.
function bench(n = 20) {
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const draw = () => {
    if (TIERS[tier].post) composer.render(0);
    else renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  for (let i = 0; i < 3; i++) draw(); // shaders, textures and shadow maps settle first
  const t = performance.now();
  for (let i = 0; i < n; i++) draw();
  return (performance.now() - t) / n;
}
// Auto quality: time the first real view and keep the best tier that leaves room for 60 fps.
function pickTier() {
  if (!touch) {
    setTier(2);
    autoTier = 2;
    if (bench(5) < 12) return;
  }
  setTier(1);
  autoTier = 1;
  if (bench(5) < 20) return;
  setTier(0);
  autoTier = 0;
}

// ---- Boot -----------------------------------------------------------------------------------------
setTier(startTier(save.settings.quality));
const wanted = Number(new URLSearchParams(location.search).get('track'));
if (wanted >= 1 && wanted <= LEVELS.length) game.play(wanted);
else toMenu(() => ui.home());
moveCamera(0.016, IDLE);
if (save.settings.quality === 'auto') pickTier();
requestAnimationFrame(frame);

// Test hook, same name as in earlier builds.
window.__sky = {
  get sim() { return sim; },
  get info() { return { mode, tier, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; },
  load: (i) => game.play(i + 1),
  setTier,
  bench,
};
