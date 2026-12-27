// Saved progress, garage, daily reward, tasks and challenges. Same storage key and shape as the
// earlier builds, so existing players keep their stars, coins and cars.
import { totalCoins } from './levels.js';

export const SAVE_KEY = 'skyhop-v1';
export const UPGRADES = ['speed', 'grip', 'suspension', 'boost'];
export const MAX_UPGRADE = 5;

const mult = (speed, grip, suspension, boost) => ({ speed, grip, suspension, boost });
export const CARS = [
  { id: 'pebble', name: 'Pebble', price: 0, cab: 0x2ec4b6, mult: mult(1, 1, 1, 1) },
  { id: 'hopper', name: 'Hopper', price: 300, cab: 0x7fe3b0, mult: mult(1, 1.05, 1.15, 1) },
  { id: 'biscuit', name: 'Biscuit', price: 600, cab: 0xffe27a, mult: mult(1.05, 1.1, 1, 1.05) },
  { id: 'zap', name: 'Zap', price: 1000, cab: 0xb9a7ff, mult: mult(1.12, 1, 1, 1.15) },
  { id: 'tumbler', name: 'Tumbler', price: 1500, cab: 0xff9ec7, mult: mult(1, 1.15, 1.2, 1) },
  { id: 'mossy', name: 'Mossy', price: 2200, cab: 0x5fbf6a, mult: mult(1.08, 1.15, 1.1, 1.1) },
  { id: 'rocketail', name: 'Rocketail', price: 3200, cab: 0xff5a4f, mult: mult(1.18, 1.05, 1.05, 1.3) },
  { id: 'goldcomet', name: 'Gold Comet', price: 5000, cab: 0xffd23f, mult: mult(1.2, 1.2, 1.2, 1.3) },
];
export const PAINTS = [0xff7a3d, 0xe63946, 0xffd23f, 0x4cc9f0, 0x7b2cbf, 0x2ec4b6, 0xff9ec7, 0xf1faee];
export const carById = (id) => CARS.find((c) => c.id === id) ?? CARS[0];

const fresh = () => ({
  stars: {}, bestCoins: {}, coins: 0, owned: ['pebble'], selected: 'pebble', levels: {}, paint: {},
  daily: { last: '', streak: 0 }, tasks: { date: '', items: [] }, done: [], roam: { date: '', earned: 0 },
  settings: { music: true, quality: 'auto' },
});

export const hooks = { onSave: null };
let save = fresh();

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    save = { ...fresh(), ...s, settings: { ...fresh().settings, ...s?.settings } };
  } catch {
    save = fresh();
  }
  return save;
}
export function persist() {
  const t = JSON.stringify(save);
  try {
    localStorage.setItem(SAVE_KEY, t);
  } catch { /* private mode or full storage: play on without saving */ }
  hooks.onSave?.(t);
}

// ---- Career ----
export const unlocked = (id) => id === 1 || (save.stars[id - 1] ?? 0) > 0 || (save.stars[id] ?? 0) > 0;
export const starCount = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
export function recordFinish(id, stars, coins, bonus) {
  const earned = Math.max(0, coins - (save.bestCoins[id] ?? 0)) * 10 + 20 + bonus;
  save.stars[id] = Math.max(save.stars[id] ?? 0, stars);
  save.bestCoins[id] = Math.max(save.bestCoins[id] ?? 0, coins);
  save.coins += earned;
  persist();
  return earned;
}

// ---- Garage ----
export const upgradesOf = (id) => ({ speed: 0, grip: 0, suspension: 0, boost: 0, ...save.levels[id] });
export const upgradeCost = (level) => 50 * (level + 1);
export function statsFor(car, up = upgradesOf(car.id)) {
  return {
    engine: 700 * car.mult.speed * (1 + 0.08 * up.speed),
    boostForce: 2400 * car.mult.boost * (1 + 0.08 * up.boost),
    grip: 2.2 * car.mult.grip * (1 + 0.04 * up.grip),
    suspension: 0.35,
    stiffness: 45 * car.mult.suspension * (1 + 0.06 * up.suspension),
  };
}
export function buyCar(car) {
  if (save.owned.includes(car.id) || save.coins < car.price) return false;
  save.coins -= car.price;
  save.owned.push(car.id);
  persist();
  return true;
}
export function buyUpgrade(carId, key) {
  const up = upgradesOf(carId);
  const cost = upgradeCost(up[key]);
  if (!save.owned.includes(carId) || up[key] >= MAX_UPGRADE || save.coins < cost) return false;
  up[key]++;
  save.levels[carId] = up;
  save.coins -= cost;
  persist();
  return true;
}

// ---- Daily reward ----
export const DAILY = [50, 75, 100, 150, 200, 300, 500];
const pad = (n) => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayBefore = (s) => today(new Date(new Date(`${s}T12:00:00`).getTime() - 864e5));
const streak = (day) => (save.daily.last === dayBefore(day) ? save.daily.streak : 0);
export const dailyIndex = (day = today()) => (save.daily.last === day ? -1 : streak(day) % DAILY.length);
export const daysClaimed = () => (save.daily.last === today() ? ((save.daily.streak - 1) % DAILY.length) + 1 : dailyIndex());
export function claimDaily(day = today()) {
  const i = dailyIndex(day);
  if (i < 0) return 0;
  save.daily = { last: day, streak: streak(day) + 1 };
  save.coins += DAILY[i];
  persist();
  return DAILY[i];
}

// ---- Tasks ----
const TASKS = [
  { id: 'fin3', text: 'Finish 3 tracks', metric: 'finishes', target: 3, reward: 60 },
  { id: 'fin5', text: 'Finish 5 tracks', metric: 'finishes', target: 5, reward: 100 },
  { id: 'coin25', text: 'Collect 25 coins', metric: 'coins', target: 25, reward: 60 },
  { id: 'coin50', text: 'Collect 50 coins', metric: 'coins', target: 50, reward: 110 },
  { id: 'flip2', text: 'Do 2 flips', metric: 'flips', target: 2, reward: 80 },
  { id: 'star4', text: 'Earn 4 stars', metric: 'stars', target: 4, reward: 90 },
];
export const taskById = (id) => TASKS.find((t) => t.id === id);
export function tasksToday(day = today()) {
  if (save.tasks.date !== day) {
    let seed = [...day].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
    const pool = [...TASKS];
    const items = [];
    for (let i = 0; i < 3; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      items.push({ id: pool.splice(seed % pool.length, 1)[0].id, progress: 0, claimed: false });
    }
    save.tasks = { date: day, items };
  }
  return save.tasks.items;
}
export function trackTasks(run) {
  const gain = { finishes: 1, coins: run.coins, flips: run.flips, stars: run.stars };
  for (const t of tasksToday()) {
    const def = taskById(t.id);
    t.progress = Math.min(def.target, t.progress + gain[def.metric]);
  }
  persist();
}
export function claimTask(id) {
  const t = save.tasks.items.find((x) => x.id === id);
  const def = taskById(id);
  if (!t || t.claimed || t.progress < def.target) return 0;
  t.claimed = true;
  save.coins += def.reward;
  persist();
  return def.reward;
}

// ---- Challenges and free roam ----
export const CHALLENGES = [
  { id: 'flip1', name: 'Flip Master', track: 3, text: 'Finish with 1 flip', reward: 150, ok: (r) => r.flips >= 1 },
  { id: 'speed', name: 'Speed Run', track: 4, text: 'Finish under par time', reward: 200, ok: (r, d) => r.time <= d.par },
  { id: 'coins', name: 'Coin Hunter', track: 5, text: 'Finish with every coin', reward: 200, ok: (r, d) => r.coins >= totalCoins(d) },
  { id: 'flip2', name: 'Double Flip', track: 6, text: 'Finish with 2 flips', reward: 250, ok: (r) => r.flips >= 2 },
];
export const challengesOpen = () => Object.values(save.stars).filter((s) => s > 0).length >= 5;
export function completeChallenge(ch) {
  if (save.done.includes(ch.id)) return 0;
  save.done.push(ch.id);
  save.coins += ch.reward;
  persist();
  return ch.reward;
}
export const ROAM_CAP = 100;
export function recordRoam(coins, day = today()) {
  if (save.roam.date !== day) save.roam = { date: day, earned: 0 };
  const n = Math.max(0, Math.min(coins * 5, ROAM_CAP - save.roam.earned));
  save.roam.earned += n;
  save.coins += n;
  persist();
  return n;
}
