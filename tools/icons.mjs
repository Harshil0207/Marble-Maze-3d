import fs from 'node:fs';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  const mark = fs.readFileSync('public/mark.svg', 'utf8');
  await page.setContent('<body style="margin:0;background:#412113">' + mark + '</body>');
  await page.screenshot({ path: 'public/icon-' + size + '.png' });
}
await browser.close();
