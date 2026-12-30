import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server = await createServer({ server: { host: '127.0.0.1', port: 5269, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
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
  const preview = async (scale) => {
    assert.deepEqual(await p.evaluate(() => [mazeGame.input.view.scale, mazeGame.session.started,
      mazeGame.session.time, mazeGame.input.read()]), [scale, false, 0, {x:0,z:0}]);
  };
  const touch = (type, ...touchPoints) => c.send('Input.dispatchTouchEvent', {type, touchPoints});
  const a = {x:70,y:400,id:1}, b = {x:320,y:400,id:2};
  const box = await p.locator('[data-act="camera"]').boundingBox();
  const camera = {x:box.x+box.width/2,y:box.y+box.height/2,id:3};
  await preview(2.4);
  await touch('touchStart',a,b);
  await touch('touchMove',{...a,x:145},{...b,x:245});
  await p.waitForTimeout(800);
  await preview(1);
  await touch('touchEnd');
  await preview(2.4);
  await touch('touchStart',camera);
  await preview(1);
  await touch('touchCancel');
  await preview(2.4);
  // Playwright's touchEnd clears all contacts. Use separate pointer events to
  // exercise each release order while real touch contacts still own capture.
  await touch('touchStart',camera,a);
  await p.evaluate(() => {
    const ids = Array.from(mazeGame.input.fingers);
    if(ids.length !== 2) throw Error('Missing pointer');
    window.dispatchEvent(new PointerEvent('pointerup',{pointerId:ids[0]}));
    window.dispatchEvent(new PointerEvent('pointermove',{pointerId:ids[1],clientX:30,clientY:30}));
  });
  await p.waitForTimeout(250);
  await preview(1);
  await touch('touchEnd');
  await preview(2.4);
  await p.keyboard.down('c');
  await preview(1);
  await p.keyboard.up('c');
  await preview(2.4);
  await p.waitForFunction(() => mazeGame.audio.ambient?.gain.value > 0);
  await p.evaluate(() => mazeGame.handle('mute'));
  await p.waitForFunction(() => mazeGame.audio.ambient.gain.value < .001);
  await p.evaluate(() => mazeGame.handle('mute'));
  await p.waitForFunction(() => mazeGame.audio.ambient.gain.value > .1);
  for (const level of [3, 51, 401]) {
    await p.evaluate(n => { mazeGame.s.reduced = n === 51; mazeGame.start(n, 'classic'); }, level);
    await p.waitForTimeout(1200);
    assert.equal(await p.locator('#lives .full').count(), 3);
    await p.screenshot({path:'qa/close-' + level + '.png'});
  }
  for (const mode of ['classic','hardcore','perfect','endless']) {
  const before = await p.evaluate(mode => {
    const g = mazeGame;
    g.start(3,mode,2);
    window.oldRun = g.session;
    g.sim.stars.add(0);
    g.session.started = true;
    return [g.session.level, g.session.seed, g.session.sequence, g.session.mode];
  }, mode);
  for (const count of [1,2,3]) {
    await p.evaluate(() => {
      const p = mazeGame.sim;
      p.balls[0].place(p.maze.nodes[p.maze.holes[0]],p.maze.radius);
    });
    if (count < 3) {
      await p.waitForFunction(n => mazeGame.sim.falls === n && !mazeGame.sim.balls[0].down, count);
      assert.equal(await p.locator('#lives .full').count(),3-count);
      assert.equal(await p.evaluate(() => mazeGame.sim.stars.size),1);
    }
  }
  await p.waitForFunction(() => mazeGame.session !== window.oldRun);
  assert.deepEqual(await p.evaluate(() => [mazeGame.session.level,mazeGame.session.lives,
    mazeGame.session.time,mazeGame.sim.stars.size,mazeGame.input.view.scale]),[before[0],3,0,0,2.4]);
  assert.deepEqual(await p.evaluate(() => {
    const s=mazeGame.session;
    return [s.level,s.seed,s.sequence,s.mode];
  }),before);
  const frame = await p.evaluate(() => mazeGame.renderedAt);
  await p.waitForFunction(previous => mazeGame.renderedAt > previous, frame);
  console.log('Three lives and same-board restart:',mode);
  }
  assert.deepEqual(errors, []);
  console.log('PASS developer viewer, pinch without running clock, camera reset');
} finally {
  console.log(errors);
  await browser.close();
  await server.close();
}
