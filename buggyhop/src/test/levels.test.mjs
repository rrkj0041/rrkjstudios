// Drives every level with the starter buggy (no upgrades) and two simple bots.
// "plain" only holds the accelerator and steers around walls, like a first-time player.
// "boost" also collects coins and uses boost on the ramps.
import { LEVELS, FREE_ROAM, starsFor, totalCoins } from '../src/levels.js';
import { Sim, DT } from '../src/sim.js';

function aim(s, coins) {
  const wall = s.track.walls.find((w) => w.z > s.z - 2 && w.z - s.z < 36);
  if (wall) return -Math.sign(wall.x) * 4.2;
  const c = coins && s.track.coins.find((c, i) => !s.coinsGot.has(i) && c.z > s.z + 1.5);
  return c && c.z - s.z < 26 ? c.x : 0;
}
function steer(s, x) {
  // Screen right is -x, so steering right (+1) moves the buggy towards -x.
  const e = x - s.chassis.position.x - s.chassis.velocity.x * 0.55;
  return Math.abs(e) < 0.35 ? 0 : -Math.sign(e);
}
const BOTS = {
  plain: (s) => ({ steer: steer(s, aim(s, false)), gas: 1, brake: 0, boost: false, tilt: -1 }),
  boost: (s) => ({ steer: steer(s, aim(s, true)), gas: 1, brake: 0, boost: s.track.jumps.some((j) => s.z > j.z0 - 6 && s.z < j.z1), tilt: -1 }),
};

function run(def, bot) {
  const s = new Sim(def);
  let t = 0;
  let falls = 0;
  let rescues = 0;
  const where = [];
  while (!s.finished && t < 120 && falls < 4) {
    s.step(DT + 1e-9, bot(s));
    t += DT;
    for (const e of s.takeEvents()) if (e.type === 'rescue') { rescues++; where.push(`r${Math.round(s.z)}`); }
    if (s.fell) {
      falls++;
      where.push(`f${Math.round(s.z)}`);
      s.respawnAtCheckpoint();
    }
  }
  return { ok: s.finished, t, falls, rescues, coins: s.coinsGot.size, stars: starsFor(def, s.coinsGot.size, t), len: Math.round(s.track.finishZ), where };
}

// Optional range, to run parts side by side: node test/levels.test.mjs 1 25
const [from = 1, to = 99] = process.argv.slice(2).map(Number);
const levels = LEVELS.filter((l) => l.id >= from && l.id <= to);

let bad = 0;
for (const def of to > 50 ? [...levels, FREE_ROAM] : levels) {
  const a = run(def, BOTS.plain);
  const b = run(def, BOTS.boost);
  if (!a.ok && !b.ok) bad++;
  const f = (r) => `${r.ok ? 'ok  ' : 'FAIL'}${r.t.toFixed(0).padStart(4)}s falls ${r.falls} rescues ${r.rescues} coins ${String(r.coins).padStart(2)} stars ${r.stars} ${r.where.join(',')}`;
  console.log(`${String(def.id).padStart(2)} ${def.name.padEnd(18)} ${String(b.len).padStart(4)}m par ${String(def.par).padStart(2)} coins ${String(totalCoins(def)).padStart(2)} | plain ${f(a).padEnd(52)} | boost ${f(b)}`);
}
// Creeping up to every drop and ramp must never leave the buggy hung up on an edge with no way on.
let hung = 0;
for (const def of levels) {
  const t = new Sim(def).track;
  t.pieces.forEach((p, i) => {
    if (!t.pieces[i + 1] || t.pieces[i + 1].z0 - p.z1 < 1) return;
    const s = new Sim(def);
    s.place(p.z1 - 2.5);
    for (let k = 0; k < 600 && !s.fell && !s.finished && s.z < t.pieces[i + 1].z0 + 3; k++) {
      s.step(DT + 1e-9, { steer: 0, gas: 1, brake: 0, boost: false, tilt: 0 });
      if (s.takeEvents().some((e) => e.type === 'rescue')) return;
    }
    if (!s.fell && !s.finished && s.z < t.pieces[i + 1].z0 + 3) {
      hung++;
      console.log(`${def.id}: hung up at z=${s.z.toFixed(1)}`);
    }
  });
}
bad += hung;
console.log(bad ? `${bad} problem(s) found` : 'all levels can be finished');
process.exitCode = bad ? 1 : 0;
