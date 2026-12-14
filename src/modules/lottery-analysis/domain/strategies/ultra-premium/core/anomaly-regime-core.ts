export type AnomalyTagCode =
  | 'HIGH_SUM'
  | 'LOW_SUM'
  | 'DECADE_CLUSTER'
  | 'EXTREME_HIGH_LOW'
  | 'EXTREME_ODD_EVEN'
  | 'LOW_AC'
  | 'CONSECUTIVE_CLUSTER';

export type AnomalySeverity = 'NORMAL' | 'CAUTION' | 'EXTREME';

export type RegimeMode =
  'NORMAL_REVERSION' | 'CAUTION_BALANCED' | 'EXTREME_ALERT';

export interface CombinationAnomalyMetrics {
  sum: number;
  low: number;
  high: number;
  odd: number;
  even: number;
  ac: number;
  decadeCounts: [number, number, number, number, number];
  maxDecade: number;
  emptyDecades: number;
  decadeHhi: number;
  maxRunLen: number;
  consecutiveGroups: number;
}

export interface CombinationAnomalyEvaluation {
  severity: AnomalySeverity;
  isAnomaly: boolean;
  compositeZ: number;
  anomalyScore: number;
  tags: AnomalyTagCode[];
  metrics: CombinationAnomalyMetrics;
}

export interface RegimeStateAnalysis {
  regimeMode: RegimeMode;
  regimeCode: number; // 0: NORMAL_REVERSION, 1: CAUTION_BALANCED, 2: EXTREME_ALERT
  currentState: 'ANOMALY' | 'NORMAL';
  currentGap: number;
  baseAnomalyRate: number;
  currentHazardRate: number;
  markovAnomalyProb: number;
  latestCompositeZ: number;
  latestSeverity: AnomalySeverity;
}

/**
 * Fixed theoretical Lotto 6/45 population parameters.
 * Mirrors hactto-client/src/utils/anomalyAnalysis.ts (THEORETICAL_PARAMS) 1:1.
 */
export const THEORETICAL_PARAMS = {
  sum: { mean: 138, std: 31.14 },
  highLowDiff: { mean: 1.87, std: 1.46 },
  oddEvenDiff: { mean: 1.87, std: 1.46 },
  decadeHhi: { mean: 0.289, std: 0.088 },
  ac: { mean: 7.75, std: 1.62 },
} as const;

const MIN_HAZARD_BIN_TOTAL = 15;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function extractCombinationMetrics(
  rawNumbers: number[],
): CombinationAnomalyMetrics {
  const main = rawNumbers
    .slice(0, 6)
    .slice()
    .sort((a, b) => a - b);

  const sum = main.reduce((acc, n) => acc + n, 0);
  const decadeCounts: [number, number, number, number, number] = [
    main.filter((n) => n <= 9).length,
    main.filter((n) => n >= 10 && n <= 19).length,
    main.filter((n) => n >= 20 && n <= 29).length,
    main.filter((n) => n >= 30 && n <= 39).length,
    main.filter((n) => n >= 40).length,
  ];

  const odd = main.filter((n) => n % 2 === 1).length;
  const even = 6 - odd;
  const low = main.filter((n) => n <= 22).length;
  const high = 6 - low;

  const diffs = new Set<number>();
  for (let i = 0; i < main.length; i += 1) {
    for (let j = i + 1; j < main.length; j += 1) {
      diffs.add(main[j] - main[i]);
    }
  }
  const ac = Math.max(0, diffs.size - 5);

  const consecutive: number[][] = [];
  if (main.length > 0) {
    let run: number[] = [main[0]];
    for (let i = 1; i < main.length; i += 1) {
      if (main[i] === main[i - 1] + 1) {
        run.push(main[i]);
      } else {
        if (run.length >= 2) consecutive.push(run);
        run = [main[i]];
      }
    }
    if (run.length >= 2) consecutive.push(run);
  }

  const maxDecade = Math.max(...decadeCounts);
  const emptyDecades = decadeCounts.filter((c) => c === 0).length;
  const decadeHhi = roundTo(
    decadeCounts.reduce((acc, c) => acc + (c / 6) ** 2, 0),
    4,
  );
  const maxRunLen = consecutive.reduce(
    (max, run) => Math.max(max, run.length),
    1,
  );
  const consecutiveGroups = consecutive.length;

  return {
    sum,
    low,
    high,
    odd,
    even,
    ac,
    decadeCounts,
    maxDecade,
    emptyDecades,
    decadeHhi,
    maxRunLen,
    consecutiveGroups,
  };
}

/**
 * Evaluates a single 6-number combination using identical criteria to
 * hactto-client/src/utils/anomalyAnalysis.ts#analyzeEpisodeAnomaly.
 */
export function evaluateCombinationAnomaly(
  numbers: number[],
): CombinationAnomalyEvaluation {
  const metrics = extractCombinationMetrics(numbers);

  const zSum =
    (metrics.sum - THEORETICAL_PARAMS.sum.mean) / THEORETICAL_PARAMS.sum.std;
  const zHighLow =
    (Math.abs(metrics.high - metrics.low) -
      THEORETICAL_PARAMS.highLowDiff.mean) /
    THEORETICAL_PARAMS.highLowDiff.std;
  const zOddEven =
    (Math.abs(metrics.odd - metrics.even) -
      THEORETICAL_PARAMS.oddEvenDiff.mean) /
    THEORETICAL_PARAMS.oddEvenDiff.std;
  const zDecadeHhi =
    (metrics.decadeHhi - THEORETICAL_PARAMS.decadeHhi.mean) /
    THEORETICAL_PARAMS.decadeHhi.std;
  const zAc =
    (metrics.ac - THEORETICAL_PARAMS.ac.mean) / THEORETICAL_PARAMS.ac.std;

  const gMagnitude = Math.max(Math.abs(zSum), Math.abs(zHighLow));
  const gParity = Math.abs(zOddEven);
  const gSpatialSpread = Math.abs(zDecadeHhi);
  const gSpacingComplexity = Math.max(0, -zAc);

  const compositeZ = roundTo(
    Math.sqrt(
      (gMagnitude ** 2 +
        gParity ** 2 +
        gSpatialSpread ** 2 +
        gSpacingComplexity ** 2) /
        4,
    ),
    2,
  );

  const tags: AnomalyTagCode[] = [];
  if (metrics.sum >= 180) tags.push('HIGH_SUM');
  if (metrics.sum <= 95) tags.push('LOW_SUM');
  if (
    metrics.maxDecade >= 4 ||
    (metrics.emptyDecades >= 2 && metrics.maxDecade >= 3)
  ) {
    tags.push('DECADE_CLUSTER');
  }
  if (metrics.low === 6 || metrics.high === 6) tags.push('EXTREME_HIGH_LOW');
  if (metrics.odd === 6 || metrics.even === 6) tags.push('EXTREME_ODD_EVEN');
  if (metrics.ac <= 4) tags.push('LOW_AC');
  if (metrics.maxRunLen >= 3 || metrics.consecutiveGroups >= 2) {
    tags.push('CONSECUTIVE_CLUSTER');
  }

  const baseScore = (compositeZ / 2.8) * 100;
  const tagBoost =
    tags.length >= 2 ? (tags.length - 1) * 12 : tags.length === 1 ? 6 : 0;
  const anomalyScore = Math.min(
    100,
    Math.max(0, Math.round(baseScore + tagBoost)),
  );

  let severity: AnomalySeverity = 'NORMAL';
  if (tags.length >= 2 || compositeZ >= 2.2) {
    severity = 'EXTREME';
  } else if (tags.length === 1 || compositeZ >= 1.7) {
    severity = 'CAUTION';
  }

  const isAnomaly = tags.length >= 2 || compositeZ >= 2.0;

  return {
    severity,
    isAnomaly,
    compositeZ,
    anomalyScore,
    tags,
    metrics,
  };
}

/**
 * Analyzes historical draw array (chronological ascending) to compute
 * Markov transition rate, adaptive Hazard bin rate, current anomaly gap,
 * and current RegimeMode.
 */
export function analyzeRegimeState(history: number[][]): RegimeStateAnalysis {
  if (!history || history.length === 0) {
    return {
      regimeMode: 'CAUTION_BALANCED',
      regimeCode: 1,
      currentState: 'NORMAL',
      currentGap: 0,
      baseAnomalyRate: 0,
      currentHazardRate: 0,
      markovAnomalyProb: 0,
      latestCompositeZ: 0,
      latestSeverity: 'NORMAL',
    };
  }

  const evals = history.map((draw) => evaluateCombinationAnomaly(draw));
  const total = evals.length;
  const anomalyIndices: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (evals[i].isAnomaly) anomalyIndices.push(i);
  }

  const baseAnomalyRate = roundTo(anomalyIndices.length / total, 4);
  const latest = evals[total - 1];
  const lastAnomalyIdx =
    anomalyIndices.length > 0 ? anomalyIndices[anomalyIndices.length - 1] : -1;
  const currentGap = lastAnomalyIdx >= 0 ? total - 1 - lastAnomalyIdx : total;

  // Adaptive hazard bins mirroring anomalyAnalysis.ts#buildAdaptiveHazardBins
  const bins: {
    minGap: number;
    maxGap: number | null;
    count: number;
    total: number;
  }[] = [
    { minGap: 0, maxGap: 2, count: 0, total: 0 },
    { minGap: 3, maxGap: 5, count: 0, total: 0 },
    { minGap: 6, maxGap: 9, count: 0, total: 0 },
    { minGap: 10, maxGap: null, count: 0, total: 0 },
  ];

  let prevAnomIdx = -1;
  for (let i = 0; i < evals.length; i += 1) {
    if (prevAnomIdx >= 0) {
      const elapsedBefore = i - prevAnomIdx - 1;
      const target = bins.find(
        (b) =>
          elapsedBefore >= b.minGap &&
          (b.maxGap === null || elapsedBefore <= b.maxGap),
      );
      if (target) {
        target.total += 1;
        if (evals[i].isAnomaly) target.count += 1;
      }
    }
    if (evals[i].isAnomaly) {
      prevAnomIdx = i;
    }
  }

  while (
    bins.length > 1 &&
    bins[bins.length - 1].total < MIN_HAZARD_BIN_TOTAL
  ) {
    const tail = bins.pop()!;
    const prev = bins[bins.length - 1];
    prev.count += tail.count;
    prev.total += tail.total;
    prev.maxGap = null;
  }

  const activeBin = bins.find(
    (b) =>
      currentGap >= b.minGap && (b.maxGap === null || currentGap <= b.maxGap),
  );
  const currentHazardRate =
    activeBin && activeBin.total > 0
      ? roundTo(activeBin.count / activeBin.total, 4)
      : baseAnomalyRate;

  // Aggregate Markov transitions
  let anomToAnom = 0;
  let anomTotal = 0;
  let normToAnom = 0;
  let normTotal = 0;
  for (let i = 1; i < evals.length; i += 1) {
    if (evals[i - 1].isAnomaly) {
      anomTotal += 1;
      if (evals[i].isAnomaly) anomToAnom += 1;
    } else {
      normTotal += 1;
      if (evals[i].isAnomaly) normToAnom += 1;
    }
  }

  const currentState: 'ANOMALY' | 'NORMAL' = latest.isAnomaly
    ? 'ANOMALY'
    : 'NORMAL';
  const markovAnomalyProb =
    currentState === 'ANOMALY'
      ? anomTotal > 0
        ? roundTo(anomToAnom / anomTotal, 4)
        : baseAnomalyRate
      : normTotal > 0
        ? roundTo(normToAnom / normTotal, 4)
        : baseAnomalyRate;

  // Deterministic Regime Mode selection
  // - If latest episode was an anomaly (gap === 0) or hazard is below base rate -> NORMAL_REVERSION
  // - If gap >= 6 and hazard/markov pressure exceeds baseAnomalyRate * 1.15 -> EXTREME_ALERT
  // - Otherwise -> CAUTION_BALANCED
  let regimeMode: RegimeMode = 'CAUTION_BALANCED';
  let regimeCode = 1;

  if (
    currentState === 'ANOMALY' ||
    (currentHazardRate > 0 && currentHazardRate < baseAnomalyRate * 0.92)
  ) {
    regimeMode = 'NORMAL_REVERSION';
    regimeCode = 0;
  } else if (
    currentGap >= 6 &&
    (currentHazardRate >= baseAnomalyRate * 1.12 ||
      markovAnomalyProb >= baseAnomalyRate * 1.12)
  ) {
    regimeMode = 'EXTREME_ALERT';
    regimeCode = 2;
  }

  return {
    regimeMode,
    regimeCode,
    currentState,
    currentGap,
    baseAnomalyRate,
    currentHazardRate,
    markovAnomalyProb,
    latestCompositeZ: latest.compositeZ,
    latestSeverity: latest.severity,
  };
}

/**
 * Continuous soft penalty weight exp(-lambda * penalty) in (0, 1].
 * Never hard-cuts combinations to 0, preventing search-space truncation.
 */
export function computeSoftAnomalyWeight(
  evalResult: CombinationAnomalyEvaluation,
  regimeMode: RegimeMode,
): number {
  const { compositeZ, tags } = evalResult;

  if (regimeMode === 'NORMAL_REVERSION') {
    // Strongly favor statistical normal center (compositeZ <= 1.2, 0 tags)
    const zExcess = Math.max(0, compositeZ - 1.15);
    const penalty = zExcess * 1.15 + tags.length * 0.65;
    return roundTo(Math.max(0.08, Math.exp(-penalty)), 4);
  }

  if (regimeMode === 'EXTREME_ALERT') {
    // Allow boundary/caution diversity (compositeZ around 1.1~1.9, up to 1 tag)
    // while gently damping extreme 3+ tag distortion
    const targetZ = 1.45;
    const zDist = Math.abs(compositeZ - targetZ);
    const extremeTagPenalty = Math.max(0, tags.length - 1) * 0.55;
    const penalty = zDist * 0.55 + extremeTagPenalty;
    return roundTo(Math.max(0.15, Math.exp(-penalty)), 4);
  }

  // CAUTION_BALANCED: mild soft regularization against extreme outliers
  const zExcess = Math.max(0, compositeZ - 1.45);
  const penalty = zExcess * 0.75 + tags.length * 0.35;
  return roundTo(Math.max(0.12, Math.exp(-penalty)), 4);
}
