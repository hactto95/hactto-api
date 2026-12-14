import { SeededRandom } from '../premium/core/seeded-random';
import { anomalyRegimeUltraPremium } from './anomaly-regime-ultra-premium';
import { temporalResonanceUltraPremium } from './temporal-resonance-ultra-premium';
import { AlgorithmExecutor } from '../../services/algorithm-executor';
import { DomainAlgorithm } from '../../aggregates/algorithm.entity';
import { UltraPremiumType } from '../../enums/ultra-premium-type';

function generateSyntheticDraws(count: number): number[][] {
  const rng = new SeededRandom(123456);
  const balls = Array.from({ length: 45 }, (_, i) => i + 1);
  const draws: number[][] = [];
  for (let i = 0; i < count; i += 1) {
    const picked = rng.weightedSampleWithoutReplacement(
      balls,
      balls.map(() => 1),
      6,
    );
    picked.sort((a, b) => a - b);
    draws.push([...picked, 7]);
  }
  return draws;
}

describe('ULTRA_PREMIUM algorithms & AlgorithmExecutor routing', () => {
  const draws = generateSyntheticDraws(120);

  it('ANOMALY_REGIME_ULTRA_PREMIUM returns 6 unique sorted numbers with regime metrics and deterministic seed', async () => {
    const res1 = await anomalyRegimeUltraPremium(draws, {
      rng: new SeededRandom(42),
    });
    const res2 = await anomalyRegimeUltraPremium(draws, {
      rng: new SeededRandom(42),
    });

    expect(res1.numbers).toEqual(res2.numbers);
    expect(res1.numbers).toHaveLength(6);
    expect(new Set(res1.numbers).size).toBe(6);
    expect([...res1.numbers].sort((a, b) => a - b)).toEqual(res1.numbers);
    for (const n of res1.numbers) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(45);
    }

    expect(res1.insight.connectivityScore).toBeGreaterThanOrEqual(0);
    expect(res1.insight.connectivityScore).toBeLessThanOrEqual(100);
    expect(res1.insight.metrics).toHaveProperty('regimeCode');
    expect(res1.insight.metrics).toHaveProperty('currentAnomalyGap');
    expect(res1.insight.metrics).toHaveProperty('anomalyHazardRate');
    expect(res1.insight.metrics).toHaveProperty('candidateCompositeZ');
    expect(res1.insight.metrics).toHaveProperty('softPenaltyMultiplier');
  });

  it('TEMPORAL_RESONANCE_ULTRA_PREMIUM returns 6 unique sorted numbers with temporal metrics and deterministic seed', async () => {
    const res1 = await temporalResonanceUltraPremium(draws, {
      rng: new SeededRandom(99),
    });
    const res2 = await temporalResonanceUltraPremium(draws, {
      rng: new SeededRandom(99),
    });

    expect(res1.numbers).toEqual(res2.numbers);
    expect(res1.numbers).toHaveLength(6);
    expect(new Set(res1.numbers).size).toBe(6);
    expect([...res1.numbers].sort((a, b) => a - b)).toEqual(res1.numbers);
    for (const n of res1.numbers) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(45);
    }

    expect(res1.insight.metrics).toHaveProperty('avgOverdueRatio');
    expect(res1.insight.metrics).toHaveProperty('ewmaMomentumScore');
    expect(res1.insight.metrics).toHaveProperty('carryoverCount');
    expect(res1.insight.metrics).toHaveProperty('neighborCount');
    expect(res1.insight.metrics).toHaveProperty('phaseResonanceScore');
  });

  it('AlgorithmExecutor routes both _ULTRA_PREMIUM types to UltraPremiumCommand', async () => {
    for (const type of Object.values(UltraPremiumType)) {
      const algo = new DomainAlgorithm(type, 0, type, 'desc', 'ULTRA_PREMIUM');
      const pred = await AlgorithmExecutor.execute(algo, 1200, draws);
      expect(pred.numberSet.numbers).toHaveLength(6);
      expect(pred.insight).toBeDefined();
    }
  });
});
