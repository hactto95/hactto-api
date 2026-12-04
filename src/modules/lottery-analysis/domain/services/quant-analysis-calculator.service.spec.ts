import {
  QuantAnalysisCalculator,
  WinningNumberRecord,
} from './quant-analysis-calculator.service';
import { AI_POST_TYPES } from '../types/ai-post-metadata.types';

describe('QuantAnalysisCalculator', () => {
  const sampleRecords: WinningNumberRecord[] = [
    { episode: 1, numbers: [1, 10, 20, 30, 40, 45], bonusNumber: 7 },
    { episode: 2, numbers: [2, 11, 21, 31, 41, 44], bonusNumber: 8 },
    { episode: 3, numbers: [3, 12, 22, 32, 39, 43], bonusNumber: 9 },
    { episode: 4, numbers: [4, 13, 23, 33, 38, 42], bonusNumber: 10 },
    { episode: 5, numbers: [5, 14, 24, 34, 37, 41], bonusNumber: 11 },
    { episode: 6, numbers: [6, 15, 25, 35, 36, 40], bonusNumber: 12 },
    { episode: 7, numbers: [7, 16, 26, 29, 35, 44], bonusNumber: 13 },
    { episode: 8, numbers: [8, 17, 27, 28, 34, 43], bonusNumber: 14 },
    { episode: 9, numbers: [9, 18, 23, 27, 33, 42], bonusNumber: 15 },
    { episode: 10, numbers: [1, 12, 19, 25, 31, 39], bonusNumber: 16 },
    { episode: 11, numbers: [2, 14, 20, 26, 32, 40], bonusNumber: 17 },
    { episode: 12, numbers: [5, 15, 25, 35, 41, 45], bonusNumber: 18 },
  ];

  it('computes deterministic deltas, directions, sections, trend, and next-round forecast', () => {
    const result = QuantAnalysisCalculator.calculate(sampleRecords);

    expect(result.schemaVersion).toBe(1);
    expect(result.type).toBe(AI_POST_TYPES.QUANT_ANALYSIS);
    expect(result.round).toBe(12);
    expect(result.nextRound).toBe(13);
    expect(result.totalRoundsAnalyzed).toBe(12);
    expect(result.winningNumbers).toEqual([5, 15, 25, 35, 41, 45]);

    // Episode 12 sum = 166 > Episode 11 sum = 134 -> up
    expect(result.metrics.sum.current).toBe(166);
    expect(result.metrics.sum.previous).toBe(134);
    expect(result.metrics.sum.diffFromPrevious).toBe(32);
    expect(result.metrics.sum.directionFromPrevious).toBe('up');
    expect(typeof result.metrics.sum.zScore).toBe('number');

    // Episode 12 oddCount = 6 > Episode 11 oddCount = 0 -> up
    expect(result.metrics.oddCount.current).toBe(6);
    expect(result.metrics.oddCount.previous).toBe(0);
    expect(result.metrics.oddCount.directionFromPrevious).toBe('up');

    expect(result.sections).toHaveLength(5);
    expect(result.recentTrend).toHaveLength(10);
    expect(result.recentTrend[0].episode).toBe(3);
    expect(result.recentTrend[9].episode).toBe(12);

    expect(result.nextRoundForecast.targetAcRange[0]).toBeLessThanOrEqual(
      result.nextRoundForecast.targetAcRange[1],
    );
    expect(result.nextRoundForecast.targetSumRange[0]).toBeLessThan(
      result.nextRoundForecast.targetSumRange[1],
    );
    expect(result.nextRoundForecast.recommendedOddEven.length).toBeGreaterThan(
      0,
    );
  });
});
