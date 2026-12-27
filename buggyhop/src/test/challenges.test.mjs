// Checks that the challenges can be done with the starter buggy: flips by letting go of the pedal on
// take-off and pressing it (or the brake) again in the air.
import { LEVELS } from '../src/levels.js';
import { Sim, DT } from '../src/sim.js';

let bad = 0;
for (const [id, need] of [[3, 1], [6, 2]]) {
  let best = 0;
  for (const pedal of ['gas', 'brake']) for (const delay of [0.02, 0.06, 0.12]) for (const hold of [0.5, 0.7, 0.9, 1.1, 1.4]) {
    const s = new Sim(LEVELS[id - 1]);
    let falls = 0;
    for (let t = 0; t < 60 && !s.finished && falls < 3; t += DT) {
      const air = s.airTime;
      const wall = s.track.walls.find((w) => w.z > s.z - 2 && w.z - s.z < 36);
      const e = (wall ? -Math.sign(wall.x) * 4.2 : 0) - s.chassis.position.x - s.chassis.velocity.x * 0.55;
      const press = air > delay && air < delay + hold;
      const on = air <= 0;
      s.step(DT + 1e-9, {
        steer: Math.abs(e) < 0.35 ? 0 : -Math.sign(e),
        gas: on || (press && pedal === 'gas') ? 1 : 0,
        brake: press && pedal === 'brake' ? 1 : 0,
        boost: s.track.jumps.some((j) => s.z > j.z0 - 6 && s.z < j.z1),
        tilt: press ? (pedal === 'gas' ? -1 : 1) : 0,
      });
      s.takeEvents();
      if (s.fell) {
        falls++;
        s.respawnAtCheckpoint();
      }
    }
    if (s.finished) best = Math.max(best, s.flips);
  }
  console.log(`level ${id}: best ${best} flip(s), needs ${need}`);
  if (best < need) bad++;
}
process.exitCode = bad ? 1 : 0;
