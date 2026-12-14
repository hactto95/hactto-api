export interface TemporalBallStats {
  currentGap: Int32Array;
  avgCycle: Float64Array;
  overdueRatio: Float64Array;
  hazardScore: Float64Array;
  momentumScore: Float64Array;
  transitionScore: Float64Array;
  carryoverProb: number;
  neighborProb: number;
  latestDrawSet: Set<number>;
  latestNeighborSet: Set<number>;
}

export function computeEwmaScores(
  history: number[][],
  windowSize: number,
): Float64Array {
  const scores = new Float64Array(46);
  const n = history.length;
  if (n === 0) return scores;

  const alpha = 2 / (windowSize + 1);
  const start = Math.max(0, n - windowSize * 3);
  for (let i = start; i < n; i += 1) {
    const draw = history[i].slice(0, 6);
    const inDraw = new Uint8Array(46);
    for (const num of draw) {
      if (num >= 1 && num <= 45) inDraw[num] = 1;
    }
    for (let b = 1; b <= 45; b += 1) {
      scores[b] = alpha * inDraw[b] + (1 - alpha) * scores[b];
    }
  }
  return scores;
}

/**
 * Computes per-ball survival/overdue ratio, multi-horizon EWMA momentum (5/15/50),
 * and empirical carryover & +/-1 neighbor transition probabilities from draw history.
 * Shared by TEMPORAL_RESONANCE_ULTRA_PREMIUM generation and UltraSlipAnalyzer.
 */
export function computeTemporalContext(history: number[][]): TemporalBallStats {
  const n = history.length;

  const lastSeen = new Int32Array(46).fill(-1);
  const appearanceIndices: number[][] = Array.from({ length: 46 }, () => []);
  for (let i = 0; i < n; i += 1) {
    for (const num of history[i].slice(0, 6)) {
      if (num >= 1 && num <= 45) {
        lastSeen[num] = i;
        appearanceIndices[num].push(i);
      }
    }
  }

  const currentGap = new Int32Array(46);
  const avgCycle = new Float64Array(46);
  const overdueRatio = new Float64Array(46);
  const hazardScore = new Float64Array(46);

  for (let b = 1; b <= 45; b += 1) {
    const indices = appearanceIndices[b];
    const gap = lastSeen[b] >= 0 ? n - 1 - lastSeen[b] : n;
    let cycle = 7.5; // Theoretical Lotto 6/45 mean cycle (45/6 = 7.5)
    if (indices.length >= 2) {
      let gapSum = 0;
      for (let k = 1; k < indices.length; k += 1) {
        gapSum += indices[k] - indices[k - 1];
      }
      cycle = Math.max(1, gapSum / (indices.length - 1));
    }
    const ratio = gap / cycle;
    currentGap[b] = gap;
    avgCycle[b] = cycle;
    overdueRatio[b] = ratio;
    hazardScore[b] = Math.min(2.2, Math.pow(Math.max(0.15, ratio), 0.75));
  }

  // Multi-horizon EWMA momentum (fixed 0.5 / 0.3 / 0.2)
  const ewma5 = computeEwmaScores(history, 5);
  const ewma15 = computeEwmaScores(history, 15);
  const ewma50 = computeEwmaScores(history, 50);
  const momentumScore = new Float64Array(46);
  for (let b = 1; b <= 45; b += 1) {
    momentumScore[b] =
      (ewma5[b] * 0.5 + ewma15[b] * 0.3 + ewma50[b] * 0.2) * 7.5;
  }

  // Carryover & +/-1 Neighbor empirical transition probabilities
  let carryoverHits = 0;
  let carryoverOpportunities = 0;
  let neighborHits = 0;
  let neighborOpportunities = 0;
  for (let i = 1; i < n; i += 1) {
    const prevSet = new Set(history[i - 1].slice(0, 6));
    const currSet = new Set(history[i].slice(0, 6));
    const neighborSet = new Set<number>();
    for (const p of prevSet) {
      carryoverOpportunities += 1;
      if (currSet.has(p)) carryoverHits += 1;
      if (p - 1 >= 1 && !prevSet.has(p - 1)) neighborSet.add(p - 1);
      if (p + 1 <= 45 && !prevSet.has(p + 1)) neighborSet.add(p + 1);
    }
    for (const nb of neighborSet) {
      neighborOpportunities += 1;
      if (currSet.has(nb)) neighborHits += 1;
    }
  }
  const carryoverProb =
    carryoverOpportunities > 0 ? carryoverHits / carryoverOpportunities : 0.133;
  const neighborProb =
    neighborOpportunities > 0 ? neighborHits / neighborOpportunities : 0.133;

  const latestDrawSet = new Set(n > 0 ? history[n - 1].slice(0, 6) : []);
  const latestNeighborSet = new Set<number>();
  for (const p of latestDrawSet) {
    if (p - 1 >= 1 && !latestDrawSet.has(p - 1)) latestNeighborSet.add(p - 1);
    if (p + 1 <= 45 && !latestDrawSet.has(p + 1)) latestNeighborSet.add(p + 1);
  }

  const transitionScore = new Float64Array(46);
  for (let b = 1; b <= 45; b += 1) {
    if (latestDrawSet.has(b)) {
      transitionScore[b] = carryoverProb * 6.5;
    } else if (latestNeighborSet.has(b)) {
      transitionScore[b] = neighborProb * 6.0;
    } else {
      transitionScore[b] = 0.65;
    }
  }

  return {
    currentGap,
    avgCycle,
    overdueRatio,
    hazardScore,
    momentumScore,
    transitionScore,
    carryoverProb,
    neighborProb,
    latestDrawSet,
    latestNeighborSet,
  };
}
