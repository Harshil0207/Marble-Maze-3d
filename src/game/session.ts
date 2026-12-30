import { Physics } from '../physics/World.ts';
import type { GameEvent } from '../physics/World.ts';
import type { Point } from '../maze/math.ts';
import { generate, levelSeed } from '../maze/generate.ts';
import { today } from './save.ts';
import type { Mode, Result } from './save.ts';
export const dailyLevel=(day:number)=>8+((day*71)%292);
export class Session {
  mode: Mode;
  day = today();
  level: number;
  seed: number;
  sequence = 1;
  first?: Result;
  physics: Physics;
  score?: Result;
  started = false;
  elapsed = 0;
  carry = 0;
  failed = false;
  constructor(
    level: number,
    mode: Mode,
    frequency: 60 | 120,
    sequence = 1,
    first?: Result,
    seed?: number,
    day = today(),
  ) {
    this.day = day;
    this.mode = mode;
    this.sequence = sequence;
    this.first = first;
    this.level =
      mode === 'daily'
        ? dailyLevel(this.day)
        : mode === 'endless'
          ? Math.min(500, sequence * 4)
          : level;
    this.seed =
      seed ??
      (mode === 'daily'
        ? this.day * 137
        : mode === 'endless'
          ? Math.floor(Math.random() * 4294967296)
          : levelSeed(level));
    const maze = generate(this.level, this.seed);
    if (['expert', 'perfect', 'hardcore'].includes(mode)) maze.checkpoint = -1;
    this.physics = new Physics(maze, frequency);
  }
  readonly maxLives = 3;
  get lives() {
    return Math.max(0, this.maxLives - this.physics.falls);
  }
  get restartNeeded() {
    return this.lives === 0;
  }
  get time() {
    return this.elapsed + this.physics.falls * 3;
  }
  get remaining() {
    return Math.max(0, this.physics.maze.target + this.physics.stars.size * 5 - this.time);
  }
  get alpha() {
    return this.carry / this.physics.world.timestep;
  }
  update(dt: number, input: Point, angle: number, handle: (event: GameEvent) => void) {
    if (this.score || this.restartNeeded) return;
    const sim = this.physics;
    if (!this.started) this.started = Math.hypot(input.x, input.z) > 0.06;
    if (!this.started) return;
    this.elapsed += dt;
    const step = sim.world.timestep;
    this.carry = Math.min(this.carry + dt, step * 12);
    while (this.carry >= step) {
      sim.step(input, angle);
      this.carry -= step;
      for (const event of sim.events) handle(event);
      sim.events.length = 0;
      if (this.restartNeeded) { this.carry = 0; return; }
      this.failed =
        (this.mode === 'time' && !this.remaining) ||
        (this.mode === 'perfect' && this.time > sim.maze.target) ||
        (sim.won && ['expert', 'perfect'].includes(this.mode) && sim.stars.size !== 3);
      if (this.failed || sim.won) {
        this.score = {
          stars: sim.stars.size,
          falls: sim.falls,
          time: this.time,
          remaining: this.remaining,
        };
        this.carry = 0;
        break;
      }
    }
  }
}
