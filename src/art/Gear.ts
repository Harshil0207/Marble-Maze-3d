import * as T from 'three';
import type { Paint } from './Materials.ts';
import { mesh, torus } from './Joinery.ts';
import { polar, tau } from '../maze/math.ts';
// A rigid toothed wheel with a recessed central bore.
export function gear(parent: T.Object3D, p: Paint, r: number) {
  const shape = new T.Shape();
  for (let i = 0; i < 48; i++) {
    const v = polar(i % 4 < 2 ? r : r * 0.79, (tau * i) / 48);
    shape[i ? 'lineTo' : 'moveTo'](v.x, v.z);
  }
  shape.closePath();
  const bore = new T.Path();
  bore.absarc(0, 0, r * 0.35, 0, tau, true);
  shape.holes.push(bore);
  const wheel = mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 0.001,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelThickness: 0.0003,
      bevelSize: 0.0003,
    }),
    p.gold,
    parent
  );
  wheel.rotation.x = -Math.PI / 2;
  torus(parent, p.bright, r * 0.49, 0.00056, 0.001, 24);
  return wheel;
}
