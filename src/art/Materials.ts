import {polish} from './Jewels.ts';
import * as T from 'three';
import { rng, tau } from '../maze/math.ts';
const base = import.meta.env.BASE_URL;
export async function loadMaps(loaded: () => void) {
  const loader = new T.TextureLoader();
  const files = document.getElementById('local-maps');
  const bundled: Record<string, string> = files ? JSON.parse(files.textContent!) : {};
  const art: Record<string, HTMLImageElement> = {};
  const sprites = Promise.all(['oak-demo','polished','star-gold','socket'].map(async name=>{
    const image = new Image();
    image.src = bundled[name] ?? base + 'textures/' + name + '.webp';
    try { await image.decode(); art[name]=image; } catch { /* procedural paint stays available */ }
  }));
  const maps = await Promise.all(
    ['oak', 'oak-normal', 'oak-rough', 'bamboo', 'stone'].map(async (name, i) => {
      const t = await loader.loadAsync(bundled[name] ?? base + 'textures/' + name + '.webp');
      if (i === 0 || i > 2) t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.MirroredRepeatWrapping;
      t.anisotropy = 4;
      loaded();
      return t;
    })
  );
  const satin = canvasMap(256, (c) => {
    c.fillStyle = '#a8a8a8';
    c.fillRect(0, 0, 256, 256);
    const random = rng(1349);
    for (let i = 0; i < 620; i++) {
      const x = random() * 256,
        y = random() * 256;
      c.strokeStyle = i % 3 ? '#ffffff3d' : '#332b2b24';
      c.lineWidth = 0.4 + random() * 0.7;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + random() * 17, y + random() * 8 - 4);
      c.stroke();
    }
  });
  satin.colorSpace = T.NoColorSpace;
  await sprites;
  return { art, satin, oak: maps[0], normal: maps[1], rough: maps[2], bamboo: maps[3], stone: maps[4] };
}
export type Maps = Awaited<ReturnType<typeof loadMaps>>;
// Analytic studio panorama. The warm lower hemisphere suggests the oak
// tray, while separate narrow softboxes give steel distinct highlights.
export function studio(renderer: T.WebGLRenderer) {
  const w = 512,
    h = 256,
    buf = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = (i / w - 0.5) * tau,
        e = (j / h - 0.5) * Math.PI;
      const x = Math.cos(a) * Math.cos(e),
        y = Math.sin(e),
        z = Math.sin(a) * Math.cos(e);
      const k = (j * w + i) * 4;
      let rgb = y < -0.46 ? [0.45, 0.21, 0.088] : y < 0.11 ? [0.018, 0.012, 0.009] : [0.055, 0.08, 0.15];
      if (y < -0.46) {
        const t = 1 + 0.4 * Math.sin(a * 10 + y * 22) + 0.25 * Math.sin(a * 12 - y * 17);
        rgb = rgb.map((c) => c * t);
      }
      if (y > 0.11 && y < 0.69) rgb = rgb.map((c) => c * 0.22);
      if (y > 0.68) rgb = [0.52, 0.68, 0.86];
      if (x < -0.32 && x > -0.94 && y > 0.18 && y < 0.92 && z > -0.18) rgb = [7, 7.5, 8.5];
      if (z < -0.32 && y > 0.15 && y < 0.45) rgb = [6.5, 4.8, 3.1];
      if (x > 0.66 && z > -0.1 && z < 0.25 && y > -0.2) rgb = [4, 5.5, 7];
      if (y < -0.91) rgb = [0.15, 0.08, 0.025];
      buf.set([...rgb, 1], k);
    }
  const image = new T.DataTexture(buf, w, h, T.RGBAFormat, T.FloatType);
  image.mapping = T.EquirectangularReflectionMapping;
  image.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(image);
  image.dispose();
  pmrem.dispose();
  return target;
}

export const finishNames = [
  'Natural',
  'Walnut',
  'Bamboo',
  'Carrara',
  'Frost',
  'Brass',
  'Jade',
  'Circuit',
  'Starlight',
  'Royal',
];
export const skins = [
  'Classic Steel',
  'Polished Gold',
  'Black Chrome',
  'Copper',
  'Ruby Glass',
  'Emerald Glass',
  'Sapphire Glass',
  'Ceramic White',
  'Galaxy',
  'Holographic Pearl', 'Diamond', 'Lava', 'Crystal', 'Aurora',
];
export const colors = [
  0xe2edff, 0xffb631, 0x313946, 0xde7841, 0xcf122a, 0x0bba7d, 0x184be8, 0xfff4df, 0x4539b7, 0xfbe9ff, 0xa6efff, 0xff480a, 0x2efabd, 0x74ffdb,
];
export const finishes = [
  // floor tint, rails, rim, accent
  [0xffecda, 0xd99053, 0x8c4627, 0x146a68],
  [0xb77355, 0xd18c58, 0x753925, 0xb9884b],
  [0xf8eeb6, 0xb9b575, 0x6b854c, 0x388558],
  [0xfff9f2, 0xeae2cb, 0xaaa695, 0xcc9035],
  [0xbdeeff, 0x72b8ff, 0x4586b4, 0xbeeefd],
  [0xa56440, 0xdd9644, 0x743e21, 0xeaa741],
  [0xa69e76, 0x88a58d, 0x5e654f, 0x1c8569],
  [0x32344d, 0x58638b, 0x21202f, 0x08e7de],
  [0x26204a, 0x7466ac, 0x211343, 0xa179ff],
  [0xebb080, 0xd5944d, 0x583329, 0xf1b450],
];
export const standard = (color: number, metalness = 0, roughness = 0.56) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
export function makeMaterials(maps: Maps, theme: number, skin: number, low: boolean) {
  const [floor, rail, rim, accent] = finishes[theme];
  const stone = [3, 4, 6, 7, 8].includes(theme);
  const surface = stone ? maps.stone : theme === 2 ? maps.bamboo : maps.oak;
  const grain = (color: number, top = false) => {
    const material = new T.MeshPhysicalMaterial({
      color,
      map: surface,
      normalMap: low ? null : maps.normal,
      roughnessMap: low ? null : maps.rough,
      normalScale: new T.Vector2(1, 1).multiplyScalar(stone ? 0.12 : top ? 0.36 : 0.52),
      clearcoat: theme === 4 ? 0.7 : theme === 3 ? 0.29 : 0,
      clearcoatRoughness: 0.18,
      roughness: theme === 4 ? 0.27 : top ? 0.82 : 0.65,
      metalness: theme === 5 && !top ? 0.64 : stone ? 0.11 : 0,
    });
    return material;
  };
  const gold = standard(0xfdb54c, 0.75, 0.25),
    dark = standard(0x291307, 0.12, 0.74);
  const enamel = standard(accent, 0.35, 0.29);
  if (theme >= 7 && theme <= 8) {
    enamel.emissive.setHex(accent);
    enamel.emissiveIntensity = 0.76;
  }
  const ball = new T.MeshPhysicalMaterial({
    color: colors[skin],
    metalness: skin <= 3 ? 0.99 : skin === 8 ? 0.68 : 0.19,
    roughness: skin === 7 ? 0.27 : skin <= 3 ? 0.205 : 0.135,
    roughnessMap: skin <= 3 ? maps.satin : null,
    envMapIntensity: skin <= 3 ? 1.85 : 1,
    clearcoat: skin < 4 ? 0.08 : 0.8,
    iridescence: skin === 9 ? 1 : skin === 8 ? 0.65 : 0,
    sheen: skin === 9 ? 0.5 : 0,
  });
  if (skin >= 4 && skin <= 6) {
    ball.transparent = true;
    ball.opacity = 0.9;
    ball.ior = 1.8;
    ball.specularIntensity = 1;
  }
  polish(ball,skin);
  if (skin === 9) {
    ball.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 float wave = sin(normalize(vViewPosition).x*50.0+vNormal.y*16.0+sin(vNormal.x*11.0));
 diffuseColor.rgb += vec3(0.06,0.12,0.19)*wave;
 float speck=fract(sin(dot(floor(vNormal.xy*180.),vec2(12.9898,78.233)))*43758.5453);
 diffuseColor.rgb+=vec3(1.)*step(.994,speck);`
      );
    };
  }
  const gem = standard(0xffa300, 0.54, 0.3);
  gem.emissive.setHex(0xff9400);
  gem.emissiveIntensity = 0.32;
  return {
    inlay: new T.MeshStandardMaterial({ metalness: 0.42, roughness: 0.34, vertexColors: true }),
    floor: grain(floor, true),
    rail: grain(rail),
    rim: grain(rim),
    edge: grain(0xffde99),
    dark,
    gold,
    bright: standard(0xffcd40, 0.54, 0.29),
    black: standard(0x100907, 0, 0.97),
    enamel,
    ball,
    gem,
    teal: standard(0x10ae93, 0.2, 0.32),
    cream: standard(0xfff2cc, 0.14, 0.42),
    red: standard(0xd74b2b, 0.22, 0.41),
    blue: standard(0x35abdb, 0.28, 0.32),
    interior: new T.MeshStandardMaterial({
      map: surface,
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.86,
    }),
  };
}
export type Paint = ReturnType<typeof makeMaterials>;
export function canvasMap(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function blob() {
  return canvasMap(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(21,7,2,.96)');
    g.addColorStop(0.38, 'rgba(25,8,2,.71)');
    g.addColorStop(0.7, 'rgba(42,11,3,.22)');
    g.addColorStop(1, 'rgba(47,12,3,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
