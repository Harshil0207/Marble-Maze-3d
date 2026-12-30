import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.on('pageerror', (e) => console.log(e.stack));
page.on('console', (m) => {
  if (m.type() !== 'debug') console.log(m.text().slice(0, 800));
});
await page.goto('http://localhost:5237/?debug');
const click = async (id) =>
  page
    .locator('[data-act="' + id + '"]')
    .first()
    .click({ timeout: 5000 });
const shot = async (name) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'qa/' + name + '.png' });
};
try {
  await click('start');
  await shot('play');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(510);
  await page.keyboard.up('ArrowRight');
  console.log(
    await page.evaluate(() => [mazeGame.sim.balls[0].current, mazeGame.session.time, mazeGame.page])
  );
  await click('pause');
  await shot('pause');
  await click('settings');
  await shot('settings');
  await click('back');
  await click('levels');
  await shot('levels');
  await click('back');
  await click('home');
  await click('skins');
  await shot('skins');
  await click('back');
  await page.setViewportSize({ width: 1366, height: 768 });
  await click('start');
  await shot('wide');
  await page.setViewportSize({ width: 844, height: 390 });
  await shot('land');
  for (const n of [8, 26, 101, 152, 207, 259, 305, 355, 409, 500]) {
    await page.evaluate((n) => mazeGame.start(n, 'classic'), n);
    await shot('level' + n);
  }
} finally {
  await browser.close();
}
