const NUM_BALLS = 45;
const HALF_LIFE_DRAWS = 104; // ~2 years of weekly draws
const SMOOTHING = 0.35;

export class CooccurrenceModel {
  private static cache: { key: string; model: CooccurrenceModel } | null = null;

  public readonly totalWeight: number;
  public readonly marginalProb: Float64Array; // 1..45
  public readonly rawCounts: Float64Array; // 1..45 time-decayed counts
  public readonly pairProb: Float64Array[]; // 46x46
  public readonly pmiMatrix: Float64Array[]; // 46x46
  public readonly liftMatrix: Float64Array[]; // 46x46
  public readonly phiMatrix: Float64Array[]; // 46x46
  public readonly miMatrix: Float64Array[]; // 46x46
  public readonly tripletCounts: Map<string, number>;
  public readonly pmiMean: number;
  public readonly pmiStd: number;

  private constructor(data: number[][]) {
    const marginalCounts = new Float64Array(NUM_BALLS + 1);
    const pairCounts: Float64Array[] = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );
    this.tripletCounts = new Map<string, number>();

    let weightSum = 0;
    const n = data.length;
    const ln2 = Math.LN2;

    for (let idx = 0; idx < n; idx++) {
      const draw = data[idx]
        .slice(0, 6)
        .filter((v) => v >= 1 && v <= NUM_BALLS)
        .sort((a, b) => a - b);
      if (draw.length < 6) continue;

      const age = n - 1 - idx;
      const w = Math.exp((-ln2 * age) / HALF_LIFE_DRAWS);
      weightSum += w;

      for (let i = 0; i < 6; i++) {
        marginalCounts[draw[i]] += w;
        for (let j = i + 1; j < 6; j++) {
          pairCounts[draw[i]][draw[j]] += w;
          pairCounts[draw[j]][draw[i]] += w;
          for (let k = j + 1; k < 6; k++) {
            const key = `${draw[i]},${draw[j]},${draw[k]}`;
            this.tripletCounts.set(key, (this.tripletCounts.get(key) || 0) + w);
          }
        }
      }
    }

    this.totalWeight = Math.max(1, weightSum);
    this.rawCounts = marginalCounts;
    this.marginalProb = new Float64Array(NUM_BALLS + 1);
    this.pairProb = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );
    this.pmiMatrix = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );
    this.liftMatrix = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );
    this.phiMatrix = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );
    this.miMatrix = Array.from(
      { length: NUM_BALLS + 1 },
      () => new Float64Array(NUM_BALLS + 1),
    );

    const denomMarginal = this.totalWeight + SMOOTHING * NUM_BALLS;
    for (let i = 1; i <= NUM_BALLS; i++) {
      this.marginalProb[i] =
        (marginalCounts[i] + SMOOTHING * 6) / denomMarginal;
    }

    const allPmis: number[] = [];
    const denomPair = this.totalWeight + SMOOTHING * NUM_BALLS;

    for (let i = 1; i <= NUM_BALLS; i++) {
      this.phiMatrix[i][i] = 1.0;
      this.liftMatrix[i][i] = 1.0;
      for (let j = i + 1; j <= NUM_BALLS; j++) {
        const pij = (pairCounts[i][j] + SMOOTHING * 0.8) / denomPair;
        const pi = this.marginalProb[i];
        const pj = this.marginalProb[j];
        const expected = Math.max(1e-9, pi * pj);
        const lift = pij / expected;
        const pmi = Math.log2(Math.max(1e-9, lift));

        // 2x2 contingency probabilities for Phi and Mutual Information
        const p11 = Math.min(Math.min(pi, pj) - 1e-6, Math.max(1e-6, pij));
        const p10 = Math.max(1e-6, pi - p11);
        const p01 = Math.max(1e-6, pj - p11);
        const p00 = Math.max(1e-6, 1 - p11 - p10 - p01);

        const phiDenom = Math.sqrt(pi * (1 - pi) * pj * (1 - pj));
        const phi =
          phiDenom > 1e-9 ? (p11 * p00 - p10 * p01) / phiDenom : 0;

        const mi =
          p11 * Math.log2(p11 / (pi * pj)) +
          p10 * Math.log2(p10 / (pi * (1 - pj))) +
          p01 * Math.log2(p01 / ((1 - pi) * pj)) +
          p00 * Math.log2(p00 / ((1 - pi) * (1 - pj)));

        this.pairProb[i][j] = this.pairProb[j][i] = pij;
        this.liftMatrix[i][j] = this.liftMatrix[j][i] = lift;
        this.pmiMatrix[i][j] = this.pmiMatrix[j][i] = pmi;
        this.phiMatrix[i][j] = this.phiMatrix[j][i] = phi;
        this.miMatrix[i][j] = this.miMatrix[j][i] = Math.max(0, mi);
        allPmis.push(pmi);
      }
    }

    const mean =
      allPmis.length > 0
        ? allPmis.reduce((a, b) => a + b, 0) / allPmis.length
        : 0;
    const variance =
      allPmis.length > 0
        ? allPmis.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) /
          allPmis.length
        : 1;
    this.pmiMean = mean;
    this.pmiStd = Math.max(1e-4, Math.sqrt(variance));
  }

  static fromDraws(data: number[][]): CooccurrenceModel {
    const lastDraw =
      data.length > 0 ? data[data.length - 1].slice(0, 6).join(',') : 'empty';
    const key = `${data.length}:${lastDraw}`;
    if (this.cache && this.cache.key === key) {
      return this.cache.model;
    }
    const model = new CooccurrenceModel(data);
    this.cache = { key, model };
    return model;
  }

  getPMI(i: number, j: number): number {
    return this.pmiMatrix[i]?.[j] ?? 0;
  }

  getLift(i: number, j: number): number {
    return this.liftMatrix[i]?.[j] ?? 1;
  }

  getPhi(i: number, j: number): number {
    return this.phiMatrix[i]?.[j] ?? 0;
  }

  getMI(i: number, j: number): number {
    return this.miMatrix[i]?.[j] ?? 0;
  }

  getTripletBonus(a: number, b: number, c: number): number {
    const [x, y, z] = [a, b, c].sort((u, v) => u - v);
    const w = this.tripletCounts.get(`${x},${y},${z}`) || 0;
    return w / this.totalWeight;
  }
}
