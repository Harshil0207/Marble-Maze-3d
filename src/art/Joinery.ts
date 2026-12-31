import * as T from 'three';
import {drawFields} from './Habitat.ts';
import type {Field} from '../maze/worldRules.ts';
import { detail } from './WorldDetail.ts';
import { bore } from '../maze/generate.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dist, H, W } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';
import type { Maze } from '../maze/generate.ts';
import { canvasMap } from './Materials.ts';
export type Profile = [number, number][];
export const mesh = (geo: T.BufferGeometry, mat: T.Material, parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  obj.castShadow = true;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
};
export function place(parent: T.Object3D, p: Point, y = 0) {
  const obj = new T.Group();
  obj.position.set(p.x, y, p.z);
  parent.add(obj);
  return obj;
}
export function cyl(
  parent: T.Object3D,
  mat: T.Material,
  r: number,
  h: number,
  y: number,
  n = 40,
  x = 0,
  z = 0
) {
  return mesh(new T.CylinderGeometry(r, r, h, n), mat, parent, x, y, z);
}
export function torus(
  parent: T.Object3D,
  mat: T.Material,
  r: number,
  t: number,
  y: number,
  n = 48,
  x = 0,
  z = 0
) {
  const o = mesh(new T.TorusGeometry(r, t, 8, n), mat, parent, x, y, z);
  o.rotation.x = -Math.PI / 2;
  return o;
}
// Offset the profile by the bisector, preserving its true width on each face.
// One vertex strip per section keeps the highlights continuous across curves.
export function sweep(line: Point[], profile: Profile, closed = false) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  let s = 0;
  const p = profile.length,
    n = line.length;
  for (let i = 0; i < (closed ? n + 1 : n); i++) {
    const a = line[(i + n - 1) % n],
      b = line[i % n],
      c = line[(i + 1) % n];
    if (i) s += dist(a, b);
    const norm = (a: Point, b: Point) => ({ x: (b.z - a.z) / dist(a, b), z: (a.x - b.x) / dist(a, b) });
    const u = !closed && !i ? norm(b, c) : norm(a, b),
      v = !closed && i === n - 1 ? norm(a, b) : norm(b, c);
    const f = 1 / (1 + u.x * v.x + u.z * v.z);
    let t = 0;
    for (let j = 0; j < p; j++) {
      const [d, y] = profile[j],
        k = i * p + j;
      if (j) t += Math.hypot(profile[j - 1][0] - d, profile[j - 1][1] - y);
      pos.push(b.x + d * (u.x + v.x) * f, y, b.z + d * (u.z + v.z) * f);
      uv.push(0.28 + 0.77 * b.x + 0.32 * b.z + 0.54 * s, 0.45 + 0.54 * b.z + 1.72 * t);
      if (i && j) indices.push(k - p - 1, k - 1, k, k - p - 1, k, k - p);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function roundedProfile(left: number, right: number, base: number, top: number, r: number): Profile {
  return [
    [left, base],
    [left, top - r],
    ...[1, 2, 3, 4].map(
      (i) =>
        [left + r - r * Math.cos((i * Math.PI) / 8), top - r + r * Math.sin((i * Math.PI) / 8)] as [
          number,
          number
        ]
    ),
    ...[4, 3, 2, 1, 0].map(
      (i) =>
        [right - r + r * Math.cos((i * Math.PI) / 8), top - r + r * Math.sin((i * Math.PI) / 8)] as [
          number,
          number
        ]
    ),
    [right, base],
  ];
}
export function cap(p: Point, low: boolean) {
  const section = roundedProfile(-W / 2, W / 2, -0.0003, H, 0.0016)
    .slice(6)
    .reverse()
    .map(([r, y]) => new T.Vector2(r, y));
  section.push(new T.Vector2(0, H));
  const g = new T.LatheGeometry(section, low ? 8 : 12);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 0.035 + p.x + 0.5, uv.getY(i) * 0.05 + p.z + 0.5);
  return g.translate(p.x, 0, p.z);
}
// Combine static components into one draw per finish; device meshes stay independent.
export function batch(root: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const g = obj.geometry as T.BufferGeometry;
    if (!batches.has(obj.material)) batches.set(obj.material, []);
    const geo = g.index ? g.toNonIndexed() : g.clone();
    geo.applyMatrix4(obj.matrixWorld);
    batches.get(obj.material)!.push(geo);
    g.dispose();
  });
  root.clear();
  for (const [mat, geos] of batches) {
    const merged = mergeGeometries(geos, false);
    if (!merged) throw Error('Incompatible static geometry');
    mesh(merged, mat, root);
    for (const g of geos) g.dispose();
  }
}
export function sheet(vertices: Float32Array, indices: Uint32Array) {
  const g = new T.BufferGeometry();
  const uv = [];
  for (let k = 0; k < vertices.length; k += 3)
    uv.push(0.5 + vertices[k] / 0.66, 0.5 - vertices[k + 2] / 0.66);
  g.setAttribute('position', new T.BufferAttribute(vertices, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
}
export function contactMap(m: Maze, low: boolean, theme: number, pads:Field[]) {
  const n = low ? 512 : 1024,
    k = n / 0.66;
  return canvasMap(n, (c) => {
    detail(c, m, n, theme);
    if(pads.length){
      c.save();c.translate(n/2,n/2);c.scale(k,k);
      drawFields(c,m.w,pads);c.restore();
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const line = (points: Point[]) => {
      points.forEach(({ x, z }, i) => c[i ? 'lineTo' : 'moveTo'](n / 2 + x * k, n / 2 + z * k));
    };
    c.beginPath();
    m.bounds.forEach(line);
    for (const [width, alpha] of [
      [0.036, 0.035],
      [0.027, 0.05],
      [0.021, 0.07],
      [0.016, 0.13],
      [0.013, 0.18],
      [0.011, 0.24],
    ]) {
      c.lineWidth = width * k;
      c.strokeStyle = 'rgba(44,13,3,' + alpha + ')';
      c.stroke();
    }
    for (const i of m.cuts) {
      const { x, z } = m.nodes[i],
        cx = n / 2 + x * k,
        cy = n / 2 + z * k;
      const r = bore(m, i);
      const g = c.createRadialGradient(cx, cy, (r - 0.001) * k, cx, cy, (r + 0.006) * k);
      g.addColorStop(0, 'rgba(49,12,1,.64)');
      g.addColorStop(0.46, 'rgba(55,16,0,.12)');
      g.addColorStop(1, 'rgba(30,8,0,0)');
      c.fillStyle = g;
      c.fillRect(cx - 0.025 * k, cy - 0.025 * k, 0.05 * k, 0.05 * k);
    }
  });
}
export function tableShadow(m: Maze) {
  return canvasMap(512, (c) => {
    c.translate(256, 256);
    c.scale(520, 520);
    for (const [blur, opacity, dx, dz] of [
      [31, 0.34, 0.011, 0.035],
      [12, 0.46, 0.004, 0.017],
      [5, 0.72, 0, 0.007],
    ]) {
      c.beginPath();
      m.outline.forEach(({ x, z }, i) => c[i ? 'lineTo' : 'moveTo'](x + dx, z + dz));
      c.closePath();
      c.lineJoin = 'round';
      c.lineWidth = 0.041;
      c.fillStyle = c.strokeStyle = 'rgba(12,4,1,' + opacity + ')';
      c.shadowBlur = blur;
      c.shadowColor = 'rgba(12,3,0,.76)';
      c.stroke();
      c.fill();
    }
  });
}
export function disposeTree(root: T.Object3D) {
  const geos = new Set<T.BufferGeometry>(),
    mats = new Set<T.Material>();
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose();
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite) {
      if (!(o instanceof T.Sprite)) geos.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : [o.material];
      list.forEach((m) => mats.add(m));
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  root.removeFromParent();
}

// Small enamel pieces can share shading while preserving each face colour.
// The composed group's local transform is retained for kinematic motion.
export function enamelBatch(
  root: T.Group,
  material: T.Material,
  casts = false,
  exclude: T.Object3D[] = []
) {
  const geos: T.BufferGeometry[] = [];
  for (const child of [...root.children]) {
    if (!(child instanceof T.Mesh) || exclude.includes(child)) continue;
    const src = child.geometry as T.BufferGeometry;
    child.updateMatrix();
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(child.matrix);
    const count = g.getAttribute('position').count,
      tints = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) child.material.color.toArray(tints, i * 3);
    g.setAttribute('color', new T.BufferAttribute(tints, 3));
    g.deleteAttribute('uv');
    geos.push(g);
    src.dispose();
    child.removeFromParent();
  }
  if (!geos.length) return;
  const obj = mesh(mergeGeometries(geos), material, root);
  obj.castShadow = casts;
  geos.forEach((g) => g.dispose());
}
// Join chains only along tangents. Junctions at unrelated angles retain
// separate end caps, and Rapier still sees the exact same line segments.
export function continuous(lines: Point[][]) {
  const pending = lines.slice(),
    out: Point[][] = [];
  const tangent = (a: Point, b: Point, c: Point) =>
    ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (dist(a, b) * dist(b, c)) > 0.982;
  while (pending.length) {
    let line = pending.pop()!;
    for (let side = 0; side < 2; side++) {
      while (true) {
        const a = line.at(-2)!,
          b = line.at(-1)!;
        const next = pending.findIndex(
          (other) =>
            (dist(other[0], b) < 1e-6 && tangent(a, b, other[1])) ||
            (dist(other.at(-1)!, b) < 1e-6 && tangent(a, b, other.at(-2)!))
        );
        if (next < 0) break;
        const part = pending.splice(next, 1)[0];
        line = line.concat((dist(part[0], b) < 1e-6 ? part : [...part].reverse()).slice(1));
      }
      line = [...line].reverse();
    }
    out.push(line);
  }
  return out;
}
