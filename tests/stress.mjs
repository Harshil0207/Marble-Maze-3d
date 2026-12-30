import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const server = await createServer({ server: { port: 5283, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 1500));
});
const frame = async () =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const memory = async () =>
  page.evaluate(() => {
    const g = mazeGame,
      r = g.renderer.gl.info;
    return {
      ...r.memory,
      calls: r.render.calls,
      triangles: r.render.triangles,
      programs: r.programs.length,
      bodies: g.sim.world.bodies.len(),
      colliders: g.sim.world.colliders.len(),
    };
  });
try {
  await page.goto(server.resolvedUrls.local[0] + '?debug');
  await page.waitForFunction(() => !!window.mazeGame);
  await page.evaluate(() => {
    mazeGame.s.adaptive = false;
    mazeGame.s.reduced = true;
    mazeGame.renderer.setQuality(1);
  });
  const data = [];
  const levels = [1, 55, 101, 157, 201, 252, 317, 352, 409, 500];
  const runs = Number(process.argv[2] || 3);
  for (let k = 0; k < runs; k++) {
    for (const [skin, n] of levels.entries()) {
      await page.evaluate(
        ([i, level]) => {
          const g = mazeGame;
          g.save.selected.skin = i;
          g.save.selected.trail = i % 3;
          g.save.selected.burst = i % 3;
          g.start(level, 'classic');
          g.session.started = true;
          g.sim.clock = 0.54;
        },
        [skin, n]
      );
      await frame();
      if (k === 0 && n === 317) {
        const secret = await page.evaluate(() => {
          const g = mazeGame,
            seal = g.renderer.tray.fixtures.secret;
          const marked = seal.mark.visible;
          g.handle('hint');
          return { marked, seen: seal.plate.visible && !seal.mark.visible };
        });
        assert.deepEqual(secret, { marked: true, seen: true });
      }
      if (k === 0 && n === 409) {
        assert.ok(
          await page.evaluate(() => Math.abs(mazeGame.sim.bridge.translation().y + 0.003) > 0.00001)
        );
      }
      if (k === 0) await page.screenshot({ path: 'qa/theme' + skin + '.png' });
    }
    const state = await memory();
    data.push(state);
    if (k % 5 === 0) console.log(k + 1, state);
  }
  console.log('after', 10 * runs, data.at(-1));
  fs.writeFileSync('qa/resources.json', JSON.stringify(data));
  for (let i = 1; i < runs; i++) {
    assert.equal(data[i].bodies, data[0].bodies);
    assert.ok(data[i].textures <= data[0].textures + 1);
    assert.ok(data[i].geometries <= data[0].geometries + 1);
    assert.ok(data[i].programs <= data[0].programs + 1);
  }
  assert.deepEqual(errors, []);
  console.log('PASS all finishes and bounded scene resources');
} finally {
  console.log('errors', errors.slice(0, 3));
  await browser.close();
  await server.close();
}
