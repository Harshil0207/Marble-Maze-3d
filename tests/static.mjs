import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import path from 'node:path';
const root = path.resolve('dist');
const site = '/game/marble/';
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
const failures = [];
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, pathname.slice(site.length) || 'index.html');
  if (!pathname.startsWith(site) || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    failures.push(pathname);
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'text/plain' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true });
page.setDefaultTimeout(15000);
page.on('pageerror', (e) => failures.push(e.stack));
page.on('requestfailed', (r) => failures.push(r.url()));
try {
  const url = 'http://127.0.0.1:' + server.address().port + site;
  await page.goto(url);
  await page.waitForSelector('.play');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  assert.equal(await page.evaluate(() => window.mazeGame === undefined), true);
  await page.click('[data-act="mute"]');
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('.play');
  assert.ok(
    await page.evaluate(() => JSON.parse(localStorage.getItem('marble-maze-3d.save')).settings.mute)
  );
  await page.click('.play');
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#watch span').textContent !== '00:00');
  await page.keyboard.up('ArrowRight');
  await page.click('[data-act="pause"]');
  await page.waitForSelector('[data-act="resume"]');
  assert.deepEqual(failures, []);
  console.log(
    'PASS static deployment in a nested path, SW precache, offline refresh, saved preferences, keyboard play and pause'
  );
} finally {
  await browser.close();
  server.close();
}
