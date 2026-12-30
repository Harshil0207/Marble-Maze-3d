// Optional self-contained desktop copy. No external requests, WASM files
// or local web server. Keep it separate from dist so SW cache stays small.
import { build } from 'vite';
import fs from 'node:fs';
const { output } = await build({
  configFile: false,
  base: './',
  publicDir: false,
  build: {
    write: false,
    target: 'es2022',
    chunkSizeWarningLimit: 5300,
    rollupOptions: { input: 'src/main.ts', output: { inlineDynamicImports: true } },
  },
});
const data = (filename, mime) =>
  'data:' + mime + ';base64,' + fs.readFileSync('public/' + filename, 'base64');
const files = {};
for (const name of ['oak', 'oak-rough', 'oak-normal', 'stone', 'bamboo', 'table', 'oak-demo', 'polished', 'star-gold', 'socket'])
  files[name] = data('textures/' + name + '.webp', 'image/webp');
let css = fs
  .readFileSync('src/ui/style.css', 'utf8')
  .replaceAll('/outfit-latin-wght-normal.woff2', data('outfit-latin-wght-normal.woff2', 'font/woff2'))
  .replaceAll('url(/textures/worlds.webp)', 'url(' + data('textures/worlds.webp', 'image/webp') + ')')
  .replaceAll('url(/textures/table.webp)', 'var(--table-img)')
  .replaceAll('url(/textures/oak.webp)', 'var(--oak-img)');
let html = fs
  .readFileSync('index.html', 'utf8')
  .replace(
    '<link rel="manifest" href="./game.webmanifest"><link rel="apple-touch-icon" href="./icon-180.png">',
    ''
  )
  .replace('<body>', '<body><audio hidden preload="none" id="built-in-music" src="' + data('audio/woodland.mp3', 'audio/mpeg') + '"></audio>')
  .replaceAll('./mark.svg', data('mark.svg', 'image/svg+xml'))
  .replace('<link rel="stylesheet" href="./src/ui/style.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="./src/main.ts"></script>', () => {
    const payload = JSON.stringify(files);
    const js = output
      .find((o) => o.type === 'chunk' && o.isEntry)
      .code.replaceAll('</script', '<\\/script');
    return (
      '<script id="local-maps" type="application/json">' +
      payload +
      '</script><script>for(const [key,image] of Object.entries(JSON.parse(document.getElementById("local-maps").textContent))){if(key==="table"||key==="oak")document.documentElement.style.setProperty("--"+key+"-img","url("+image+")")}</script><script type="module">' +
      js +
      '</script>'
    );
  });
const licenses = ['outfit-license.txt', 'three-license.txt', 'rapier-license.txt']
  .map((f) => fs.readFileSync('public/' + f, 'utf8'))
  .join('\n');
html = html.replace(
  '</body>',
  () =>
    '<template id="licenses">' +
    licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>'
);
fs.mkdirSync('release', { recursive: true });
fs.writeFileSync('release/Marble Maze 3D.html', html);
console.log('Wrote release/Marble Maze 3D.html · ' + (Buffer.byteLength(html) / 1e6).toFixed(2) + ' MB');
