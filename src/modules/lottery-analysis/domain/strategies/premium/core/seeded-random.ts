import { randomBytes } from 'crypto';

export class SeededRandom {
  private state: number;

  constructor(seed?: number) {
    if (seed !== undefined) {
      this.state = seed >>> 0;
    } else {
      this.state = randomBytes(4).readUInt32LE(0);
    }
    if (this.state === 0) this.state = 0x6d2b79f5;
  }

  /** Returns float in [0, 1) using mulberry32 */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(minInclusive: number, maxInclusive: number): number {
    return (
      minInclusive +
      Math.floor(this.next() * (maxInclusive - minInclusive + 1))
    );
  }

  /** Standard normal via Box-Muller */
  nextGaussian(): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /** Gamma(shape, 1) sampler (Marsaglia & Tsang) for Dirichlet/Thompson sampling */
  nextGamma(shape: number): number {
    if (shape <= 0) return 0;
    if (shape < 1) {
      return (
        this.nextGamma(shape + 1) *
        Math.pow(Math.max(1e-12, this.next()), 1 / shape)
      );
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x = 0;
      let v = 0;
      do {
        x = this.nextGaussian();
        v = 1 + c * x;
      } while (v <= 0);
      v = v * v * v;
      const u = this.next();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v;
      if (
        Math.log(Math.max(1e-12, u)) <
        0.5 * x * x + d * (1 - v + Math.log(v))
      ) {
        return d * v;
      }
    }
  }

  shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  weightedSampleWithoutReplacement(
    candidates: number[],
    weights: number[],
    k: number,
  ): number[] {
    const pool = candidates.map((num, i) => ({
      num,
      w: Math.max(1e-6, weights[i] ?? 1e-6),
    }));
    const picked: number[] = [];
    while (picked.length < k && pool.length > 0) {
      const total = pool.reduce((acc, item) => acc + item.w, 0);
      let r = this.next() * total;
      let chosenIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) {
          chosenIdx = i;
          break;
        }
      }
      picked.push(pool[chosenIdx].num);
      pool.splice(chosenIdx, 1);
    }
    return picked.sort((a, b) => a - b);
  }
}
