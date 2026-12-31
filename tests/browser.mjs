import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import fs from 'node:fs';
const server = await createServer({ server: { port: 5281, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.stack);
  console.warn(e.stack);
});
page.on('console', (e) => {
  if (e.type() === 'error' || (e.type() === 'warning' && !e.text().includes('GPU stall')))
    errors.push(e.text().slice(0, 300));
});
const ui = (id) => page.locator('[data-act="' + id + '"]').first();
const click = (id) => ui(id).click();
const act = (fn) => page.evaluate(fn);
const status = () =>
  act(() => {
    const g = window.mazeGame,
      b = g.sim.balls[0];
    return {
      screen: g.page,
      position: b.current.toArray(),
      stars: g.sim.stars.size,
      elapsed: g.session?.elapsed,
      started: g.session?.started,
      coins: g.save.coins,
      unlocked: g.save.unlocked,
      mode: g.session?.mode,
      controller: g.s.controls,
      cam: g.s.camera,
      level: g.sim.maze.level,
      drag: g.input.drag,
      keys: g.input.keys.size,
      streak: g.save.streak,
    };
  });
const settle = async () => {
  await page.waitForTimeout(420);
  await act(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
};
const shot = async (name) => {
  await settle();
  await page.screenshot({ path: 'qa/' + name + '.png' });
};
const cd = await page.context().newCDPSession(page);
const touch = (type, x, y) =>
  cd.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: x === undefined ? [] : [{ x, y, id: 1, radiusX: 2, radiusY: 2 }],
  });
const result = async () => {
  await act(() => {
    const g = mazeGame,
      b = g.sim.balls[0],
      m = g.sim.maze;
    g.session.started = true;
    b.place(m.nodes[m.goal], m.radius);
  });
  await ui('levels').waitFor();
};
const setStart = async (mode = 'classic', n = 1) =>
  page.evaluate(([mode, n]) => mazeGame.start(n, mode), [mode, n]);
try {
  await page.goto(server.resolvedUrls.local[0] + '?debug');
  await ui('start').waitFor();
  await click('start');
  await settle();
  assert.equal((await status()).elapsed, 0);
  await touch('Start', 156, 352);
  await touch('Move', 211, 378);
  await page.waitForFunction(() => mazeGame.session.elapsed > 0.12);
  assert.ok((await status()).drag.x > 0.3);
  await touch('Cancel');
  assert.equal((await status()).drag.x, 0);
  await click('pause');
  const snapshot = await status();
  await page.waitForTimeout(620);
  assert.deepEqual(await status(), snapshot);
  await click('resume');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(120);
  await act(() => window.dispatchEvent(new Event('blur')));
  assert.equal((await status()).screen, 'pause');
  assert.equal((await status()).keys, 0);
  await page.keyboard.up('KeyD');
  await click('restart');
  assert.equal((await status()).elapsed, 0);
  await page.keyboard.press('h');
  await settle();
  assert.ok(await act(() => mazeGame.renderer.tray.fx.dots.count > 0));
  await page.keyboard.press('c');
  assert.equal((await status()).cam, 0);
  await page.keyboard.press('m');
  assert.equal(await act(() => mazeGame.s.mute), true);
  await page.keyboard.press('m');
  await click('controls');
  await page.selectOption('[data-key=controls]', '1');
  await click('back');
  const box = await page.locator('#stick').boundingBox();
  await touch('Start', box.x + 51, box.y + 51);
  await touch('Move', box.x + 84, box.y + 51);
  await settle();
  assert.ok((await status()).drag.x > 0.7);
  await touch('End');
  assert.equal((await status()).drag.x, 0);
  await shot('joystick');
  await click('controls');
  await act(() =>
    Object.defineProperty(window.DeviceOrientationEvent, 'requestPermission', {
      value: async () => 'denied',
      configurable: true,
    })
  );
  await page.selectOption('[data-key=controls]', '2');
  await settle();
  assert.equal((await status()).controller, 0);
  await act(() =>
    Object.defineProperty(window.DeviceOrientationEvent, 'requestPermission', {
      value: async () => 'granted',
      configurable: true,
    })
  );
  await page.selectOption('[data-key=controls]', '2');
  await act(() => {
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma: 12, beta: 21 }));
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma: 25, beta: 21 }));
  });
  assert.ok(await act(() => mazeGame.input.motion.x > 0));
  await click('calibrate');
  assert.equal(await act(() => mazeGame.input.motion.x), 0);
  await page.selectOption('[data-key=controls]', '0');
  await click('back');
  console.log(
    'PASS Touch drag/cancel, joystick, pause, blur, shortcuts and simulated sensor denial/calibration'
  );
  await click('restart');
  // A complete browser playthrough driven by board input on the same fixed
  // steps as the renderer. The controlled clock avoids headless GPU stalls.
  await act(() => {
    const g = mazeGame,
      m = g.sim.maze,
      b = g.sim.balls[0],
      path = m.graph.line([...m.stars,m.goal].reduce((line,id)=>line.concat(m.graph.route(line.at(-1),id,[...m.holes,...(id===m.goal?[]:[m.goal])]).slice(1)),[m.start]));
    let j = 0,
      points = [path[0]];
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1],
        p = path[k],
        n = Math.ceil(Math.hypot(a.x - p.x, a.z - p.z) / 0.008);
      for (let i = 1; i <= n; i++)
        points.push({ x: a.x + ((p.x - a.x) * i) / n, z: a.z + ((p.z - a.z) * i) / n });
    }
    const old = g.input.read.bind(g.input);
    g.input.read = () => {
      if (g.session?.level !== 1) return old();
      if (Math.hypot(b.current.x - points[j].x, b.current.z - points[j].z) < 0.012 && j < points.length - 1)
        j++;
      const v = b.body.linvel(),
        gravity = g.sim.gravity.local;
      const value = (k) =>
        ((11 * (points[j][k] - b.current[k]) - v[k]) * 16 + v[k] * 2.85 - gravity[k] * 0.55) / 1.25;
      return { x: value('x'), z: value('z') };
    };
    const update = g.session.update.bind(g.session);
    g.session.update = (dt, input, angle, handle) => {
      for (let i = 0; i < 24; i++)
        update(1 / 120, g.input.read(), angle, handle);
    };
  });
  await ui('continue').waitFor({ timeout: 95000 });
  await shot('complete');
  const win = await status();
  assert.equal(win.unlocked, 2);
  assert.equal(win.stars, 3);
  assert.equal(win.coins, 60);
  await click('continue');
  assert.equal((await status()).level, 2);
  await page.reload();
  await ui('start').waitFor();
  assert.equal((await status()).coins, 60);
  assert.equal((await status()).unlocked, 2);
  await click('levels');
  await shot('progress');
  await click('level:1');
  await act(() => {
    mazeGame.session.elapsed = 1000;
  });
  await result();
  assert.equal((await status()).coins, 60);
  console.log(
    'PASS Browser tilt solution, star award, next level, refresh persistence and replay protection'
  );
  await click('home');
  await click('daily');
  await click('mode:daily');
  assert.equal((await status()).mode, 'daily');
  await act(() => {
    const g=mazeGame, verify=(v,msg)=>{if(!v)throw Error(msg)};
     function solve(stars=false){
   const s=g.session,p=g.sim,m=p.maze,b=p.balls[0],line=[m.start];
   for(const dest of [...(stars?m.stars:[]),...p.needed,b.goal]){
     const path=m.graph.route(line.at(-1),dest,[...m.holes,...m.portals,...(dest===b.goal?[]:[b.goal])]);
     verify(path.length,'route '+dest);line.push(...path.slice(1));
   }
   const path=m.graph.line(line), points=[path[0]];
   for(let k=1;k<path.length;k++){
     const a=path[k-1],v=path[k],n=Math.ceil(Math.hypot(v.x-a.x,v.z-a.z)/.008);
     for(let i=1;i<=n;i++)points.push({x:a.x+(v.x-a.x)*i/n,z:a.z+(v.z-a.z)*i/n});
   }
   let j=0;
   for(let i=0;i<18000&&!s.score&&!s.restartNeeded;i++){
     if(Math.hypot(b.current.x-points[j].x,b.current.z-points[j].z)<.012&&j<points.length-1)j++;
     const vel=b.body.linvel(),gravity=p.gravity.local;
     const axis=k=>(((m.w===4?10:11)*(points[j][k]-b.current[k])-vel[k])*16+vel[k]*(m.w===4?.35:2.85)-gravity[k]*.55)/1.25;
     s.update(p.world.timestep,{x:axis('x'),z:axis('z')},14,g.event);
   }
   verify(p.won&&!p.locked&&!p.needed.length&&!s.failed&&s.score,'tilt failed '+[s.day,m.level,j,points.length,s.time,p.falls]);
 }

    solve();
  });
  await ui('restart').waitFor();
  assert.equal((await status()).coins, 160);
  assert.equal((await status()).streak, 1);
  await click('home');
  await click('skins');
  await click('inspect:1');await click('buy:1');
  assert.equal((await status()).coins, 85);
  await click('back');
  await click('modes');
  await click('mode:zen');
  assert.equal(await page.locator('#watch').count(), 0);
  await setStart('time');
  await act(() => {
    mazeGame.session.elapsed = 999;
    mazeGame.session.started = true;
  });
  await ui('restart').waitFor();
  assert.equal(await page.locator('#ui h2').textContent(), 'Time’s up');
  await setStart('local');
  await result();
  await click('pass');
  await result();
  await shot('duel');
  await setStart('endless');
  await result();
  await click('continue');
  assert.equal(await act(() => mazeGame.session.sequence), 2);
  await act(() => {
    mazeGame.sim.falls = 1;
    mazeGame.session.started = true;
  });
  await page.waitForTimeout(300);
  assert.deepEqual(await act(() => [mazeGame.page,mazeGame.session.lives]), ['play',2]);
  assert.equal(await act(() => mazeGame.save.longest), 1);
  console.log('PASS Daily, shop purchase, Zen, Time Attack expiry, player handoff, Endless');
  await setStart();
  const info = () =>
    act(() => {
      let r = mazeGame.renderer.gl.info;
      return {
        ...r.memory,
        draws: r.render.calls,
        bodies: mazeGame.sim.world.bodies.len(),
        colliders: mazeGame.sim.world.colliders.len(),
      };
    });
  await settle();
  const before = await info();
  for (let i = 0; i < 16; i++) {
    await setStart('classic', i % 2 ? [409, 500, 226, 307][i % 4] : 1);
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
  }
  await setStart();
  await settle();
  const after = await info();
  console.log('Restart resources', before, after);
  assert.equal(before.bodies, after.bodies);
  assert.equal(before.colliders, after.colliders);
  assert.ok(after.geometries <= before.geometries + 2 && after.textures <= before.textures + 2);
  await page.keyboard.press('F2');
  await settle();
  await page.keyboard.press('F2');
  await act(() => mazeGame.home());
  await click('levels');
  for (let i = 0; i < 9; i++) await click('next');
  await shot('lastworld');
  await click('back');
  await click('settings');
  await page.selectOption('[data-key=quality]', '2');
  await page.selectOption('[data-key=quality]', '0');
  await click('reset');
  await click('resetYes');
  assert.equal((await status()).unlocked, 1);
  assert.equal((await status()).coins, 0);
  assert.deepEqual(errors, []);
  console.log('PASS world previews, graphics switches, debug, reset and stable resources');
} finally {
  console.log('Browser errors:', errors.slice(0, 4));
  await browser.close();
  await server.close();
}
