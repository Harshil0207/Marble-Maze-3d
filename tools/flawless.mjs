// Deterministic headless playability probe. Changes tilt only, never poses,
// velocity, collisions or hazards. Both balls always share a single input.
import R from '@dimforge/rapier3d-compat';
import { Physics } from '../src/physics/World.ts';
import { generate } from '../src/maze/generate.ts';
import { samples, dist } from '../src/maze/math.ts';
await R.init();
const [first = '1', last = first, hz = '120', stars = 'stars'] = process.argv.slice(2);
const fail = [],
  trials = [];
for (let n = Number(first); n <= Number(last); n++) {
  if (![312, 319, 320, 330, 338, 344, 449, 457, 469, 473, 481, 493, 500].includes(n)) continue;
  for (let trial = 0; trial < 65; trial++) {
    const m = generate(n),
      p = new Physics(m, Number(hz));
    let path = [],
      j = 0,
      i = 0,
      idle = 0,
      ball = p.balls[trial % 2 && m.extra ? 1 : 0],
      plan = true,
      reason = '';
    for (; i < Number(hz) * 300 && !p.won; i++) {
      if (ball.docked) {
        ball = p.balls[0].docked ? p.balls[1] : p.balls[0];
        plan = true;
      }
      if (ball.down > 0) {
        p.step({ x: 0, z: 0 });
        continue;
      }
      if (plan || p.events.some((e) => ['spawn', 'portal'].includes(e.type))) {
        const at = m.safe.closest(m.graph, ball.current, m.radius, m.holes);
        if (at === undefined) {
          p.step({ x: 0, z: 0 });
          continue;
        }
        const orders =
          ball === p.balls[0]
            ? [
                ...(stars === 'stars' ? m.stars.filter((id) => !p.stars.has(id)) : []),
                ...p.needed,
                ball.goal,
              ]
            : [ball.goal];
        if (ball === p.balls[0]) {
          const end = orders.pop();
          let seed = trial + 47;
          for (let k = orders.length - 1; k > 0; k--) {
            seed = (seed * 16807) % 2147483647;
            let j = seed % (k + 1);
            [orders[j], orders[k]] = [orders[k], orders[j]];
          }
          orders.push(end);
        }
        const line = [at];
        for (const dest of orders) {
          const route = m.graph.route(line.at(-1), dest, [
            ...m.holes,
            ...m.portals,
            ...(dest === ball.goal ? [] : [ball.goal]),
          ]);
          if (!route.length) {
            reason = 'unreachable';
            break;
          }
          line.push(...route.slice(1));
        }
        if (reason) break;
        path = samples(m.graph.line(line), 0.008);
        j = 0;
        plan = false;
      }
      p.events.length = 0;
      if (dist(ball.current, path[j]) < 0.012 && j < path.length - 1) {
        j++;
        idle = 0;
      } else idle++;
      const t = path[j],
        dx = t.x - ball.current.x,
        dz = t.z - ball.current.z;
      const g = p.gravity.local,
        scale = m.w === 8 ? 0.6 : 1,
        v = ball.body.linvel();
      const gain = [11, 9, 12, 10, 8][trial % 5];
      const control = (target, vel, accel) =>
        ((target - vel) * 16 + vel * (m.w === 4 ? 0.35 : 2.85) - accel * 0.55 * scale) / (1.25 * scale);
      const input = { x: control(dx * gain, v.x, g.x), z: control(dz * gain, v.z, g.z) };
      p.step(input);
      if (p.falls) break;
      if (idle > Number(hz) * 8) {
        reason = 'stuck';
        break;
      }
    }
    const win = p.won && p.stars.size === 3 && !p.falls && i / Number(hz) < m.target;
    p.dispose();
    if (win) {
      console.log(n, trial, i / Number(hz));
      break;
    }
    if (trial === 64) console.log(n, 'review');
  }
}
