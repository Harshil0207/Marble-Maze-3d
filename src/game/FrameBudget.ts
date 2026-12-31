/** Assess display intervals, independently of how often the board is painted. */
export class FrameBudget {
  private elapsed = 0;
  private missed = 0;
  private good = 0;
  reset() { this.elapsed = this.missed = this.good = 0; }
  sample(dt:number, current:number, ceiling:number) {
    if (dt <= 0 || dt > .25) return current;
    this.elapsed += dt;
    if (dt > .026) this.missed += dt;
    if (this.elapsed < 2) return current;
    const ratio = this.missed / this.elapsed;
    this.elapsed = this.missed = 0;
    this.good = ratio < .04 ? this.good + 1 : 0;
    if (ratio > .45) return Math.max(0,current-1);
    if (this.good >= 8) {
      this.good = 0;
      return Math.min(ceiling,current+1);
    }
    return current;
  }
}
