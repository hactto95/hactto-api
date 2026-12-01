import { SeededRandom } from './seeded-random';
import { CooccurrenceModel } from './cooccurrence-model';
import { jacobiEigenDecomposition } from './linear-algebra';
import { evaluateComboPenalty, calculateAC } from './combo-constraints';
import { buildPremiumInsight } from './insight-builder';

describe('PREMIUM Mathematical Core', () => {
  const sampleDraws: number[][] = Array.from({ length: 120 }, (_, idx) => {
    const base = (idx * 5) % 40;
    const n3 = ((base + 2) % 43) + 3;
    const n4 = ((base + 9) % 43) + 3;
    const n5 = ((base + 17) % 43) + 3;
    const n6 = ((base + 26) % 43) + 3;
    return [1, 2, n3, n4, n5, n6, 7];
  });

  it('SeededRandom produces deterministic sequence for identical seed', () => {
    const rngA = new SeededRandom(42);
    const rngB = new SeededRandom(42);
    const seqA = Array.from({ length: 10 }, () => rngA.next());
    const seqB = Array.from({ length: 10 }, () => rngB.next());
    expect(seqA).toEqual(seqB);
  });

  it('CooccurrenceModel assigns higher PMI and Lift to frequently co-occurring pair (1, 2)', () => {
    const model = CooccurrenceModel.fromDraws(sampleDraws);
    const pmi1_2 = model.getPMI(1, 2);
    const pmi1_45 = model.getPMI(1, 45);
    expect(pmi1_2).toBeGreaterThan(pmi1_45);
    expect(model.getLift(1, 2)).toBeGreaterThan(1.0);
  });

  it('jacobiEigenDecomposition reconstructs symmetric matrix eigenvalues accurately', () => {
    const sym = [
      [4, 1, 1],
      [1, 3, 0],
      [1, 0, 2],
    ];
    const { eigenvalues, eigenvectors } = jacobiEigenDecomposition(sym, 30);
    expect(eigenvalues.length).toBe(3);
    expect(eigenvalues[0]).toBeGreaterThanOrEqual(eigenvalues[1]);
    expect(eigenvalues[1]).toBeGreaterThanOrEqual(eigenvalues[2]);
    const trace = eigenvalues.reduce((a, b) => a + b, 0);
    expect(trace).toBeCloseTo(9, 3);
    expect(eigenvectors.length).toBe(3);
  });

  it('ComboConstraints computes AC value and low penalty for balanced combo', () => {
    const balanced = [2, 9, 15, 26, 34, 43];
    const skewed = [1, 2, 3, 4, 5, 6];
    expect(calculateAC(balanced)).toBeGreaterThanOrEqual(7);
    expect(evaluateComboPenalty(balanced)).toBeLessThan(
      evaluateComboPenalty(skewed),
    );
  });

  it('buildPremiumInsight returns 0-100 connectivityScore and top 3 pairs', () => {
    const model = CooccurrenceModel.fromDraws(sampleDraws);
    const insight = buildPremiumInsight([1, 2, 10, 20, 30, 40], model, {
      testMetric: 1.234,
    });
    expect(insight.connectivityScore).toBeGreaterThanOrEqual(0);
    expect(insight.connectivityScore).toBeLessThanOrEqual(100);
    expect(insight.topPairs).toHaveLength(3);
    expect(insight.topPairs[0].pair).toEqual([1, 2]);
    expect(insight.metrics.testMetric).toBe(1.23);
  });
});
