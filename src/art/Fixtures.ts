import * as T from 'three';
import { gear } from './Gear.ts';
import { enamelBatch, place, mesh, torus, cyl } from './Joinery.ts';
import type { Paint } from './Materials.ts';
import { dist, polar, tau } from '../maze/math.ts';
import type { Physics } from '../physics/World.ts';

export class Fixtures {
  sim: Physics;
  group = new T.Group();
  devices: { root: T.Group; phys: NonNullable<Physics['rotor']> }[] = [];
  key?: T.Group;
  checkpoint?: T.Mesh;
  switches: T.Mesh[] = [];
  rotor?: T.Mesh;
  bridge?: T.Mesh;
  portals: T.Group[] = [];
  secret?: { plate: T.Group; mark: T.Group };
  paint: Paint;
  constructor(parent: T.Group, sim: Physics, p: Paint) {
    this.sim = sim;
    this.paint = p;
    parent.add(this.group);
    const m = sim.maze;
    const at = (id: number, y = 0.0008) => place(this.group, m.nodes[id], y);
    if (m.key >= 0) {
      const o = (this.key = at(m.key, 0.009));
      torus(o, p.bright, 0.006, 0.0025, 0, 20, -0.006);
      mesh(new T.BoxGeometry(0.015, 0.003, 0.0035), p.bright, o, 0.008);
      mesh(new T.BoxGeometry(0.0035, 0.003, 0.006), p.gold, o, 0.013, 0, 0.003);
      mesh(new T.BoxGeometry(0.0025, 0.003, 0.005), p.gold, o, 0.008, 0, 0.002);
      o.rotation.y = 0.72;
      enamelBatch(o, p.inlay, true);
    }
    for (const id of m.switches) {
      const g = at(id);
      cyl(g, p.dark, 0.015, 0.001, 0);
      const plate = cyl(g, p.red, 0.012, 0.003, 0.001);
      this.switches.push(plate);
      torus(g, p.cream, 0.007, 0.001, 0.003, 24);
      enamelBatch(g, p.inlay, false, [plate]);
      plate.castShadow = false;
      if (m.w === 6 && m.level > 305) {
        const mark = at(id);
        for (const r of [0.008, 0.013]) {
          const rune = torus(mark, p.rim, r, 0.0012, 0.0005, 4);
          rune.castShadow = false;
        }
        enamelBatch(mark, p.inlay);
        this.secret = { plate: g, mark };
        g.visible = false;
      }
    }
    if (m.checkpoint >= 0) {
      const g = at(m.checkpoint);
      cyl(g, p.dark, 0.014, 0.001, 0);
      this.checkpoint = cyl(g, p.blue, 0.012, 0.001, 0.0006);
      for (const side of [-1, 1]) {
        const t = mesh(
          new T.BoxGeometry(side < 0 ? 0.007 : 0.012, 0.001, 0.0025),
          p.cream,
          g,
          0.003 * side,
          0.0017,
          side < 0 ? 0.001 : 0
        );
        t.rotation.y = side * 0.77;
      }
      enamelBatch(g, p.inlay, false, [this.checkpoint]);
      this.checkpoint.castShadow = false;
    }
    if (sim.gate) {
      const root = at(m.goal);
      cyl(root, p.dark, 0.018, 0.026, 0);
      cyl(root, p.rim, 0.017, 0.002, 0.013);
      torus(root, p.gold, 0.016, 0.001, 0.014);
      const lock = sim.vault ? p.teal : m.key >= 0 ? p.bright : p.red;
      if(sim.vault)for(let i=0;i<3;i++){
        const a=i*Math.PI*2/3;
        cyl(root,p.gold,.002,.001,.015,10,.012*Math.sin(a),.012*Math.cos(a));
      }
      mesh(new T.BoxGeometry(0.013, 0.0018, 0.011), lock, root, 0, 0.014, 0.003);
      torus(root, lock, 0.0048, 0.0015, 0.014, 22, 0, -0.003);
      cyl(root, p.dark, 0.002, 0.001, 0.0153, 12, 0, 0.003);
      enamelBatch(root, p.inlay, true);
      this.devices.push({ root, phys: sim.gate });
    }
    if (sim.rotor) {
      const root = at(m.rotor);
      this.rotor = mesh(new T.BoxGeometry(0.034, 0.022, 0.0076), p.red, root);
      for (let i = -2; i <= 2; i++)
        mesh(new T.BoxGeometry(0.003, 0.00045, 0.0077), p.cream, root, i * 0.006, 0.011).rotation.y = 0.46;
      cyl(root, p.gold, 0.005, 0.023, 0);
      if (m.w === 5 || m.w === 9) gear(place(root, { x: 0, z: 0 }, 0.012), p, 0.008);
      cyl(root, p.dark, 0.0025, 0.001, 0.012);
      enamelBatch(root, p.inlay, true, [this.rotor]);
      this.devices.push({ root, phys: sim.rotor });
    }
    if (sim.bridge && m.w === 8) {
      const root = at(m.bridge);
      cyl(root, p.dark, 0.0178, 0.006, 0);
      torus(root, p.enamel, 0.016, 0.001, 0.003, 24);
      torus(root, p.blue, 0.011, 0.0008, 0.003, 6);
      cyl(root, p.bright, 0.0025, 0.001, 0.003, 10);
      enamelBatch(root, p.inlay);
      this.devices.push({ root, phys: sim.bridge });
    } else if (sim.bridge) {
      const root = at(m.bridge);
      this.bridge = cyl(root, p.rim, 0.0178, 0.005, 0);
      for (let i = -2; i <= 2; i++) {
        mesh(
          new T.BoxGeometry(Math.sqrt(0.017 ** 2 - (i * 0.006) ** 2) * 2, 0.001, 0.0054),
          i % 2 ? p.edge : p.rail,
          root,
          0,
          0.0027,
          i * 0.006
        );
      }
      torus(root, p.gold, 0.0168, 0.001, 0.003);
      for (const side of [-1, 1])
        mesh(
          new T.BoxGeometry(0.005, 0.0006, 0.0017),
          p.dark,
          root,
          0.004,
          0.0035,
          side * 0.0015
        ).rotation.y = side * 0.7;
      this.devices.push({ root, phys: sim.bridge });
    }
    for (const i of m.portals) {
      const g = at(i);
      cyl(g, p.dark, 0.016, 0.001, 0);
      for (let j = 0; j < 3; j++) torus(g, j % 2 ? p.bright : p.blue, 0.005 * (j + 1), 0.0014, 0.001, 24);
      for (let j = 0; j < 4; j++) {
        const a = polar(0.013, (tau * j) / 4);
        cyl(g, p.cream, 0.002, 0.003, 0.002, 12, a.x, a.z);
      }
      enamelBatch(g, p.inlay);
      this.portals.push(g);
    }
    if (m.magnet >= 0) {
      const g = at(m.magnet);
      torus(g, p.blue, 0.014, 0.001, 0.001);
      for (let j = 0; j < 4; j++) {
        const a = polar(0.009, (tau * j) / 4);
        const arrow = mesh(new T.ConeGeometry(0.0036, 0.008, 3), p.blue, g, a.x, 0.001, a.z);
        arrow.rotation.z = Math.PI / 2;
        arrow.rotation.y = (m.level % 2 ? 0 : Math.PI) - (tau * j) / 4;
      }
      enamelBatch(g, p.inlay);
    }
  }
  reveal() {
    if (!this.secret) return;
    this.secret.mark.visible = false;
    this.secret.plate.visible = true;
  }
  update(time: number, reduced: boolean) {
    const sim = this.sim,
      m = sim.maze,
      p = this.paint;
    if (
      this.secret?.mark.visible &&
      (sim.switches.has(m.switches[0]) ||
        sim.balls.some((b) => dist(b.current, m.nodes[m.switches[0]]) < 0.078))
    )
      this.reveal();
    if (this.key) {
      this.key.visible = !sim.hasKey;
      if (!reduced) this.key.position.y = 0.01 + 0.002 * Math.sin(time * 3);
    }
    if (this.checkpoint)
      this.checkpoint.material = sim.balls.some((b) => b.respawn === m.checkpoint) ? p.teal : p.blue;
    this.switches.forEach((o, i) => {
      if (sim.switches.has(m.switches[i])) {
        o.material = p.teal;
        o.position.y = 0;
      }
    });
    for (const { root, phys } of this.devices) {
      root.position.copy(phys.translation());
      root.quaternion.copy(phys.rotation());
    }
    if (this.rotor) this.rotor.material = sim.rotorDepth > 0.72 ? p.teal : p.red;
    if (this.bridge) {
      const warning = sim.bridgeClock > 0;
      this.bridge.parent!.children.at(-3)!.visible = !warning || reduced || Math.sin(time * 21) > 0;
      this.bridge.parent!.children.slice(1, 6).forEach((slat, i) => {
        (slat as T.Mesh).material = warning ? p.red : i % 2 ? p.rail : p.edge;
      });
    }
    if (!reduced) for (const portal of this.portals) portal.rotation.y = time * 2;
  }
}
