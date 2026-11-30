import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const evolutionaryPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  const fitness = (combo: number[]): number => {
    let pmiSum = 0;
    let tripletBonus = 0;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        pmiSum +=
          model.getPMI(combo[i], combo[j]) +
          model.getLift(combo[i], combo[j]) * 0.5;
        for (let k = j + 1; k < 6; k++) {
          tripletBonus +=
            model.getTripletBonus(combo[i], combo[j], combo[k]) * 15;
        }
      }
    }
    return pmiSum + tripletBonus - evaluateComboPenalty(combo) * 0.65;
  };

  const popSize = 120;
  const generations = 45;
  const allBalls = Array.from({ length: 45 }, (_, i) => i + 1);

  let population: { genes: number[]; fit: number }[] = Array.from(
    { length: popSize },
    () => {
      const genes = rng
        .shuffle(allBalls)
        .slice(0, 6)
        .sort((a, b) => a - b);
      return { genes, fit: fitness(genes) };
    },
  );

  population.sort((a, b) => b.fit - a.fit);
  const initialBest = population[0].fit;

  for (let gen = 0; gen < generations; gen++) {
    if (gen > 0 && gen % 20 === 0) {
      await new Promise<void>((r) => setImmediate(r));
    }

    const nextPop: { genes: number[]; fit: number }[] = [
      population[0],
      population[1],
    ];

    const tournament = () => {
      const a = population[rng.nextInt(0, popSize - 1)];
      const b = population[rng.nextInt(0, popSize - 1)];
      return a.fit >= b.fit ? a : b;
    };

    while (nextPop.length < popSize) {
      const p1 = tournament();
      const p2 = tournament();
      const union = Array.from(new Set([...p1.genes, ...p2.genes]));
      const childSet = new Set<number>(rng.shuffle(union).slice(0, 6));
      while (childSet.size < 6) {
        childSet.add(rng.nextInt(1, 45));
      }

      // Mutation
      if (rng.next() < 0.25) {
        const arr = Array.from(childSet);
        arr[rng.nextInt(0, 5)] = rng.nextInt(1, 45);
        childSet.clear();
        for (const v of arr) childSet.add(v);
        while (childSet.size < 6) childSet.add(rng.nextInt(1, 45));
      }

      const genes = Array.from(childSet).sort((a, b) => a - b);
      nextPop.push({ genes, fit: fitness(genes) });
    }

    nextPop.sort((a, b) => b.fit - a.fit);
    population = nextPop;
  }

  // Simulated Annealing local polish on elite solution
  let current = [...population[0].genes];
  let currentFit = population[0].fit;
  let best = [...current];
  let bestFit = currentFit;
  let temp = 1.5;

  for (let step = 0; step < 120; step++) {
    const idx = rng.nextInt(0, 5);
    let candidate = rng.nextInt(1, 45);
    while (current.includes(candidate)) candidate = rng.nextInt(1, 45);
    const proposal = [...current];
    proposal[idx] = candidate;
    proposal.sort((a, b) => a - b);

    const propFit = fitness(proposal);
    const delta = propFit - currentFit;
    if (delta >= 0 || rng.next() < Math.exp(delta / temp)) {
      current = proposal;
      currentFit = propFit;
      if (currentFit > bestFit) {
        best = [...current];
        bestFit = currentFit;
      }
    }
    temp *= 0.96;
  }

  return {
    numbers: best,
    insight: buildPremiumInsight(best, model, {
      bestFitness: bestFit,
      finalTemperature: temp,
      generationGain: bestFit - initialBest,
    }),
  };
};
