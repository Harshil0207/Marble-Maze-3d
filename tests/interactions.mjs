import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server = await createServer({ server: { port: 5284, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const page = await browser.newPage({
  viewport: { width: 320, height: 568 },
  hasTouch: true,
  isMobile: true,
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 400));
});
page.setDefaultTimeout(12000);
const ui = (id) => page.locator('[data-act="' + id + '"]').first();
const go = (id) => ui(id).click();
const shot = async (name) => {
  await page.waitForTimeout(420);
  await page.screenshot({ path: 'qa/' + name + '.png' });
};
const change = async (key, n) => page.selectOption('[data-key="' + key + '"]', String(n));
const path = server.resolvedUrls.local[0] + '?debug';
const cd = await page.context().newCDPSession(page);
async function swipe(x, y, dx, dy) {
  const send = (type, a, b) =>
    cd.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: type === 'End' ? [] : [{ x: a, y: b, id: 0 }],
    });
  await send('Start', x, y);
  for (let i = 1; i <= 10; i++) await send('Move', x + (dx * i) / 10, y + (dy * i) / 10);
  await send('End');
  await page.waitForTimeout(390);
}
try {
  await page.goto(path);
  await go('settings');
  await swipe(140, 405, 0, -217);
  assert.ok(await page.evaluate(() => document.querySelector('.list').scrollTop > 35));
  await shot('smallSettings');
  await page.check('[data-key="reduced"]');
  await page.check('[data-key="contrast"]');
  await change('quality', 0);
  await change('controls', 1);
  await page.check('[data-key="left"]');
  await go('back');
  await go('start');
  await shot('smallJoy');
  await go('controls');
  await change('controls', 0);
  await page.check('[data-key="hold"]');
  await go('back');
  await swipe(135, 312, 78, 34);
  assert.ok(await page.evaluate(() => mazeGame.input.drag.x > 0));
  await page.keyboard.down('Space');
  assert.equal(await page.evaluate(() => mazeGame.input.drag.x), 0);
  await page.keyboard.up('Space');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const frozen = await page.evaluate(() => [mazeGame.session.time, mazeGame.page]);
  assert.equal(frozen[1], 'pause');
  await page.waitForTimeout(620);
  assert.equal(await page.evaluate(() => mazeGame.session.time), frozen[0]);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await go('resume');
  await go('restart');
  await ui('camera').hover();
  await page.mouse.down();
  assert.equal(await page.evaluate(() => mazeGame.input.view.scale), 1);
  await page.mouse.up();
  assert.equal(await page.evaluate(() => mazeGame.input.view.scale), 2.4);
  await shot('follow');
  await go('pause');
  await go('levels');
  await swipe(244, 125, -172, 0);
  assert.equal(await page.evaluate(() => mazeGame.world), 1);
  await shot('swipeWorld');
  await go('back');
  await go('home');
  await go('settings');
  const download = page.waitForEvent('download');
  await go('export');
  const save = await (await download).path();
  const data = JSON.parse(fs.readFileSync(save, 'utf8'));
  assert.equal(data.settings.camera, 0); // Camera hold preserves the chosen angle.
  data.coins = 160;
  const chooser = page.waitForEvent('filechooser');
  await go('import');
  await (
    await chooser
  ).setFiles({
    name: 'save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await go('importYes');
  assert.equal(await page.evaluate(() => mazeGame.save.coins), 160);
  await go('themes');
  await go('buy:1');
  await go('back');
  await page.reload();
  await ui('start').waitFor();
  assert.equal(await page.evaluate(() => mazeGame.save.selected.finish), 1);
  await go('medals');
  await shot('smallAwards');
  await go('back');
  await go('modes');
  await shot('smallModes');
  await go('back');
  await page.setViewportSize({ width: 667, height: 375 });
  await go('start');
  await go('pause');
  await go('levels');
  await shot('wideLevels');
  await go('back');
  await go('settings');
  await shot('wideSettings');
  await go('back');
  await go('resume');
  await page.evaluate(() => {
    const g = mazeGame,
      m = g.sim.maze;
    g.session.started = true;
    g.sim.stars = new Set(m.stars);
    g.sim.balls[0].place(m.nodes[m.goal], m.radius);
  });
  await ui('continue').waitFor();
  await shot('wideResults');
  await go('continue');
  const didLose = await page.evaluate(() => {
    const ext = mazeGame.renderer.gl.getContext().getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 460);
    return true;
  });
  if (didLose) {
    await ui('start').waitFor();
    assert.equal(await page.evaluate(() => mazeGame.save.unlocked), 2);
  }
  console.log(
    'PASS small screens, touch scroll, swipe, hold, camera, visibility pause, JSON round trip, landscape dialogs, context recovery:',
    didLose
  );
  assert.deepEqual(errors, []);
} finally {
  console.log('Browser errors:', errors);
  await browser.close();
  await server.close();
}
