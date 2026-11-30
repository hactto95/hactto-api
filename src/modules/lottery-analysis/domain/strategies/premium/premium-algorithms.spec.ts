import { PremiumType } from '../../enums/premium-type';
import { PremiumCommand } from '../../services/executor/commands/premium-command';
import { SeededRandom } from './core/seeded-random';
import { CooccurrenceModel } from './core/cooccurrence-model';

describe('7 PREMIUM Algorithms Suite', () => {
  const rngFixture = new SeededRandom(20261201);
  const historicalDraws: number[][] = Array.from({ length: 200 }, () => {
    const pool = Array.from({ length: 45 }, (_, i) => i + 1);
    return rngFixture.shuffle(pool).slice(0, 7);
  });

  const allTypes = Object.values(PremiumType);

  it.each(allTypes)(
    '%s returns 6 unique sorted numbers in [1..45] and valid insight within budget',
    async (type) => {
      const start = Date.now();
      const command = new PremiumCommand(type, historicalDraws, {
        rng: new SeededRandom(12345),
        model: CooccurrenceModel.fromDraws(historicalDraws),
      });
      const result = await command.executeWithInsight();
      const elapsed = Date.now() - start;

      expect(result.numbers).toHaveLength(6);
      expect(new Set(result.numbers).size).toBe(6);
      expect(result.numbers).toEqual(
        [...result.numbers].sort((a, b) => a - b),
      );
      for (const n of result.numbers) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(45);
      }

      expect(result.insight.connectivityScore).toBeGreaterThanOrEqual(10);
      expect(result.insight.connectivityScore).toBeLessThanOrEqual(99);
      expect(result.insight.topPairs).toHaveLength(3);
      expect(
        Object.keys(result.insight.metrics).length,
      ).toBeGreaterThanOrEqual(2);

      const budgetMs = type === PremiumType.ENSEMBLE_PREMIUM ? 1500 : 400;
      expect(elapsed).toBeLessThan(budgetMs);
    },
  );

  it.each(allTypes)(
    '%s is deterministic when given the same seed and gracefully handles empty data',
    async (type) => {
      const model = CooccurrenceModel.fromDraws(historicalDraws);
      const resA = await new PremiumCommand(type, historicalDraws, {
        rng: new SeededRandom(777),
        model,
      }).executeWithInsight();
      const resB = await new PremiumCommand(type, historicalDraws, {
        rng: new SeededRandom(777),
        model,
      }).executeWithInsight();
      expect(resA.numbers).toEqual(resB.numbers);

      const emptyRes = await new PremiumCommand(type, []).execute();
      expect(emptyRes).toHaveLength(6);
    },
  );
});
