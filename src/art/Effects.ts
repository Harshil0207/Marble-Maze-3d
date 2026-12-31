import {hue} from './Jewels.ts';
import * as T from 'three';
import { polar } from '../maze/math.ts';
import type { Physics } from '../physics/World.ts';
import { hintPath } from '../maze/generate.ts';
import { torus } from './Joinery.ts';

const white = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false });
export class Effects {
  sim: Physics;
  root = new T.Group();
  dots = new T.InstancedMesh(new T.SphereGeometry(0.0027, 10, 8), white(0xffdf54), 24);
  halo: T.Mesh;
  failure: T.Mesh;
  sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.0038), white(0xffffff), 56);
  tail = new T.InstancedMesh(new T.SphereGeometry(0.0026, 8, 6), white(0xffdf82), 15);
  trail = 0;
  burst = 0;
  finish = 0;
  hint = 0;
  flash = 0;
  sparkle = 0;
  private updateHint = 0;
  private eventAt = { x: 0, z: 0 };
  private obj = new T.Object3D();
  private color = new T.Color();
  private history = Array.from({ length: 15 }, () => new T.Vector3());
  private historyDt = 0;
  private limit = 56;
  constructor(parent: T.Group, sim: Physics, quality: number) {
    this.sim = sim;
    parent.add(this.root);
    this.root.add(this.sparks, this.dots, this.tail);
    for (const obj of [this.sparks, this.dots, this.tail]) {
      obj.frustumCulled = false;
      obj.count = 0;
    }
    this.halo = torus(this.root, white(0xffcc40), 0.021, 0.0015, 0.006);
    this.failure = torus(this.root, white(0xff4e37), 0.019, 0.0019, 0.002);
    this.halo.visible = this.failure.visible = false;
    this.limit = quality ? 56 : 18;
  }
  showHint() {
    this.hint = 6;
    this.updateHint = 0;
  }
  fail(i: number) {
    const p = this.sim.maze.nodes[i];
    if (!p) return;
    this.flash = 0.52;
    this.failure.position.set(p.x, 0.002, p.z);
  }
  celebrate(i: number, win: boolean) {
    if (win) this.finish = 0.001;
    this.sparkle = win ? 0.91 : 0.43;
    this.eventAt = this.sim.maze.nodes[i];
    this.sparks.count = win ? this.limit : 12;
    const colors = [
      [0xffc11c, 0xffffbb, 0xffed8f],
      [0xff7664, 0xffb49b, 0xfff1d1],
      [0x3efcaf, 0x70bcff, 0xc39dff],
    ][this.burst];
    for (let i = 0; i < this.sparks.count; i++) this.sparks.setColorAt(i, this.color.setHex(colors[i % 3]));
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
  }
  update(dt: number, reduced: boolean, body: T.Mesh) {
    const sim = this.sim,
      m = sim.maze,
      o = this.obj;
    this.hint -= dt;
    this.updateHint -= dt;
    if (this.hint > 0 && this.updateHint <= 0) {
      this.updateHint = 0.24;
      const b = sim.balls.find((b) => !b.docked);
      const path =
        b && b.down <= 0
          ? hintPath(
              m,
              b.current,
              b.goal,
              b.goal === m.goal ? sim.needed : [],
              [
                ...(sim.rotorDepth < 0.81 && m.rotor >= 0 ? [m.rotor] : []),
                ...(sim.bridgeDepth > 0.1 && m.bridge >= 0 ? [m.bridge] : []),
                ...(sim.locked ? [m.goal] : []),
              ],
              [m.magnet, ...m.portals]
            )
          : [];
      this.dots.count = path.length;
      path.forEach((p, i) => {
        o.position.set(p.x, 0.004, p.z);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(1 - i * 0.018);
        o.updateMatrix();
        this.dots.setMatrixAt(i, o.matrix);
      });
      this.dots.instanceMatrix.needsUpdate = true;
    }
    if (this.hint <= 0) this.dots.count = 0;
    this.flash -= dt;
    this.failure.visible = this.flash > 0;
    if (this.finish) {
      this.finish += dt;
      this.halo.visible = true;
      this.halo.position.set(m.nodes[m.goal].x, 0.008, m.nodes[m.goal].z);
      this.halo.scale.setScalar(1 + (reduced ? 0 : Math.sin(Math.min(1, this.finish) * Math.PI) * 0.68));
    }
    this.sparkle -= dt;
    if (this.sparkle <= 0 || reduced) this.sparks.count = 0;
    if (this.sparks.count) {
      const t = 1 - this.sparkle / (this.finish ? 0.91 : 0.43);
      for (let i = 0; i < this.sparks.count; i++) {
        const p = polar(t * (this.finish ? 0.13 : 0.038) * (0.4 + (i % 6) * 0.16), i * 2.39996);
        o.position.set(
          this.eventAt.x + p.x,
          0.019 + Math.sin(t * Math.PI) * (0.03 + 0.013 * (i % 7)),
          this.eventAt.z + p.z
        );
        o.rotation.set(i, t * 6, i + t * 11);
        o.scale.set(1 - t, 2 * (1 - t), 1 - t);
        o.updateMatrix();
        this.sparks.setMatrixAt(i, o.matrix);
      }
      this.sparks.instanceMatrix.needsUpdate = true;
    }
    if (this.trail && !reduced) {
      this.historyDt += dt;
      if (this.historyDt > 0.032) {
        this.historyDt = 0;
        this.history.unshift(this.history.pop()!.copy(body.position));
        if(this.trail===6)this.tail.material.color.setHSL(.54+.09*Math.sin(performance.now()*.006),.98,.71);
        else if(this.trail>=10)this.tail.material.color.setHSL((hue[this.trail-10]+12*Math.sin(performance.now()*.004))/360,.96,.65);
        else if(this.trail===4)this.tail.material.color.setHSL((performance.now()/4200)%1,.86,.69);
        else this.tail.material.color.setHex(this.trail === 1 ? 0xffb739 : this.trail===3?0xcf78ff:0x2ff5cb);
        this.tail.count = 0;
        for (let i = 0; i < this.history.length; i++) {
          const p = this.history[i];
          if (!p.y || p.distanceTo(body.position) > 0.14) continue;
          o.position.copy(p);
          o.position.y = 0.003;
          o.scale.setScalar(1 - i / 15);
          o.updateMatrix();
          this.tail.setMatrixAt(this.tail.count++, o.matrix);
        }
        this.tail.instanceMatrix.needsUpdate = true;
      }
    } else this.tail.count = 0;
  }
}
