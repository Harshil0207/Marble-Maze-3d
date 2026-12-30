import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const server = await createServer({ server: { host: '127.0.0.1', port: 5269, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const results = [],
  errors = [];
p.on('pageerror', (e) => errors.push(e.message));
try {
  await p.goto(server.resolvedUrls.local[0] + '?debug');
  await p.waitForFunction(() => !!window.mazeGame);
  for (let level of [1, 5, 10, 25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 499, 500]) {
    results.push(
      await p.evaluate(async (level) => {
        const g = mazeGame;
        g.s.adaptive = false;
        g.s.reduced = true;
        const begin = performance.now();
        g.start(level, 'classic');
        const setup = performance.now() - begin;
        const samples = [];
        let last = performance.now();
        for (let i = 0; i < 14; i++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          let t = performance.now();
          if (i >= 4) samples.push(t - last);
          last = t;
        }
        samples.sort((a, b) => a - b);
        return {
          level,
          setup,
          medianRAF: samples[5],
          triangles: g.renderer.gl.info.render.triangles,
          calls: g.renderer.gl.info.render.calls,
        };
      }, level),
    );
    await p.screenshot({ path: 'qa/sample' + level + '.png' });
  }
  fs.writeFileSync('qa/samples.json', JSON.stringify({ results, errors }, null, 2));
  console.log(errors);
} finally {
  await browser.close();
  await server.close();
}
