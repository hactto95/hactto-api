import { UltraSlipAnalyzer } from './ultra-slip-analyzer';

describe('UltraSlipAnalyzer', () => {
  const sampleHistory: number[][] = [
    [3, 11, 19, 25, 34, 42],
    [5, 14, 21, 28, 35, 44],
    [2, 9, 18, 27, 36, 41],
    [7, 13, 22, 29, 33, 45],
    [4, 12, 20, 26, 38, 43],
    [1, 15, 23, 30, 37, 40],
    [6, 16, 24, 31, 39, 44],
    [8, 17, 25, 32, 34, 42],
    [3, 10, 19, 28, 35, 41],
    [5, 12, 21, 27, 36, 45],
  ];

  it('analyzes a balanced combination as STABLE/BALANCED with complete breakdown and temporal details', () => {
    const result = UltraSlipAnalyzer.analyze(
      [5, 13, 22, 29, 36, 44],
      sampleHistory,
    );

    expect(result.version).toBe('v1');
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
    expect(['STABLE', 'BALANCED']).toContain(result.riskLevel);
    expect(result.anomaly.zBreakdown).toHaveLength(6);
    expect(result.temporal.perBall).toHaveLength(6);
    // Latest draw is [5, 12, 21, 27, 36, 45]
    // 5 and 36 are carryovers; 13 (12+1), 22 (21+1), 44 (45-1) are neighbors
    expect(result.temporal.carryoverNumbers).toEqual([5, 36]);
    expect(result.temporal.neighborNumbers).toEqual([13, 22, 44]);
  });

  it('flags an extreme combination [1, 2, 3, 4, 5, 6] as VOLATILE anomaly with tags', () => {
    const result = UltraSlipAnalyzer.analyze([1, 2, 3, 4, 5, 6], sampleHistory);

    expect(result.riskLevel).toBe('VOLATILE');
    expect(result.anomaly.isAnomaly).toBe(true);
    expect(result.anomaly.candidateSeverity).toBe('EXTREME');
    expect(result.anomaly.tags).toEqual(
      expect.arrayContaining(['LOW_SUM', 'CONSECUTIVE_CLUSTER']),
    );
  });
});
