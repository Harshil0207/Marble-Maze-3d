import { generate } from '../src/maze/generate.ts';
import { dist } from '../src/maze/math.ts';
import fs from 'node:fs';
const old = JSON.parse(fs.readFileSync('tools/baseline.json'));
export function analyze(m) {
  const { level, seed, graph: g, nodes: n, way, holes, key, goal, switches, portals, start } = m;
  let point = (i) => n[i],
    degree = (i) => g.neighbors(i).length;
  function path(order) {
    let walk = [start];
    for (let i of [...order, goal]) {
      let r = g.route(walk.at(-1), i, [...holes, ...portals, ...(i === goal ? [] : [goal])]);
      if (!r.length) throw Error('path');
      walk.push(...r.slice(1));
    }
    return walk;
  }
  function length(w) {
    let a = g.line(w);
    return a.slice(1).reduce((s, p, i) => s + dist(p, a[i]), 0);
  }
  const deps = [key, ...switches].filter((x) => x >= 0);
  const walk = [path(deps), path([...deps].reverse())].sort((a, b) => length(a) - length(b))[0];
  const unique = [...new Set(walk)];
  let turns = 0;
  for (let i = 1; i < walk.length - 1; i++) {
    const [a, b, c] = walk.slice(i - 1, i + 2).map(point);
    if ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z) < 0.66 * dist(a, b) * dist(b, c)) turns++;
  }
  const decisions = unique.filter((i) => degree(i) > 2).length;
  const leaves = n
    .map((_, i) => i)
    .filter((i) => degree(i) === 1 && !holes.includes(i) && !unique.includes(i));
  const depths = leaves.map((i) => {
    let prev = -1,
      j = i,
      k = 0;
    while (!unique.includes(j) && degree(j) <= 2) {
      let next = g.neighbors(j).find((x) => x !== prev);
      if (next === undefined) break;
      prev = j;
      j = next;
      k++;
    }
    return k;
  });
  const exposure = holes.filter((h) => unique.some((i) => dist(n[i], n[h]) < 0.081)).length;
  const metres = length(walk),
    moving = Number(m.rotor >= 0) + Number(m.bridge >= 0);
  const precision = Math.min(
    1,
    0.025 / (m.kind === 2 ? 0.54 / 11 - 0.009 : 0.288 / (level <= 25 ? 5 : 6) - 0.009),
  );
  const cap = (x) => Math.min(1, x);
  const score = Math.round(
    15 * cap(metres / 3) +
      10 * cap(turns / 28) +
      10 * cap(decisions / 10) +
      8 * cap(depths.filter((x) => x >= 2).length / 6) +
      12 * precision +
      15 * cap(exposure / 8) +
      10 * cap(moving / 2) +
      5 * deps.length +
      5 * Number(!!m.extra),
  );
  return {
    level,
    seed,
    method: m.method,
    oldSteps: old[level - 1][1],
    steps: way.length - 1,
    requiredSteps: walk.length - 1,
    turns,
    decisions,
    branches: depths.filter((x) => x >= 2).length,
    deepest: Math.max(0, ...depths),
    holes: holes.length,
    exposure,
    metres: +metres.toFixed(3),
    moving,
    objectives: deps.length,
    balls: m.extra ? 2 : 1,
    score,
    par: m.target,
  };
}
if (process.argv[1].endsWith('rank.mjs')) {
  let rows = [];
  for (let i = +process.argv[2]; i <= +process.argv[3]; i++) {
    let best = null,
      quality = -1;
    for (let k = 0; k < 1500; k++) {
      let m;
      try {
        m = generate(i, i * 100003 + 3571 * k + 317, false, true);
      } catch (e) {
        if (!e.message.includes('No valid')) throw e;
        continue;
      }
      const a = analyze(m);
      if (
        a.turns < 8 ||
        a.decisions < 3 ||
        a.holes < 4 ||
        a.branches < (i < 51 ? 2 : 1) ||
        a.steps < 15 ||
        a.exposure < 1
      )
        continue;
      let q = a.score + a.steps * 0.24 + a.exposure + Math.min(10, a.deepest) * 0.3;
      if (q > quality) {
        quality = q;
        best = a;
      }
      if (k >= 19 + Math.floor(i / 20) && best) break;
    }
    if (!best) {
      console.log('retry', i);
      continue;
    }
    rows.push(best);
    fs.writeFileSync('qa/rank' + process.argv[2] + '.json', JSON.stringify(rows));
  }
  console.log(rows.length, rows.at(-1)?.level);
}
