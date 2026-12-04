import { LotteryAnalyzer } from '../../../../libs/lottery-analyzer';
import {
  AI_POST_TYPES,
  DeltaDirection,
  MetricDelta,
  QuantAnalysisMetadata,
  QuantSectionDelta,
  QuantTrendPoint,
} from '../types/ai-post-metadata.types';

export interface WinningNumberRecord {
  episode: number;
  numbers: number[];
  bonusNumber: number;
  analysis?: {
    ac: number;
    sum: number;
    odd: number;
    even: number;
    high: number;
    low: number;
    sumLastDigits: number;
    consecutive: number;
    cnt0s: number;
    cnt10s: number;
    cnt20s: number;
    cnt30s: number;
    cnt40s: number;
  } | null;
}

interface ComputedEpisodeStats {
  episode: number;
  numbers: number[];
  bonusNumber: number;
  ac: number;
  sum: number;
  odd: number;
  even: number;
  high: number;
  low: number;
  sumLastDigits: number;
  consecutive: number;
  sections: [number, number, number, number, number];
}

const SECTION_LABELS = ['1~9', '10~19', '20~29', '30~39', '40~45'] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getDirection(diff: number): DeltaDirection {
  if (diff > 0.0001) return 'up';
  if (diff < -0.0001) return 'down';
  return 'same';
}

function buildMetricDelta(
  current: number,
  previous: number,
  allTimeAvg: number,
): MetricDelta {
  const avgRounded = round2(allTimeAvg);
  const diffFromPrevious = round2(current - previous);
  const diffFromAvg = round2(current - avgRounded);
  return {
    current: round2(current),
    previous: round2(previous),
    allTimeAvg: avgRounded,
    diffFromPrevious,
    diffFromAvg,
    directionFromPrevious: getDirection(diffFromPrevious),
    directionFromAvg: getDirection(diffFromAvg),
  };
}

export class QuantAnalysisCalculator {
  static computeEpisodeStats(rec: WinningNumberRecord): ComputedEpisodeStats {
    const sorted = [...rec.numbers].sort((a, b) => a - b);
    if (rec.analysis) {
      return {
        episode: rec.episode,
        numbers: sorted,
        bonusNumber: rec.bonusNumber,
        ac: rec.analysis.ac,
        sum: rec.analysis.sum,
        odd: rec.analysis.odd,
        even: rec.analysis.even,
        high: rec.analysis.high,
        low: rec.analysis.low,
        sumLastDigits: rec.analysis.sumLastDigits,
        consecutive: rec.analysis.consecutive,
        sections: [
          rec.analysis.cnt0s,
          rec.analysis.cnt10s,
          rec.analysis.cnt20s,
          rec.analysis.cnt30s,
          rec.analysis.cnt40s,
        ],
      };
    }

    const sum = sorted.reduce((a, b) => a + b, 0);
    const odd = sorted.filter((n) => n % 2 !== 0).length;
    const even = 6 - odd;
    const low = sorted.filter((n) => n <= 22).length;
    const high = 6 - low;
    const ac = LotteryAnalyzer.calculateArithmeticComplexity(sorted);
    const sumLastDigits = sorted.reduce((a, b) => a + (b % 10), 0);
    let consecutive = 0;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - sorted[i - 1] === 1) consecutive += 1;
    }
    const sections: [number, number, number, number, number] = [
      sorted.filter((n) => n >= 1 && n <= 9).length,
      sorted.filter((n) => n >= 10 && n <= 19).length,
      sorted.filter((n) => n >= 20 && n <= 29).length,
      sorted.filter((n) => n >= 30 && n <= 39).length,
      sorted.filter((n) => n >= 40 && n <= 45).length,
    ];

    return {
      episode: rec.episode,
      numbers: sorted,
      bonusNumber: rec.bonusNumber,
      ac,
      sum,
      odd,
      even,
      high,
      low,
      sumLastDigits,
      consecutive,
      sections,
    };
  }

  static calculate(records: WinningNumberRecord[]): QuantAnalysisMetadata {
    if (records.length === 0) {
      throw new Error(
        'Cannot compute quantitative analysis with empty records',
      );
    }

    const sortedRecords = [...records]
      .sort((a, b) => a.episode - b.episode)
      .map((r) => QuantAnalysisCalculator.computeEpisodeStats(r));

    const total = sortedRecords.length;
    const current = sortedRecords[total - 1];
    const previous = total >= 2 ? sortedRecords[total - 2] : current;

    const avg = (getter: (s: ComputedEpisodeStats) => number) =>
      sortedRecords.reduce((acc, s) => acc + getter(s), 0) / total;

    const acAvg = avg((s) => s.ac);
    const sumAvg = avg((s) => s.sum);
    const oddAvg = avg((s) => s.odd);
    const highAvg = avg((s) => s.high);
    const sumLastDigitsAvg = avg((s) => s.sumLastDigits);
    const consecutiveAvg = avg((s) => s.consecutive);

    const sumVariance =
      sortedRecords.reduce((acc, s) => acc + Math.pow(s.sum - sumAvg, 2), 0) /
      total;
    const sumStdDev = Math.sqrt(sumVariance) || 1;
    const zScore = round2((current.sum - sumAvg) / sumStdDev);

    const sections: QuantSectionDelta[] = SECTION_LABELS.map((label, idx) => {
      const sectionAvg = round2(avg((s) => s.sections[idx]));
      const currentCount = current.sections[idx];
      const diffFromAvg = round2(currentCount - sectionAvg);
      return {
        label,
        currentCount,
        allTimeAvg: sectionAvg,
        diffFromAvg,
        direction: getDirection(diffFromAvg),
      };
    });

    const recentSlice = sortedRecords.slice(-10);
    const recentTrend: QuantTrendPoint[] = recentSlice.map((s) => ({
      episode: s.episode,
      ac: s.ac,
      sum: s.sum,
      odd: s.odd,
      even: s.even,
    }));

    // Mean-reversion forecast for next round
    const recentAcAvg =
      recentSlice.reduce((a, s) => a + s.ac, 0) / recentSlice.length;
    const recentSumAvg =
      recentSlice.reduce((a, s) => a + s.sum, 0) / recentSlice.length;
    const recentOddAvg =
      recentSlice.reduce((a, s) => a + s.odd, 0) / recentSlice.length;

    const targetAcCenter =
      recentAcAvg < acAvg ? Math.ceil(acAvg) : Math.floor(acAvg);
    const targetAcRange: [number, number] = [
      Math.max(5, Math.min(8, targetAcCenter - 1)),
      Math.min(10, Math.max(8, targetAcCenter + 1)),
    ];

    // Pull sum toward all-time mean if recent 10-round mean drifted
    const sumPull = recentSumAvg > sumAvg ? -8 : 8;
    const targetSumCenter = Math.round(sumAvg + sumPull);
    const targetSumRange: [number, number] = [
      Math.max(95, targetSumCenter - 18),
      Math.min(185, targetSumCenter + 18),
    ];

    const recommendedOddEven =
      recentOddAvg > oddAvg + 0.3
        ? ['2:4', '3:3']
        : recentOddAvg < oddAvg - 0.3
          ? ['4:2', '3:3']
          : ['3:3', '4:2', '2:4'];

    const recentSectionAvgs = SECTION_LABELS.map((label, idx) => {
      const recentAvg =
        recentSlice.reduce((a, s) => a + s.sections[idx], 0) /
        recentSlice.length;
      const allAvg = sections[idx].allTimeAvg;
      return { label, diff: recentAvg - allAvg };
    });

    const underrepresentedSections = recentSectionAvgs
      .filter((s) => s.diff <= -0.15)
      .sort((a, b) => a.diff - b.diff)
      .slice(0, 2)
      .map((s) => s.label);

    const overheatedSections = recentSectionAvgs
      .filter((s) => s.diff >= 0.15)
      .sort((a, b) => b.diff - a.diff)
      .slice(0, 2)
      .map((s) => s.label);

    return {
      schemaVersion: 1,
      type: AI_POST_TYPES.QUANT_ANALYSIS,
      round: current.episode,
      nextRound: current.episode + 1,
      totalRoundsAnalyzed: total,
      winningNumbers: current.numbers,
      bonusNumber: current.bonusNumber,
      metrics: {
        ac: buildMetricDelta(current.ac, previous.ac, acAvg),
        sum: {
          ...buildMetricDelta(current.sum, previous.sum, sumAvg),
          zScore,
        },
        oddCount: buildMetricDelta(current.odd, previous.odd, oddAvg),
        highCount: buildMetricDelta(current.high, previous.high, highAvg),
        sumLastDigits: buildMetricDelta(
          current.sumLastDigits,
          previous.sumLastDigits,
          sumLastDigitsAvg,
        ),
        consecutive: buildMetricDelta(
          current.consecutive,
          previous.consecutive,
          consecutiveAvg,
        ),
      },
      sections,
      recentTrend,
      nextRoundForecast: {
        targetAcRange,
        targetSumRange,
        recommendedOddEven,
        underrepresentedSections,
        overheatedSections,
      },
    };
  }
}
