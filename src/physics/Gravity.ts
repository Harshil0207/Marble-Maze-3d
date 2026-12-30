import { Quaternion, Vector3 } from 'three';
import { clamp } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';

export class Gravity {
  rotation = new Quaternion();
  local = new Vector3(0, -9.81, 0);
  private axis = new Vector3();
  private target = new Quaternion();
  private inverse = new Quaternion();
  update(input: Point, dt: number, limit = 14) {
    const length = Math.hypot(input.x, input.z);
    const angle = (clamp((length - 0.055) / 0.945) * limit * Math.PI) / 180;
    if (length > 0.055)
      this.target.setFromAxisAngle(this.axis.set(input.z, 0, -input.x).normalize(), angle);
    else this.target.identity();
    this.rotation.slerp(this.target, 1 - Math.exp(-dt * 13));
    this.local.set(0, -9.81, 0).applyQuaternion(this.inverse.copy(this.rotation).invert());
  }
  reset() {
    this.rotation.identity();
    this.local.set(0, -9.81, 0);
  }
}
