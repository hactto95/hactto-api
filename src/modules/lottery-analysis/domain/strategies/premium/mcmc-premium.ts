import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const mcmcPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  // Hamiltonian energy E(S): lower energy = higher pair PMI + higher triplet synergy + lower constraint violation
  const energy = (combo: number[]): { total: number; triplet: number } => {
    let pmiSum = 0;
    let triplet = 0;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        pmiSum += model.getPMI(combo[i], combo[j]);
        for (let k = j + 1; k < 6; k++) {
          triplet += model.getTripletBonus(combo[i], combo[j], combo[k]) * 20;
        }
      }
    }
    const penalty = evaluateComboPenalty(combo) * 0.6;
    return { total: -(pmiSum + triplet) + penalty, triplet };
  };

  const allBalls = Array.from({ length: 45 }, (_, i) => i + 1);
  let state = rng
    .shuffle(allBalls)
    .slice(0, 6)
    .sort((a, b) => a - b);
  let currentE = energy(state);

  let bestState = [...state];
  let bestE = currentE;

  const totalSteps = 1600;
  const burnIn = 900;
  const beta = 1.85;
  let accepted = 0;

  for (let step = 0; step < totalSteps; step++) {
    if (step > 0 && step % 500 === 0) {
      await new Promise<void>((r) => setImmediate(r));
    }

    const swapIdx = rng.nextInt(0, 5);
    let newBall = rng.nextInt(1, 45);
    while (state.includes(newBall)) newBall = rng.nextInt(1, 45);

    const proposal = [...state];
    proposal[swapIdx] = newBall;
    proposal.sort((a, b) => a - b);

    const propE = energy(proposal);
    const dE = propE.total - currentE.total;

    if (dE <= 0 || rng.next() < Math.exp(-beta * dE)) {
      state = proposal;
      currentE = propE;
      accepted++;
      if (step >= burnIn && currentE.total < bestE.total) {
        bestState = [...state];
        bestE = currentE;
      }
    }
  }

  return {
    numbers: bestState,
    insight: buildPremiumInsight(bestState, model, {
      hamiltonianEnergy: bestE.total,
      acceptanceRate: (accepted / totalSteps) * 100,
      tripletSynergy: bestE.triplet,
    }),
  };
};
