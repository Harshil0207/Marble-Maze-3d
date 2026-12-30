import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
let assets = [
  './',
  ...fs
    .readdirSync('dist', { recursive: true })
    .filter((p) => fs.statSync('dist/' + p).isFile() && p !== 'sw.js')
    .map((p) => p.replaceAll('\\', '/')),
];
fs.writeFileSync(
  'dist/sw.js',
  `const prefix='marble-'+self.registration.scope+'-', name=prefix+'${randomUUID()}'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(assets)})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET') e.respondWith(caches.open(name).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))}`
);
