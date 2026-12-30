import { PerspectiveCamera, Vector3, Quaternion } from 'three';
import { generate } from '../src/maze/generate.ts';
import { tau } from '../src/maze/math.ts';
for (const n of [1, 9, 8, 24, 26, 27, 20]) {
  const m = generate(n),
    grid = m.kind === 2 || m.kind >= 5;
  let bound = 0,
    where;
  for (const cameraAngle of [0.31, 0.008])
    for (const aspect of [1, 1.1, 1.3, 1.34, 2.2, 3.3, 0.7, 0.45])
      for (let j = 0; j < 16; j++) {
        const angle = (18 * Math.PI) / 180,
          axis = new Vector3(Math.sin((tau * j) / 16), 0, Math.cos((tau * j) / 16)),
          q = new Quaternion().setFromAxisAngle(axis, angle);
        const cam = new PerspectiveCamera(32, aspect, 0.02, 5);
        const d =
          (0.628 * (grid ? 1.15 : 1.07)) /
          Math.min(m.kind === 6 ? 1.34 : m.kind === 5 ? 1.1 : 1, aspect) /
          (2 * Math.tan((16 * Math.PI) / 180));
        cam.position.set(0, d * Math.cos(cameraAngle), d * Math.sin(cameraAngle) + 0.004);
        cam.lookAt(0, 0, 0.004);
        cam.updateMatrixWorld();
        for (const { x, z } of m.outline)
          for (const y of [0.034, -0.044]) {
            const p = new Vector3(x + Math.sign(x) * 0.026, y, z + Math.sign(z) * 0.026)
              .applyQuaternion(q)
              .project(cam);
            const value = Math.max(Math.abs(p.x), Math.abs(p.y));
            if (value > bound) {
              bound = value;
              where = [cameraAngle, aspect, j];
            }
          }
      }
  console.log(n, m.kind, bound, where);
  if (bound > 1) throw Error('Board exceeds frame in ' + n);
}
