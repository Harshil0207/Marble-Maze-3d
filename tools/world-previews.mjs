// Run from the project root after changing the world designs.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const server = await createServer({server:{host:'127.0.0.1',port:5287,hmr:false}});
await server.listen();
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:800,height:700}});
  await page.goto(server.resolvedUrls.local[0] + '?debug');
  await page.waitForFunction(() => window.mazeGame);
  const url = await page.evaluate(() => {
    const atlas = document.createElement('canvas');
    atlas.width = 1200;
    atlas.height = 352;
    const ctx = atlas.getContext('2d');
    for (let i=0;i<10;i++) {
      const tile=document.createElement('canvas');
      tile.width=240;
      tile.height=176;
      mazeGame.renderer.thumbnail(tile,i);
      if (!tile.getContext('2d').getImageData(0,0,240,176).data.some(v=>v))
        throw Error('Empty world '+i);
      ctx.drawImage(tile,240*(i%5),176*Math.floor(i/5));
    }
    return atlas.toDataURL('image/webp',0.95);
  });
  if (!url.startsWith('data:image/webp;')) throw Error('WebP encoder unavailable');
  fs.writeFileSync('public/textures/worlds.webp',Buffer.from(url.split(',')[1],'base64'));
} finally {
  await browser.close();
  await server.close();
}