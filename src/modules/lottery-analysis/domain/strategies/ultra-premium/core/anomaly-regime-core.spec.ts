import {
  analyzeRegimeState,
  computeSoftAnomalyWeight,
  evaluateCombinationAnomaly,
} from './anomaly-regime-core';

describe('anomaly-regime-core (SSOT golden parity with hactto-client/src/utils/anomalyAnalysis.ts)', () => {
  it('evaluates a balanced normal combination as NORMAL with 0 tags', () => {
    const res = evaluateCombinationAnomaly([5, 12, 21, 28, 34, 41]);
    expect(res.metrics.sum).toBe(141);
    expect(res.metrics.low).toBe(3);
    expect(res.metrics.high).toBe(3);
    expect(res.metrics.odd).toBe(3);
    expect(res.metrics.even).toBe(3);
    expect(res.tags).toEqual([]);
    expect(res.severity).toBe('NORMAL');
    expect(res.isAnomaly).toBe(false);
    expect(res.compositeZ).toBeLessThan(1.7);
  });

  it('flags HIGH_SUM, EXTREME_HIGH_LOW, DECADE_CLUSTER, and EXTREME severity identically to client', () => {
    // sum = 234 (>= 180), all >= 23 (EXTREME_HIGH_LOW), 4 numbers in 40s (DECADE_CLUSTER)
    const res = evaluateCombinationAnomaly([31, 35, 41, 42, 43, 45]);
    expect(res.metrics.sum).toBe(237);
    expect(res.tags).toContain('HIGH_SUM');
    expect(res.tags).toContain('EXTREME_HIGH_LOW');
    expect(res.tags).toContain('DECADE_CLUSTER');
    expect(res.tags).toContain('CONSECUTIVE_CLUSTER');
    expect(res.severity).toBe('EXTREME');
    expect(res.isAnomaly).toBe(true);
    expect(res.compositeZ).toBeGreaterThanOrEqual(2.2);
  });

  it('flags LOW_SUM, EXTREME_ODD_EVEN, and LOW_AC accurately', () => {
    // All even, low sum = 42 (<= 95), arithmetic progression -> AC = 0 (<= 4)
    const res = evaluateCombinationAnomaly([2, 4, 6, 8, 10, 12]);
    expect(res.metrics.sum).toBe(42);
    expect(res.metrics.ac).toBe(0);
    expect(res.tags).toContain('LOW_SUM');
    expect(res.tags).toContain('EXTREME_ODD_EVEN');
    expect(res.tags).toContain('LOW_AC');
    expect(res.severity).toBe('EXTREME');
    expect(res.isAnomaly).toBe(true);
  });

  it('computes RegimeStateAnalysis with NORMAL_REVERSION immediately after an anomaly draw', () => {
    const normalDraw = [5, 12, 21, 28, 34, 41];
    const extremeDraw = [31, 35, 41, 42, 43, 45];
    const history = [
      ...Array.from({ length: 20 }, () => normalDraw),
      extremeDraw,
    ];
    const state = analyzeRegimeState(history);
    expect(state.currentState).toBe('ANOMALY');
    expect(state.currentGap).toBe(0);
    expect(state.regimeMode).toBe('NORMAL_REVERSION');
    expect(state.regimeCode).toBe(0);
  });

  it('applies continuous soft penalty in (0, 1] without hard zero cutoffs', () => {
    const normal = evaluateCombinationAnomaly([5, 12, 21, 28, 34, 41]);
    const extreme = evaluateCombinationAnomaly([31, 35, 41, 42, 43, 45]);

    const wNormal = computeSoftAnomalyWeight(normal, 'NORMAL_REVERSION');
    const wExtreme = computeSoftAnomalyWeight(extreme, 'NORMAL_REVERSION');

    expect(wNormal).toBeGreaterThan(wExtreme);
    expect(wExtreme).toBeGreaterThan(0);
    expect(wNormal).toBeLessThanOrEqual(1);
  });
});
