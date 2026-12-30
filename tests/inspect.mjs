import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server = await createServer({ server: { host: '127.0.0.1', port: 5269, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
try {
  await p.goto(server.resolvedUrls.local[0] + 'tools/analysis.html');
  await p.waitForFunction(() => document.getElementById('stats').textContent.includes('score'), null, {
    timeout: 5000,
  });
  await p.goto(server.resolvedUrls.local[0] + '?debug');
  await p.waitForFunction(() => !!window.mazeGame);
  await p.evaluate(() => mazeGame.start(1, 'classic'));
  const c = await p.context().newCDPSession(p);
  for (const [type, x] of [
    ['touchStart', 34],
    ['touchMove', 96],
    ['touchEnd', 0],
  ])
    await c.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x
        ? [
            { x: 195 - x, y: 400, id: 1 },
            { x: 195 + x, y: 400, id: 2 },
          ]
        : [],
    });
  await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => [mazeGame.session.started, mazeGame.input.view.scale > 1]), [
    false,
    true,
  ]);
  await p.evaluate(() => mazeGame.handle('camera'));
  assert.equal(await p.evaluate(() => mazeGame.input.view.scale), 1);
  assert.deepEqual(errors, []);
  console.log('PASS developer viewer, pinch without running clock, camera reset');
} finally {
  console.log(errors);
  await browser.close();
  await server.close();
}
