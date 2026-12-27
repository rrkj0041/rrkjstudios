// Level definitions. 50 career levels in 5 worlds, generated from a fixed recipe so that every
// level is a little harder than the one before it. test/levels.test.mjs drives all of them.
//
// Segment types (consumed by buildTrack in sim.js):
//   flat {len, w?, open?}      road; w = width, open = no side walls (you can fall off)
//   ramp {len, rise}           slope up or down
//   gap  {len, drop?}          hole in the road; drop = how much lower the far side is
// Markers (take no length, placed relative to the current position):
//   coins {n, spacing, height, x?, wave?, dz?}   pad {x, dz}   wall {x, dz, w}   crates {x, dz, n}   ice {len, dz}

export const WORLDS = [
  { id: 'green', name: 'Green Valley' },
  { id: 'desert', name: 'Desert Rally' },
  { id: 'snow', name: 'Snow Mountain' },
  { id: 'tropical', name: 'Tropical Island' },
  { id: 'sky', name: 'Magic Sky' },
];

export function rng(seed) {
  let r = seed | 0;
  return () => {
    r = (r + 1831565813) | 0;
    let t = Math.imul(r ^ (r >>> 15), 1 | r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

// One jump: run-up, ramp, gap, landing slope. d is difficulty 0..1.
function jump(out, d, boostHint) {
  const rise = lerp(2.4, 4.2, d);
  const gap = Math.round(lerp(8, 21, d) * 10) / 10;
  const step = Math.min(1, rise * 0.25);
  if (boostHint) out.push({ t: 'pad', x: 0, dz: -10 });
  out.push({ t: 'ramp', len: 15, rise });
  out.push({ t: 'coins', n: 3, spacing: gap / 3, height: 2.4 + d, dz: gap / 6 });
  out.push({ t: 'gap', len: gap });
  out.push({ t: 'ramp', len: 30, rise: step - rise });
  out.push({ t: 'flat', len: 6 });
  out.push({ t: 'ramp', len: 10, rise: -step });
}

// The interesting bits between jumps. Each world leans on its own set.
const FEATURES = {
  coins(out, d, r) {
    const x = (r() < 0.5 ? -1 : 1) * (2 + r() * 2);
    out.push({ t: 'coins', n: 5, spacing: 5, height: 1, x, dz: 6 }, { t: 'flat', len: 34 });
  },
  wave(out) {
    out.push({ t: 'coins', n: 8, spacing: 6, height: 1, wave: 3, dz: 5 }, { t: 'flat', len: 54 });
  },
  crates(out, d, r) {
    const x = (r() - 0.5) * 6;
    out.push({ t: 'crates', x, dz: 24, n: 6 }, { t: 'coins', n: 4, spacing: 4, height: 1, x, dz: 30 }, { t: 'flat', len: 50 });
  },
  walls(out, d, r) {
    const s = r() < 0.5 ? -1 : 1;
    const w = lerp(4.5, 6.5, d);
    out.push({ t: 'wall', x: s * (7 - w / 2), dz: 30, w }, { t: 'coins', n: 3, spacing: 4, height: 1, x: -s * 3.4, dz: 26 });
    out.push({ t: 'wall', x: -s * (7 - w / 2), dz: 68, w }, { t: 'coins', n: 3, spacing: 4, height: 1, x: s * 3.4, dz: 64 });
    out.push({ t: 'flat', len: 92 });
  },
  dunes(out, d) {
    const h = lerp(0.7, 1.3, d);
    for (let i = 0; i < 3; i++) {
      if (i === 1) out.push({ t: 'coins', n: 3, spacing: 5, height: 2, dz: 6 });
      out.push({ t: 'ramp', len: 11, rise: h }, { t: 'ramp', len: 11, rise: -h });
    }
    out.push({ t: 'flat', len: 18 });
  },
  drop(out, d) {
    const len = lerp(6, 11, d);
    out.push({ t: 'flat', len: 16 }, { t: 'coins', n: 3, spacing: len / 3, height: 1.8, dz: 1 });
    out.push({ t: 'gap', len, drop: 2.2 }, { t: 'flat', len: 34 });
  },
  ice(out, d, r) {
    const x = (r() < 0.5 ? -1 : 1) * 3;
    out.push({ t: 'ice', len: 40, dz: 4 }, { t: 'coins', n: 6, spacing: 5, height: 1, x, dz: 10 }, { t: 'flat', len: 50 });
  },
  bridge(out, d) {
    out.push({ t: 'flat', len: 14 }, { t: 'coins', n: 5, spacing: 6, height: 1, dz: 6 });
    out.push({ t: 'flat', len: 38, w: lerp(9, 7, d), open: true }, { t: 'flat', len: 14 });
  },
  hops(out, d) {
    const len = lerp(5, 7.5, d);
    out.push({ t: 'pad', x: 0, dz: 3 }, { t: 'flat', len: 18 });
    for (let i = 0; i < 3; i++) {
      out.push({ t: 'coins', n: 2, spacing: len / 2, height: 1.4, dz: len / 4 }, { t: 'gap', len, drop: 0.9 }, { t: 'flat', len: 26, w: 12, open: true });
    }
    out.push({ t: 'flat', len: 16 });
  },
};

const RECIPES = {
  green: ['coins', 'wave', 'crates', 'walls'],
  desert: ['dunes', 'drop', 'crates', 'wave'],
  snow: ['ice', 'walls', 'dunes', 'coins'],
  tropical: ['bridge', 'wave', 'drop', 'walls'],
  sky: ['hops', 'bridge', 'wave', 'ice'],
};

const takesLength = new Set(['flat', 'ramp', 'gap']);
const trackLength = (segments, start = 30) => segments.reduce((n, s) => n + (takesLength.has(s.t) ? s.len : 0), start);

function makeLevel(id) {
  const wi = Math.floor((id - 1) / 10);
  const n = (id - 1) % 10; // place inside the world
  const world = WORLDS[wi];
  const r = rng(id * 7919 + 17);
  const d = (id - 1) / 49; // difficulty climbs all the way from level 1 to level 50
  const jumps = Math.min(6, 1 + Math.floor(wi * 0.6 + (n + 1) / 3));
  // A world shows its first feature straight away, then adds one more every two levels.
  const feats = RECIPES[world.id];
  const known = feats.slice(0, Math.min(feats.length, (wi || id === 1 ? 1 : 2) + Math.floor(n / 2)));
  const segments = [{ t: 'coins', n: 5, spacing: 5, height: 1, dz: -4 }, { t: 'flat', len: 26 }];
  for (let i = 0; i < jumps; i++) {
    FEATURES[known[(i + n) % known.length]](segments, d, r);
    const jd = Math.max(0, d - 0.1 * (1 - i / Math.max(1, jumps - 1)));
    jump(segments, jd, id > 3 && (i % 2 === 0 || d > 0.4));
    segments.push({ t: 'flat', len: 18 });
  }
  if (wi >= 1) FEATURES[known[(jumps + n) % known.length]](segments, d, r);
  segments.push({ t: 'coins', n: 3 + (id % 3), spacing: 4, height: 1, dz: 4 }, { t: 'flat', len: 28 });
  const par = Math.round(trackLength(segments) / lerp(18.5, 25, d) + 4);
  return { id, name: `${world.name} ${n + 1}`, biome: world.id, start: 30, par, segments };
}

export const LEVELS = Array.from({ length: 50 }, (_, i) => makeLevel(i + 1));

function makeRoam() {
  const segments = [{ t: 'coins', n: 6, spacing: 4, height: 1 }, { t: 'flat', len: 30 }];
  const r = rng(4242);
  ['wave', 'crates', 'dunes', 'coins', 'drop', 'walls', 'bridge', 'wave'].forEach((f, i) => {
    FEATURES[f](segments, 0.3, r);
    jump(segments, 0.15 + (i % 3) * 0.12, i % 2 === 0);
    segments.push({ t: 'flat', len: 20 });
  });
  return { id: 0, name: 'Free Roam', biome: 'green', start: 30, par: 0, segments };
}
export const FREE_ROAM = makeRoam();

export const totalCoins = (def) => def.segments.reduce((n, s) => n + (s.t === 'coins' ? s.n : 0), 0);
export const coinsFor3 = (def) => Math.ceil(totalCoins(def) * 0.85);

export function starsFor(def, coins, time) {
  if (coins >= coinsFor3(def) && time <= def.par) return 3;
  return coins >= Math.ceil(totalCoins(def) / 2) ? 2 : 1;
}
