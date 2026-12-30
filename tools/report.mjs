import fs from 'node:fs';
import { generate } from '../src/maze/generate.ts';
import { analyze } from './rank.mjs';
import assert from 'node:assert/strict';
fs.mkdirSync('docs/v3', { recursive: true });
const read = (p) => JSON.parse(fs.readFileSync(p));
const manifest = read('../MarbleMazeUnity/Assets/MarbleMaze/Data/Campaign.json').levels;
const runs = ['60no', '120no', '60stars', '120stars'].map((f) => read('qa/trials' + f + '.json'));
const base = read('tools/baseline.json');
const retries = [60, 120].map((hz) =>
  fs
    .readFileSync('qa/perfect' + hz + '.log', 'utf16le')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(' ').map(Number)),
);
const rows = manifest.map(({ hash, margin, seed }, i) => {
  const m = generate(i + 1),
    a = analyze(m);
  assert.equal(m.seed, seed);
  const all = runs.map((t) => t[i]);
  assert(all.every((r) => r[0] === i + 1 && r[1]));
  const extra = all.slice(2);
  const graph = m.graph;
  const total = [...new Set(graph.links.flat())].reduce(
    (s, e) =>
      s + e.path.slice(1).reduce((u, p, j) => u + Math.hypot(p.x - e.path[j].x, p.z - e.path[j].z), 0),
    0,
  );
  return {
    ...a,
    oldHoles: base[i][2],
    oldChoices: base[i][3],
    shape: m.kind,
    totalMetres: +total.toFixed(3),
    sampleMarginMm: +(margin * 1000).toFixed(3),
    keys: Number(m.key >= 0),
    switches: m.switches.length,
    hash,
    graph: 'pass',
    geometry: 'pass',
    direct60: all[0][3],
    direct120: all[1][3],
    stars60: extra[0][3],
    stars120: extra[1][3],
    falls60: extra[0][2],
    falls120: extra[1][2],
    perfectObserved: extra.every(
      (t, k) =>
        (!t[2] && t[3] <= m.target) ||
        retries[k].some(([id, trial, time]) => id === i + 1 && time < m.target),
    ),
    physX: 'unverified',
    human: 'unverified',
  };
});
for (let dir of ['docs/v3', '../MarbleMazeUnity/Reports']) {
  fs.writeFileSync(dir + '/difficulty.json', JSON.stringify(rows, null, 2));
  fs.writeFileSync(
    dir + '/difficulty.csv',
    [Object.keys(rows[0]), ...rows.map(Object.values)].join('\n') + '\n',
  );
}
const samples = [1, 5, 10, 25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 499, 500].map(
  (i) => rows[i - 1],
);
fs.writeFileSync(
  'docs/v3/samples.md',
  [
    '# Campaign 3 pilot boards',
    'Web baseline and current graph transitions. Required steps use a safe walk through the key and switch, excluding portals. Times are bounded-input bot seconds at 120 Hz, before penalties.',
    '',
    'Level | Old steps | New steps | Required | Turns | Holes | Score | All stars (s)',
    '---|---|---|---|---|---|---|---',
    ...samples.map((a) =>
      [
        a.level,
        a.oldSteps,
        a.steps,
        a.requiredSteps,
        a.turns,
        a.holes,
        a.score,
        a.stars120.toFixed(1),
      ].join(' | '),
    ),
  ].join('\n'),
);
console.log(
  'Review spotless par:',
  rows.filter((r) => !r.perfectObserved).map((r) => r.level),
);
