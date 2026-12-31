import * as T from 'three';
import { gear } from './Gear.ts';
import { bore } from '../maze/generate.ts';
import { H, W, polar, tau } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';
import type { Physics } from '../physics/World.ts';
import {
  batch,
  continuous,
  enamelBatch,
  cap,
  contactMap,
  cyl,
  mesh,
  place,
  roundedProfile,
  sheet,
  sweep,
  torus,
} from './Joinery.ts';
import type { Paint } from './Materials.ts';

export function buildTray(
  root: T.Group,
  sim: Physics,
  paint: Paint,
  low: boolean,
  local: T.Texture[],
  theme: number
) {
  const m = sim.maze,
    { outline } = m,
    { vertices, indices } = sim.surface;
  const body = new T.Group();
  // Laminated side, solid underside, stepped shoulder, recessed line and brass stringing.
  const band = (d: number, e: number, b: number, t: number, r: number, mat: T.Material) =>
    mesh(sweep(outline, roundedProfile(d, e, b, t, r), true), mat, body);
  band(-0.004, 0.025, -0.044, 0.002, 0.004, paint.rim);
  band(-0.002, 0.026, -0.039, -0.032, 0.0017, paint.rail);
  band(0.024, 0.0257, -0.029, -0.027, 0.00055, paint.gold);
  band(0.024, 0.0256, -0.009, -0.006, 0.00055, paint.dark);
  band(0.024, 0.026, -0.005, -0.003, 0.0006, paint.gold);
  band(-W / 2, 0.023, -0.002, 0.0315, 0.0038, paint.rail);
  band(
    0.0025,
    0.0167,
    0.0312,
    0.03185,
    0.00028,
    [2, 4, 7, 8, 9].includes(theme) ? paint.enamel : paint.rim
  );
  band(0.002, 0.0033, 0.0315, 0.0323, 0.00035, paint.bright);
  band(0.0165, 0.018, 0.0315, 0.0323, 0.00035, paint.bright);
  band(-0.0049, -0.0035, 0.024, 0.0258, 0.00044, paint.gold);
  const underside = new T.Shape(outline.map((p) => new T.Vector2(p.x, -p.z)));
  const bottom = mesh(new T.ShapeGeometry(underside).rotateX(-Math.PI / 2), paint.dark, body, 0, -0.04);
  bottom.receiveShadow = false;
  for (const x of [-0.12, 0.12])
    for (const z of [-0.12, 0.12]) cyl(body, paint.dark, 0.018, 0.01, -0.045, 16, x, z);
  const isCircle = m.kind <= 1;
  const screws = isCircle
    ? Array.from({ length: 8 }, (_, i) => polar(0.2975, (i * tau) / 8 + tau / 16))
    : outline
        .map((p, i) => {
          const prev = outline[(i + outline.length - 1) % outline.length],
            next = outline[(i + 1) % outline.length];
          const av = new T.Vector2(p.z - prev.z, prev.x - p.x).normalize();
          const bv = new T.Vector2(next.z - p.z, p.x - next.x).normalize();
          const f = 0.0095 / (1 + av.dot(bv));
          return { x: p.x + (av.x + bv.x) * f, z: p.z + (av.y + bv.y) * f };
        })
        .filter((_, i) => i % Math.max(1, Math.floor(outline.length / 8)) === 0);
  for (const [i, p] of screws.entries()) {
    const group = place(body, p, 0.032);
    if (theme === 5) gear(group, paint, 0.0095);
    cyl(group, paint.dark, 0.0056, 0.0008, 0, 20);
    torus(group, paint.gold, 0.0047, 0.00075, 0.0007, 20);
    cyl(group, paint.bright, 0.0043, 0.0018, 0.0007, 24);
    const slot = mesh(new T.BoxGeometry(0.0062, 0.0002, 0.0012), paint.dark, group, 0, 0.00165);
    slot.rotation.y = i * 1.42 + 0.3;
  }
  if (isCircle) {
    for (let i = 0; i < 96; i++) {
      if (Math.abs((i % 12) - 6) <= 1) continue;
      const p = polar(0.297, (i * tau) / 96);
      const o = mesh(
        new T.BoxGeometry(i % 3 ? 0.0025 : 0.005, 0.0004, 0.0009),
        i % 3 ? paint.dark : paint.gold,
        body,
        p.x,
        0.032,
        p.z
      );
      o.rotation.y = (-i * tau) / 96;
    }
  }
  const ends = new Set<string>();
  for (const line of continuous(m.walls)) {
    mesh(sweep(line, roundedProfile(-W / 2, W / 2, -0.0003, H, 0.0016)), paint.rail, body);
    for (const p of [line[0], line.at(-1)!]) {
      const id = Math.round(p.x * 1e5) + ',' + Math.round(p.z * 1e5);
      if (ends.has(id)) continue;
      ends.add(id);
      mesh(cap(p, low), paint.rail, body);
    }
  }
  for (const i of m.cuts) {
    const p = m.nodes[i],
      group = place(body, p);
    const r = bore(m, i);
    const g = new T.CylinderGeometry(r, r, 0.038, 36, 4, true);
    const attr = g.getAttribute('position'),
      colors = [];
    for (let j = 0; j < attr.count; j++) {
      const t = (attr.getY(j) + 0.019) / 0.038;
      colors.push(0.007 + 0.49 * t ** 8, 0.004 + 0.31 * t ** 8, 0.003 + 0.18 * t ** 8);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    mesh(g, paint.interior, group, 0, -0.019);
    cyl(group, paint.black, r + 0.0002, 0.002, -0.037, 32);
    torus(group, paint.rim, r + 0.0006, 0.001, -0.0001, 36);
  }
  batch(body);
  root.add(body);
  if (theme === 7 || theme === 8) {
    const glow = mesh(
      sweep(outline, roundedProfile(-0.0055, -0.0041, 0.018, 0.02, 0.00055), true),
      paint.enamel,
      root
    );
    glow.castShadow = false;
  }
  const base = mesh(sheet(vertices, indices), paint.floor, root);
  base.castShadow = false;
  const ao = contactMap(m, low, theme, sim.fields);
  local.push(ao);
  const layer = mesh(
    base.geometry,
    new T.MeshBasicMaterial({
      map: ao,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    root
  );
  layer.castShadow = layer.receiveShadow = false;
  layer.renderOrder = 1;
}
export function socket(root: T.Group, p: Point, paint: Paint, second = false) {
  const group = place(root, p);
  const mat = second ? paint.blue : paint.teal;
  cyl(group, mat, 0.0178, 0.002, -0.007);
  torus(group, paint.gold, 0.018, 0.003, 0.0018, 32);
  torus(group, paint.bright, 0.0188, 0.00095, 0.0045, 32);
  torus(group, mat, 0.0143, 0.0012, 0.0008, 32);
  // A small curved enamel pennant on a turned brass pin.
  const flag = place(group, { x: -0.009, z: -0.009 });
  cyl(flag, paint.gold, 0.00145, 0.043, 0.0215, 16);
  mesh(new T.SphereGeometry(0.0025, 16, 10), paint.bright, flag, 0, 0.044);
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.014, 0.004, 0.027, -0.008);
  shape.quadraticCurveTo(0.013, -0.011, 0, -0.017);
  shape.closePath();
  const pennant = mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 0.0015,
      bevelSize: 0.0005,
      bevelThickness: 0.0005,
      bevelSegments: 2,
    }),
    mat,
    flag,
    0,
    0.042
  );
  pennant.rotation.x = -0.64;
  const stripe = mesh(new T.BoxGeometry(0.0025, 0.014, 0.001), paint.cream, flag, 0.005, 0.035, 0.0072);
  stripe.rotation.x = -0.64;
  enamelBatch(flag, paint.inlay, true);
  enamelBatch(group, paint.inlay);
  return { group, flag };
}
export function star(root: T.Object3D, p: Point, paint: Paint, small: boolean) {
  const group = new T.Group();
  const r = small ? 0.012 : 0.018;
  const shape = new T.Shape();
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10 + Math.PI * 0.5,
      R = j % 2 ? r * 0.51 : r;
    shape[j ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R);
  }
  shape.closePath();
  const star = mesh(
    new T.ExtrudeGeometry(shape, {
      bevelEnabled: true,
      depth: 0.002,
      bevelSegments: 3,
      bevelSize: r * 0.104,
      bevelThickness: r * 0.15,
    }),
    paint.gem,
    group
  );
  star.rotation.x = -Math.PI / 2;
  const points = [];
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10 + Math.PI * 0.5,
      R = j % 2 ? r * 0.51 : r;
    points.push(new T.Vector3(Math.cos(a) * R, 0.002 + r * 0.15, -Math.sin(a) * R));
  }
  for (let j = 0; j < 10; j++) {
    const g = new T.BufferGeometry().setFromPoints([
      points[j],
      points[(j + 1) % 10],
      new T.Vector3(0, r * 0.53, 0),
    ]);
    g.computeVertexNormals();
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
    mesh(g, j % 2 === 1 ? paint.gem : paint.bright, group);
  }
  batch(group);
  group.position.set(p.x, 0.013, p.z);
  root.add(group);
  return group;
}
