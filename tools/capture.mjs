import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log(e.stack));
page.on('console', (m) => {
  if (m.type() !== 'debug') console.log(m.text().slice(0, 1100));
});
await page.goto('http://localhost:' + (process.env.PORT || 5237) + '/');
await page.waitForSelector('.play', { timeout: 15000 });
for (const key of process.argv.slice(2)) {
  const [width, height] = key.split('x').map(Number);
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(550);
  await page.screenshot({ path: 'qa/' + key + '.png' });
}
await browser.close();
