// Original procedural textures. Generates losslessly first, then uses WebP
// via a local Chromium installation for smaller mobile downloads.
import { rng, clamp, tau } from '../src/maze/math.ts';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
const rand = rng(29110);
const field = Float32Array.from({ length: 512 ** 2 }, () => rand() * 2 - 1);
const at = (i, j) => field[(i & 511) + ((j & 511) << 9)];
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(x - i),
    v = smooth(y - j);
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
const byte = (x) => Math.round(clamp(x, 0, 255));
async function save(name, data, n, q = 0.91) {
  const url = await page.evaluate(
    ({ s, n, q }) => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const ctx = c.getContext('2d'),
        a = new ImageData(n, n),
        buf = atob(s);
      for (let i = 0; i < buf.length; i++) a.data[i] = buf.charCodeAt(i);
      ctx.putImageData(a, 0, 0);
      return c.toDataURL('image/webp', q);
    },
    { s: data.toString('base64'), n, q }
  );
  fs.writeFileSync('public/textures/' + name + '.webp', Buffer.from(url.split(',')[1], 'base64'));
}
async function wood(name, n, base, kind) {
  const table = kind === 1,
    stone = kind === 2,
    bamboo = kind === 3;
  const data = Buffer.alloc(n * n * 4),
    height = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i / n,
        y = j / n,
        index = j * n + i,
        p = index * 4;
      const row = y * (table ? 7 : bamboo ? 28 : 1),
        plank = Math.floor(row),
        local = row - plank;
      const ax = x + plank * 17.3,
        ay = y + plank * 4.2;
      const a = noise(ax * 3, ay * 4),
        b = noise(ax * 7, ay * 9),
        e = noise(ax * 11, ay * 16);
      const scratch = noise(ax * 22, ay * 750),
        pore = noise(ax * 153, ay * 615);
      const tiny = rand() - 0.5;
      let z = ay + 0.026 * a + 0.007 * b + 0.002 * e;
      let knot = 0;
      if (!bamboo) {
        const kx = (x - 0.29 - 0.25 * Math.sin(plank * 531.7)) * 1.8,
          ky = (local - (table ? 0.54 : 0.71)) * (table ? 0.3 : 2.8);
        const rad = Math.sqrt(kx * kx + ky * ky);
        z += ((ky * 0.032) / (0.04 + rad * 10)) * Math.exp(-rad * 8);
        knot = -Math.exp(-rad * 70) * (0.24 + 0.14 * Math.sin(rad * 450));
      }
      const fine = noise(ax * 8, z * 440),
        grit = noise(ax * 28, z * 270);
      const lines = z * (table ? 173 : 68) + 0.8 * noise(ax * 2, z * 17) + 0.09 * grit;
      const stripe = Math.sin(tau * lines);
      const late = Math.pow(Math.max(0, stripe), 7) * (0.185 + 0.09 * noise(ax * 3, ay * 35));
      let g =
        0.116 * a +
        0.062 * b +
        0.036 * e +
        0.07 * scratch +
        0.077 * tiny +
        0.071 * pore +
        0.044 * grit +
        0.068 * fine -
        0.046 * stripe -
        late +
        knot;
      let h = grit * 0.02 + pore * 0.031 + fine * 0.04 + scratch * 0.012 + tiny * 0.017 - late * 0.22;
      if (table) {
        g +=
          0.1 * Math.sin(plank * 53) +
          0.085 * noise(ax * 7, ay * 35) +
          0.16 * fine +
          0.11 * tiny +
          0.12 * noise(ax * 85, z * 1200);
        g -= 0.56 * Math.exp(-Math.min(local, 1 - local) * 330);
        g += 0.19 * Math.exp(-Math.abs(local - 0.012) * 380);
      }
      if (bamboo) {
        g =
          0.022 * a +
          0.09 * Math.sin(plank * 932) +
          0.11 * noise(ax * 2, y * 520) +
          0.04 * tiny -
          0.34 * Math.exp(-Math.min(local, 1 - local) * 54);
        const joint = Math.abs(x - 0.25 - 0.19 * Math.sin(plank * 32) + 0.006 * e);
        g += 0.07 * Math.exp(-joint * 25) - 0.26 * Math.exp(-joint * 750);
      }
      if (stone) {
        const s = Math.abs(
          noise(x * 4 + a * 0.6 + e * 0.12, y * 4 + b * 0.45) + noise(x * 27, y * 32) * 0.13 + fine * 0.016
        );
        g =
          0.047 * a +
          0.048 * b +
          0.025 * e +
          0.029 * tiny -
          0.12 * Math.exp(-s * 8) -
          0.22 * Math.exp(-s * 55);
        h = tiny * 0.007 - 0.01 * Math.exp(-s * 45);
      }
      height[index] = h;
      for (let c = 0; c < 3; c++) data[p + c] = byte(base[c] * (1 + g * (1 + c * 0.16)));
      data[p + 3] = 255;
    }
  await save(name, data, n, table ? 0.94 : 0.93);
  if (kind === 0) {
    const get = (i, j) => height[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const index = j * n + i,
          p = index * 4;
        data[p] = byte(128 + (get(i - 1, j) - get(i + 1, j)) * 340);
        data[p + 1] = byte(128 + (get(i, j + 1) - get(i, j - 1)) * 340);
        data[p + 2] = 252;
        data[p + 3] = 255;
      }
    await save('oak-normal', data, n, 0.78);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const index = j * n + i,
          p = index * 4;
        data[p] = data[p + 1] = data[p + 2] = byte(165 + height[index] * 620 + noise(i / 200, j / 20) * 45);
      }
    await save('oak-rough', data, n, 0.68);
  }
}
await wood('oak', 1536, [227, 177, 118], 0);
await wood('table', 1920, [78, 44, 29], 1);
await wood('stone', 1024, [238, 235, 225], 2);
await wood('bamboo', 1024, [223, 191, 125], 3);
await browser.close();
