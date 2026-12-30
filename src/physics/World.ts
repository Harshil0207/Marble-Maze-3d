import R from '@dimforge/rapier3d-compat';
import { Vector3, Quaternion } from 'three';
import { Gravity } from './Gravity.ts';
import { H, W, clamp, dist } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';
import type { Maze } from '../maze/generate.ts';
import { floorMesh } from '../maze/floor.ts';

const Marble = 1,
  Floor = 2,
  Wall = 4,
  Device = 8,
  Pickup = 16,
  Socket = 32,
  Trap = 64;
const groups = (membership: number, filter = Marble) => (membership << 16) | filter;
const pos = (p: Point, y: number) => ({ x: p.x, z: p.z, y });
const yaw = (angle: number) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });
const zero = { x: 0, y: 0, z: 0 };
export type EventType =
  | 'fall'
  | 'spawn'
  | 'star'
  | 'key'
  | 'switch'
  | 'gate'
  | 'checkpoint'
  | 'portal'
  | 'finish'
  | 'dock'
  | 'crack'
  | 'impact'
  | 'metal';
export interface GameEvent {
  type: EventType;
  at: number;
  amount: number;
}

export class Ball {
  body: R.RigidBody;
  collider: R.Collider;
  prev = new Vector3();
  current = new Vector3();
  rot = new Quaternion();
  lastRot = new Quaternion();
  start: number;
  goal: number;
  respawn: number;
  down = 0;
  docked = false;
  grounded = false;
  speed = 0;
  portalLock = -1;
  impactTimeout = 0;
  constructor(world: R.World, m: Maze, start: number, goal: number) {
    this.start = this.respawn = start;
    this.goal = goal;
    const p = m.nodes[start];
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(p.x, m.radius + 0.0002, p.z)
        .setCcdEnabled(true)
        .setLinearDamping(1.1)
        .setAngularDamping(1.0)
        .setAdditionalSolverIterations(2)
    );
    this.collider = world.createCollider(
      R.ColliderDesc.ball(m.radius)
        .setMass(0.055)
        .setFriction(m.w === 4 ? 0.09 : 0.45)
        .setRestitution(0.075)
        .setCollisionGroups(groups(Marble, 127)),
      this.body
    );
    this.current.copy(this.body.translation());
    this.prev.copy(this.current);
  }
  place(p: Point, y: number, retain = false) {
    this.body.setEnabled(true);
    this.body.setTranslation(pos(p, y), true);
    if (!retain) {
      this.body.setLinvel(zero, true);
      this.body.setAngvel(zero, true);
      this.speed = 0;
    }
    this.current.copy(this.body.translation());
    this.prev.copy(this.current);
  }
}
export class Physics {
  maze: Maze;
  world = new R.World({ x: 0, y: -9.81, z: 0 });
  gravity = new Gravity();
  surface: ReturnType<typeof floorMesh>;
  balls: Ball[] = [];
  events: GameEvent[] = [];
  stars = new Set<number>();
  switches = new Set<number>();
  hasKey = false;
  clock = 0;
  falls = 0;
  won = false;
  locked = false;
  gateProgress = 0;
  bridgeClock = -1;
  bridgeDepth = 0;
  rotorDepth = 0;
  gate?: R.RigidBody;
  bridge?: R.RigidBody;
  rotor?: R.RigidBody;
  private floor: R.Collider;
  private sensors = new Map<number, number>();
  private metal = new Set<number>();
  constructor(m: Maze, hz: 60 | 120 = 120) {
    this.maze = m;
    const w = this.world;
    w.lengthUnit = 0.05;
    w.timestep = 1 / hz;
    w.maxCcdSubsteps = 3;
    w.numSolverIterations = 6;
    this.surface = floorMesh(m);
    const fixed = w.createRigidBody(R.RigidBodyDesc.fixed());
    const { vertices, indices } = this.surface;
    this.floor = w.createCollider(
      R.ColliderDesc.trimesh(vertices, indices, R.TriMeshFlags.FIX_INTERNAL_EDGES)
        .setFriction(m.w === 4 ? 0.08 : 0.5)
        .setCollisionGroups(groups(Floor)),
      fixed
    );
    // Short chords meet at rounded posts. All dimensions in metres.
    const ends = new Set<string>();
    for (const line of m.bounds) {
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1],
          b = line[i],
          length = dist(a, b),
          angle = Math.atan2(b.z - a.z, b.x - a.x);
        const desc = R.ColliderDesc.cuboid(length / 2 + 0.00012, H / 2, W / 2)
          .setTranslation((a.x + b.x) / 2, H / 2, (a.z + b.z) / 2)
          .setRotation(yaw(-angle));
        w.createCollider(
          desc.setFriction(0.25).setRestitution(0.08).setCollisionGroups(groups(Wall)),
          fixed
        );
      }
      for (const p of [line[0], line.at(-1)!]) {
        const id = Math.round(p.x * 1e5) + ',' + Math.round(p.z * 1e5);
        if (ends.has(id)) continue;
        ends.add(id);
        w.createCollider(
          R.ColliderDesc.cylinder(H / 2, W / 2)
            .setTranslation(p.x, H / 2, p.z)
            .setFriction(0.25)
            .setCollisionGroups(groups(Wall)),
          fixed
        );
      }
    }
    const sensor = (i: number, group: number, r = 0.008) => {
      if (i < 0) return;
      const p = m.nodes[i];
      const c = w.createCollider(
        R.ColliderDesc.cylinder(0.015, r)
          .setTranslation(p.x, group === Trap ? -0.025 : 0.006, p.z)
          .setSensor(true)
          .setCollisionGroups(groups(group)),
        fixed
      );
      this.sensors.set(c.handle, i);
    };
    for (const i of [...m.stars, m.key, m.checkpoint, ...m.switches, ...m.portals]) sensor(i, Pickup);
    for (const i of m.holes) sensor(i, Trap, 0.016);
    sensor(m.goal, Socket, 0.003);
    if (m.extra) sensor(m.extra[1], Socket, 0.003);
    const device = (i: number, y: number, d: R.ColliderDesc) => {
      const p = m.nodes[i];
      const body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, y, p.z));
      const c = w.createCollider(d.setCollisionGroups(groups(Device)).setFriction(0.75), body);
      this.metal.add(c.handle);
      return body;
    };
    if (m.gate >= 0) {
      this.locked = true;
      this.gate = device(m.goal, 0.012, R.ColliderDesc.cylinder(0.014, 0.018));
    }
    if (m.rotor >= 0) this.rotor = device(m.rotor, 0.011, R.ColliderDesc.cuboid(0.017, 0.011, 0.0038));
    if (m.bridge >= 0) this.bridge = device(m.bridge, -0.003, R.ColliderDesc.cylinder(0.003, 0.0178));
    this.balls.push(new Ball(w, m, m.start, m.goal));
    if (m.extra) this.balls.push(new Ball(w, m, ...m.extra));
  }
  get needed() {
    const m = this.maze;
    return [
      ...(m.key >= 0 && !this.hasKey ? [m.key] : []),
      ...m.switches.filter((i) => !this.switches.has(i)),
    ];
  }
  emit(type: EventType, at = -1, amount = 1) {
    this.events.push({ type, at, amount });
  }
  private mechanisms(dt: number) {
    const m = this.maze;
    if (this.gate && !this.locked) {
      this.gateProgress = clamp(this.gateProgress + dt * 2.6);
      this.gate.setNextKinematicTranslation(pos(m.nodes[m.goal], 0.012 - 0.05 * this.gateProgress));
    }
    if (this.rotor) {
      // The arm retracts fully for a safe crossing every cycle. Do not rise
      // through a marble that is still over the mechanism.
      const phase = this.clock % 4.8;
      const clear = this.balls.every((b) => dist(b.current, m.nodes[m.rotor]) > 0.034);
      let depth = clamp(Math.min((phase - 1.9) * 3, (4.8 - phase) * 3));
      if (!clear && this.rotorDepth > 0.8) depth = Math.max(depth, this.rotorDepth);
      this.rotorDepth = depth;
      this.rotor.setNextKinematicTranslation(pos(m.nodes[m.rotor], 0.011 - 0.029 * depth));
      this.rotor.setNextKinematicRotation(yaw(this.clock * 2));
    }
    if (this.bridge) {
      const p = m.nodes[m.bridge];
      let x = p.x;
      if (m.w === 5) {
        x += 0.005 * Math.sin(this.clock * 3);
        this.bridge.setNextKinematicRotation(yaw(this.clock * 1.2));
      }
      if (
        (m.w === 6 || m.w === 9) &&
        this.bridgeClock < 0 &&
        this.balls.some((b) => dist(p, b.current) < 0.021)
      ) {
        this.bridgeClock = 0;
        this.emit('crack', m.bridge);
      }
      if (this.bridgeClock >= 0) {
        this.bridgeClock += dt;
        this.bridgeDepth = clamp((this.bridgeClock - 1.45) * 5);
        if (this.bridgeClock > 4.5 && this.balls.every((b) => dist(p, b.current) > 0.032)) {
          this.bridgeClock = -1;
          this.bridgeDepth = 0;
        }
      }
      // The floating disk stays within 1.1 mm of the surface, so there is
      // always a rollable lip even at the high point of the cycle.
      const lift = m.w === 8 ? 0.0011 * Math.sin(this.clock * 2.7) : 0;
      this.bridge.setNextKinematicTranslation({ x, z: p.z, y: -0.003 + lift - 0.085 * this.bridgeDepth });
    }
  }
  private collect(b: Ball, i: number) {
    const m = this.maze;
    if (m.stars.includes(i) && !this.stars.has(i)) {
      this.stars.add(i);
      this.emit('star', i, this.stars.size);
    }
    if (i === m.checkpoint && b.respawn !== i) {
      b.respawn = i;
      this.emit('checkpoint', i);
    }
    if (i === m.key && !this.hasKey) {
      this.hasKey = true;
      this.emit('key', i);
    }
    if (m.switches.includes(i) && !this.switches.has(i)) {
      this.switches.add(i);
      this.emit('switch', i);
    }
    if (this.locked && !this.needed.length) {
      this.locked = false;
      this.emit('gate', m.goal);
    }
    if (m.portals.includes(i) && b.portalLock < 0) {
      b.portalLock = m.portals.find((j) => j !== i)!;
      b.place(m.nodes[b.portalLock], m.radius + 0.0002, true);
      this.emit('portal', b.portalLock);
    }
    if (i === b.goal && (!this.gate || this.gateProgress > 0.84 || b.goal !== m.goal)) {
      b.docked = true;
      b.body.setEnabled(false);
      b.speed = 0;
      this.emit('dock', b.goal);
      if (this.balls.every((v) => v.docked)) {
        this.won = true;
        this.emit('finish', b.goal);
      }
    }
  }
  private prepare(b: Ball, input: Point, dt: number) {
    const m = this.maze;
    b.prev.copy(b.current);
    b.lastRot.copy(b.rot);
    if (b.docked) return;
    b.impactTimeout -= dt;
    if (b.down > 0) {
      b.down -= dt;
      if (b.down <= 0) {
        b.place(m.nodes[b.respawn], m.radius + 0.0004);
        b.down = 0;
        this.bridgeClock = -1;
        this.bridgeDepth = 0;
        this.emit('spawn', b.respawn);
      }
      return;
    }
    if (Math.hypot(input.x, input.z) > 0.055 && b.body.isSleeping()) b.body.wakeUp();
    if (b.portalLock >= 0 && dist(b.current, m.nodes[b.portalLock]) > 0.032) b.portalLock = -1;
    const ice = m.w === 4,
      space = m.w === 8;
    const idle = Math.hypot(this.gravity.local.x, this.gravity.local.z) < 0.08;
    const resistance = ice ? 0.38 : idle ? 7 : 2.85;
    b.body.setLinearDamping(resistance);
    b.body.setAngularDamping(resistance);
    if (space) b.body.setGravityScale(0.6, false);
    const v = b.body.linvel(),
      speed = Math.hypot(v.x, v.z);
    if (speed > 0.48) b.body.setLinvel({ x: (v.x * 0.48) / speed, y: v.y, z: (v.z * 0.48) / speed }, true);
    if (idle && b.grounded && speed < 0.003 && b.body.isMoving() && m.bridge < 0) {
      b.body.setLinvel(zero, false);
      b.body.setAngvel(zero, false);
    }
    if (m.magnet >= 0) {
      const p = m.nodes[m.magnet],
        d = dist(b.current, p);
      if (d < 0.072 && d > 0.001) {
        const strength = ((m.level % 2 ? 1 : -1) * 0.055 * 0.52 * dt * (1 - d / 0.072)) / d;
        b.body.applyImpulse(
          { x: (p.x - b.current.x) * strength, y: 0, z: (p.z - b.current.z) * strength },
          true
        );
      }
    }
  }
  private observe(b: Ball) {
    if (b.docked || b.down > 0) return;
    const m = this.maze,
      w = this.world;
    b.current.copy(b.body.translation());
    b.rot.copy(b.body.rotation());
    const v = b.body.linvel();
    b.speed = Math.hypot(v.x, v.z);
    b.grounded = false;
    const hits: number[] = [];
    w.intersectionPairsWith(b.collider, (c) => {
      const i = this.sensors.get(c.handle);
      if (i !== undefined && w.intersectionPair(b.collider, c)) hits.push(i);
    });
    for (const i of hits) if (!b.docked) this.collect(b, i);
    if (b.docked) return;
    if (b.current.y < -0.027 || b.current.length() > 0.6) {
      this.falls++;
      b.down = 0.46;
      b.body.setEnabled(false);
      b.speed = 0;
      this.emit(
        'fall',
        m.cuts.find((i) => dist(b.current, m.nodes[i]) < 0.03)
      );
      return;
    }
    w.contactPairsWith(b.collider, (c) => {
      w.contactPair(b.collider, c, (manifold) => {
        if (!manifold.numContacts()) return;
        if (c.handle === this.floor.handle || c.parent() === this.bridge) {
          if (Math.abs(manifold.normal().y) > 0.65) b.grounded = true;
          return;
        }
        if (b.impactTimeout > 0) return;
        let impulse = 0;
        for (let i = 0; i < manifold.numContacts(); i++) impulse += manifold.contactImpulse(i);
        if (impulse > 0.002) {
          this.emit(this.metal.has(c.handle) ? 'metal' : 'impact', -1, clamp(impulse / 0.023));
          b.impactTimeout = 0.08;
        }
      });
    });
  }
  step(input: Point, limit = 14) {
    if (this.won) return;
    const dt = this.world.timestep;
    this.clock += dt;
    this.gravity.update(input, dt, limit);
    this.world.gravity = this.gravity.local;
    this.mechanisms(dt);
    for (const b of this.balls) this.prepare(b, input, dt);
    this.world.step();
    for (const b of this.balls) this.observe(b);
  }
  dispose() {
    this.world.free();
  }
}
