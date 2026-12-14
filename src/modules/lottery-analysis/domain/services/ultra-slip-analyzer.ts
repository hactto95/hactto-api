import {
  analyzeRegimeState,
  AnomalySeverity,
  AnomalyTagCode,
  computeSoftAnomalyWeight,
  evaluateCombinationAnomaly,
  RegimeMode,
  RegimeStateAnalysis,
  THEORETICAL_PARAMS,
} from '../strategies/ultra-premium/core/anomaly-regime-core';
import {
  computeTemporalContext,
  TemporalBallStats,
} from '../strategies/ultra-premium/core/temporal-resonance-core';

export interface UltraZBreakdownItem {
  key: 'sum' | 'highLow' | 'oddEven' | 'decadeHhi' | 'ac' | 'consecutive';
  label: string;
  value: number;
  zScore: number;
  status: 'NORMAL' | 'CAUTION' | 'EXTREME';
}

export interface UltraBallTemporalDetail {
  num: number;
  currentGap: number;
  avgCycle: number;
  overdueRatio: number;
  ewmaMomentum: number;
  isCarryover: boolean;
  isNeighbor: boolean;
}

export interface UltraSlipAnalysisData {
  version: 'v1';
  overallScore: number; // 0..100
  riskLevel: 'STABLE' | 'BALANCED' | 'VOLATILE';
  summaryHeadline: string;
  highlights: string[];
  anomaly: {
    regimeMode: RegimeMode;
    regimeCode: number;
    currentGap: number;
    currentHazardRate: number; // 0..100 (%)
    markovAnomalyProb: number; // 0..100 (%)
    latestCompositeZ: number;
    latestSeverity: AnomalySeverity;
    candidateSeverity: AnomalySeverity;
    isAnomaly: boolean;
    compositeZ: number;
    anomalyScore: number; // 0..100
    regimeFitPercent: number; // 0..100 (%)
    tags: AnomalyTagCode[];
    zBreakdown: UltraZBreakdownItem[];
  };
  temporal: {
    resonanceScore: number; // 0..100
    avgOverdueRatio: number;
    avgHazardScore: number;
    avgEwmaMomentum: number;
    carryoverCount: number;
    carryoverNumbers: number[];
    neighborCount: number;
    neighborNumbers: number[];
    perBall: UltraBallTemporalDetail[];
  };
}

/**
 * Documented formula weights for UltraSlipAnalysisData v1 overallScore.
 * - regimeFit (45%): how well the combination fits the current Markov/Hazard regime
 * - temporalResonance (35%): overdue pressure + EWMA momentum + carryover/neighbor alignment
 * - structuralBalance (20%): inverse composite Z-score stability
 */
export const ULTRA_OVERALL_WEIGHTS = {
  regimeFit: 0.45,
  temporalResonance: 0.35,
  structuralBalance: 0.2,
} as const;

export const ULTRA_RISK_THRESHOLDS = {
  volatileCompositeZ: 1.8,
  balancedCompositeZ: 1.1,
} as const;

const round2 = (v: number): number => Math.round(v * 100) / 100;
const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

function classifyZStatus(absZ: number): 'NORMAL' | 'CAUTION' | 'EXTREME' {
  if (absZ >= 2.2) return 'EXTREME';
  if (absZ >= 1.5) return 'CAUTION';
  return 'NORMAL';
}

export class UltraSlipAnalyzer {
  static analyze(
    numbers: number[],
    drawnWinningNumbers: number[][],
    precomputed?: {
      regime?: RegimeStateAnalysis;
      temporalCtx?: TemporalBallStats;
    },
  ): UltraSlipAnalysisData {
    const sorted = Array.from(
      new Set(numbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= 45)),
    ).sort((a, b) => a - b);

    const regime =
      precomputed?.regime ?? analyzeRegimeState(drawnWinningNumbers);
    const temporalCtx =
      precomputed?.temporalCtx ?? computeTemporalContext(drawnWinningNumbers);

    // 1. Anomaly evaluation & regime fit
    const evalRes = evaluateCombinationAnomaly(sorted);
    const softWeight = computeSoftAnomalyWeight(evalRes, regime.regimeMode);
    const regimeFitPercent = round2(clamp(softWeight * 100, 0, 100));

    const m = evalRes.metrics;
    const zSum =
      (m.sum - THEORETICAL_PARAMS.sum.mean) / THEORETICAL_PARAMS.sum.std;
    const zHighLow =
      (Math.abs(m.high - m.low) - THEORETICAL_PARAMS.highLowDiff.mean) /
      THEORETICAL_PARAMS.highLowDiff.std;
    const zOddEven =
      (Math.abs(m.odd - m.even) - THEORETICAL_PARAMS.oddEvenDiff.mean) /
      THEORETICAL_PARAMS.oddEvenDiff.std;
    const zDecadeHhi =
      (m.decadeHhi - THEORETICAL_PARAMS.decadeHhi.mean) /
      THEORETICAL_PARAMS.decadeHhi.std;
    const zAc = (THEORETICAL_PARAMS.ac.mean - m.ac) / THEORETICAL_PARAMS.ac.std;
    const zConsec =
      m.maxRunLen >= 3 ? 2.6 : m.consecutiveGroups >= 2 ? 1.6 : -0.35;

    const zBreakdown: UltraZBreakdownItem[] = [
      {
        key: 'sum',
        label: '번호 총합',
        value: m.sum,
        zScore: round2(zSum),
        status: classifyZStatus(Math.abs(zSum)),
      },
      {
        key: 'highLow',
        label: '고저 편차',
        value: Math.abs(m.high - m.low),
        zScore: round2(zHighLow),
        status: classifyZStatus(Math.abs(zHighLow)),
      },
      {
        key: 'oddEven',
        label: '홀짝 편차',
        value: Math.abs(m.odd - m.even),
        zScore: round2(zOddEven),
        status: classifyZStatus(Math.abs(zOddEven)),
      },
      {
        key: 'decadeHhi',
        label: '구간 집중도',
        value: round2(m.decadeHhi),
        zScore: round2(zDecadeHhi),
        status: classifyZStatus(Math.abs(zDecadeHhi)),
      },
      {
        key: 'ac',
        label: 'AC 복잡도',
        value: m.ac,
        zScore: round2(zAc),
        status: classifyZStatus(Math.abs(zAc)),
      },
      {
        key: 'consecutive',
        label: '연속수 군집',
        value: m.maxRunLen,
        zScore: round2(zConsec),
        status: classifyZStatus(Math.abs(zConsec)),
      },
    ];

    // 2. Temporal resonance evaluation
    const perBall: UltraBallTemporalDetail[] = sorted.map((num) => ({
      num,
      currentGap: temporalCtx.currentGap[num],
      avgCycle: round2(temporalCtx.avgCycle[num]),
      overdueRatio: round2(temporalCtx.overdueRatio[num]),
      ewmaMomentum: round2(temporalCtx.momentumScore[num]),
      isCarryover: temporalCtx.latestDrawSet.has(num),
      isNeighbor: temporalCtx.latestNeighborSet.has(num),
    }));

    const count = Math.max(1, perBall.length);
    const avgOverdueRatio = round2(
      perBall.reduce((acc, b) => acc + b.overdueRatio, 0) / count,
    );
    const avgHazardScore = round2(
      sorted.reduce((acc, num) => acc + temporalCtx.hazardScore[num], 0) /
        count,
    );
    const avgEwmaMomentum = round2(
      perBall.reduce((acc, b) => acc + b.ewmaMomentum, 0) / count,
    );

    const carryoverNumbers = perBall
      .filter((b) => b.isCarryover)
      .map((b) => b.num);
    const neighborNumbers = perBall
      .filter((b) => b.isNeighbor)
      .map((b) => b.num);

    // Resonance score (0..100): balanced overdue pressure + healthy EWMA momentum + carryover/neighbor bonus
    const overdueComponent = clamp(
      100 - Math.abs(avgOverdueRatio - 1.15) * 42,
      20,
      100,
    );
    const momentumComponent = clamp(55 + (avgEwmaMomentum - 0.8) * 35, 25, 100);
    const transitionBonus =
      (carryoverNumbers.length >= 1 && carryoverNumbers.length <= 2 ? 12 : 4) +
      (neighborNumbers.length >= 1 && neighborNumbers.length <= 3 ? 12 : 4);
    const resonanceScore = round2(
      clamp(
        overdueComponent * 0.45 + momentumComponent * 0.35 + transitionBonus,
        0,
        100,
      ),
    );

    // 3. Overall score & risk level
    const structuralBalanceScore = clamp(
      100 - evalRes.compositeZ * 28,
      10,
      100,
    );
    const overallScore = round2(
      clamp(
        regimeFitPercent * ULTRA_OVERALL_WEIGHTS.regimeFit +
          resonanceScore * ULTRA_OVERALL_WEIGHTS.temporalResonance +
          structuralBalanceScore * ULTRA_OVERALL_WEIGHTS.structuralBalance,
        0,
        100,
      ),
    );

    const riskLevel: 'STABLE' | 'BALANCED' | 'VOLATILE' =
      evalRes.severity === 'EXTREME' ||
      evalRes.compositeZ >= ULTRA_RISK_THRESHOLDS.volatileCompositeZ
        ? 'VOLATILE'
        : evalRes.severity === 'CAUTION' ||
            evalRes.compositeZ >= ULTRA_RISK_THRESHOLDS.balancedCompositeZ
          ? 'BALANCED'
          : 'STABLE';

    const regimeLabel =
      regime.regimeMode === 'EXTREME_ALERT'
        ? '이상 경계'
        : regime.regimeMode === 'CAUTION_BALANCED'
          ? '주의 균형'
          : '정상 회귀';

    const summaryHeadline =
      riskLevel === 'STABLE'
        ? `현재 [${regimeLabel}] 레짐에 안정적으로 부합하는 균형 조합입니다.`
        : riskLevel === 'BALANCED'
          ? `일부 지표에 편차가 있으나 [${regimeLabel}] 흐름 내 수용 가능한 조합입니다.`
          : `복합 편차(Z=${evalRes.compositeZ.toFixed(2)})가 높은 고변동성·극단 패턴 조합입니다.`;

    const highlights: string[] = [
      `현재 추첨 레짐 [${regimeLabel}] 대비 조합 적합도 ${regimeFitPercent.toFixed(1)}% (복합 Z-score ${evalRes.compositeZ.toFixed(2)})`,
      `시계열 공명 점수 ${resonanceScore.toFixed(1)}점 · 평균 회귀 압력 ${avgOverdueRatio.toFixed(2)}× · 이월수 ${carryoverNumbers.length}개 / 이웃수 ${neighborNumbers.length}개`,
    ];
    if (evalRes.tags.length > 0) {
      highlights.push(
        `감지된 이상 패턴 태그 ${evalRes.tags.length}건 — 세부 Z-score 편차 차트를 확인하세요.`,
      );
    } else {
      highlights.push(
        '6대 구조 지표 모두 극단 편차 없이 정상 범위 내에 분포합니다.',
      );
    }

    return {
      version: 'v1',
      overallScore,
      riskLevel,
      summaryHeadline,
      highlights,
      anomaly: {
        regimeMode: regime.regimeMode,
        regimeCode: regime.regimeCode,
        currentGap: regime.currentGap,
        currentHazardRate: round2(regime.currentHazardRate * 100),
        markovAnomalyProb: round2(regime.markovAnomalyProb * 100),
        latestCompositeZ: regime.latestCompositeZ,
        latestSeverity: regime.latestSeverity,
        candidateSeverity: evalRes.severity,
        isAnomaly: evalRes.isAnomaly,
        compositeZ: evalRes.compositeZ,
        anomalyScore: evalRes.anomalyScore,
        regimeFitPercent,
        tags: evalRes.tags,
        zBreakdown,
      },
      temporal: {
        resonanceScore,
        avgOverdueRatio,
        avgHazardScore,
        avgEwmaMomentum,
        carryoverCount: carryoverNumbers.length,
        carryoverNumbers,
        neighborCount: neighborNumbers.length,
        neighborNumbers,
        perBall,
      },
    };
  }
}
