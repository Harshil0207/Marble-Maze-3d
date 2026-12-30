import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
// Keep the loopback build independent of cached or missing hashed subresources.
if (process.argv.includes('--local')) {
  const standalone = fs.readFileSync('release/Marble Maze 3D.html', 'utf8');
  if (!standalone.includes('id="local-maps"') || !standalone.includes('<style>'))
    throw Error('Expected the self-contained build');
  fs.writeFileSync('dist/index.html', standalone);
}
const assets = process.argv.includes('--local') ? ['index.html'] : [
  ...fs
    .readdirSync('dist', { recursive: true })
    .filter((p) => fs.statSync('dist/' + p).isFile() && p !== 'sw.js')
    .map((p) => p.replaceAll('\\', '/')),
];
fs.writeFileSync(
  'dist/sw.js',
  `const prefix='marble-'+self.registration.scope+'-', name=prefix+'${randomUUID()}'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(assets)}.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
  const req=e.request
  if(req.method!=='GET' || !req.url.startsWith(self.registration.scope)) return
  const cached=()=>caches.open(name).then(c=>c.match(req.mode==='navigate' && req.url.split('?')[0]===self.registration.scope ? 'index.html' : req,{ignoreSearch:req.mode==='navigate'}))
  if(req.mode==='navigate'){
    e.respondWith(fetch(req,{cache:'no-store'}).catch(async()=>await cached()||Response.error()))
  }else{
    e.respondWith(cached().then(r=>r||fetch(req)))
  }
}`
);
