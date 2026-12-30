import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
for (const channel of process.argv.slice(2).length ? process.argv.slice(2) : ['chrome']) {
  const browser = await chromium.launch({ channel, args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 } });
  const problems = [];
  page.on('pageerror', (err) => problems.push(err.stack));
  page.on('request', (r) => {
    if (r.url().startsWith('http')) problems.push(r.url());
  });
  page.setDefaultTimeout(15000);
  try {
    await page.context().setOffline(true);
    await page.goto(pathToFileURL('release/Marble Maze 3D.html').href);
    await page.waitForSelector('.play');
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'qa/file-' + channel + '.png' });
    await page.click('.play');
    await page.mouse.move(315, 320);
    await page.mouse.down();
    await page.mouse.move(410, 375, { steps: 4 });
    // Under CPU contention a frame can skip directly past 00:01.
    await page.waitForFunction(() => {
      const time = document.querySelector('.watch span')?.textContent;
      return !!time && /^\d{2,}:\d{2}$/.test(time) && time !== '00:00';
    });
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-act="resume"]');
    assert.deepEqual(problems, []);
    console.log('PASS standalone file offline on ' + channel);
  } finally {
    if (problems.length) console.log(problems);
    await browser.close();
  }
}
