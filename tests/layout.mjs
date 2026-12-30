import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const sizes = [
  '320x568',
  '360x800',
  '375x667',
  '390x844',
  '412x915',
  '430x932',
  '667x375',
  '844x390',
  '915x412',
  '768x1024',
  '1024x768',
  '1366x768',
  '1920x1080',
];
const server = await createServer({ server: { port: 5282, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const page = await browser.newPage({ hasTouch: true, deviceScaleFactor: 1 });
const errors = [],
  measure = [];
page.on('pageerror', (e) => errors.push(e.stack));
try {
  await page.goto(server.resolvedUrls.local[0] + '?debug');
  await page.waitForFunction(() => !!window.mazeGame);
  await page.evaluate(() => {
    const g = mazeGame;
    g.s.adaptive = false;
    g.s.reduced = true;
    g.renderer.setQuality(0);
    g.s.quality = 0;
  });
  for (const key of sizes) {
    const [width, height] = key.split('x').map(Number);
    await page.setViewportSize({ width, height });
    for (const mode of ['home', 'play', 'stick', 'left']) {
      const data = await page.evaluate(async (mode) => {
        const g = mazeGame;
        if (mode === 'home') {
          g.home();
          g.s.controls = 0;
        } else if (mode === 'play') g.start(1, 'classic');
        else {
          g.s.controls = 1;
          g.s.left = mode === 'left';
          g.draw();
        }
        // The rim must fit in whole-board preview. Play deliberately follows the ball at 2.4x.
        if(mode!=='home') {
          if(g.input.view.scale!==2.4) throw Error('Missing follow zoom');
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));
          if(g.input.view.scale!==1) throw Error('Missing board preview');
        }
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const renderer = g.renderer,
          base = renderer.tray.base,
          camera = renderer.camera;
        const btn = [...document.querySelectorAll('button,.brand,.status,.tip,#stick.fixed')].map((el) => ({
          ...el.getBoundingClientRect().toJSON(),
          label: el.dataset.act || el.className,
        }));
        const hits = [];
        for (let i = 0; i < btn.length; i++) {
          const a = btn[i];
          if (a.left < -0.5 || a.top < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
            hits.push(a.label + ' clipped');
          for (const b of btn.slice(i + 1)) {
            if (
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
            )
              hits.push(a.label + ' / ' + b.label);
          }
        }
        let left = Infinity,
          top = Infinity,
          right = 0,
          bottom = 0;
        const v = base.position.clone();
        for (let i = 0; i < 90; i++)
          for (const y of [-0.044, 0.033]) {
            const a = (i * Math.PI) / 45;
            v.set(0.314 * Math.cos(a), y, 0.314 * Math.sin(a))
              .applyMatrix4(base.matrixWorld)
              .project(camera);
            const x = ((v.x + 1) * innerWidth) / 2,
              z = ((1 - v.y) * innerHeight) / 2;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, z);
            bottom = Math.max(bottom, z);
            for (const b of btn)
              if (x > b.left + 2 && x < b.right - 2 && z > b.top + 2 && z < b.bottom - 2)
                hits.push('maze / ' + b.label);
          }
        if (left < 0 || right > innerWidth || top < 0 || bottom > innerHeight) hits.push('maze clipped');
        return { box: [left, top, right, bottom].map(Math.round), hits: [...new Set(hits)] };
      }, mode);
      measure.push({ key, mode, ...data });
      if (data.hits.length) console.log(key, mode, data);
      if (mode === 'home' || mode === 'play')
        await page.screenshot({ path: 'qa/' + key + '-' + mode + '.png' });
    }
  }
  fs.writeFileSync('qa/layout.json', JSON.stringify(measure, null, 2));
  assert.deepEqual(errors, []);
  assert.ok(!measure.some((m) => m.hits.length));
  console.log('PASS', measure.length, 'layouts');
} finally {
  await browser.close();
  await server.close();
}
