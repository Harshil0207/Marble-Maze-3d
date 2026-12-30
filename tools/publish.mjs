import fs from 'node:fs';
const rows = JSON.parse(fs.readFileSync('qa/rank1.json'));
if (rows.length !== 500) throw Error('Incomplete');
fs.writeFileSync(
  'src/maze/recipes.ts',
  'export const recipes:number[][]=' + JSON.stringify(rows.map((a) => [a.seed, a.score])) + '\n',
);
for (let f of ['generate', 'math', 'graph', 'topology', 'recipes'])
  fs.copyFileSync('src/maze/' + f + '.ts', '../MarbleMazeUnity/Tools/' + f + '.ts');
fs.writeFileSync('qa/difficulty.json', JSON.stringify(rows, null, 2));
fs.writeFileSync('qa/difficulty.csv', [Object.keys(rows[0]), ...rows.map(Object.values)].join('\n'));
