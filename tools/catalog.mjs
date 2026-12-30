import fs from 'node:fs';
import { generate } from '../src/maze/generate.ts';
import { shapes, worlds } from '../src/maze/math.ts';
const list = Array.from({ length: 500 }, (_, i) => {
  const m = generate(i + 1);
  const { level, seed, version, attempt, method, target } = m;
  return {
    level,
    seed,
    version,
    attempt,
    method,
    shape: shapes[m.kind],
    world: worlds[m.w],
    target,
    marbles: m.extra ? 2 : 1,
  };
});
fs.writeFileSync('public/levels.json', '[\n' + list.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
console.log('Indexed ' + list.length + ' Classic board seeds');
