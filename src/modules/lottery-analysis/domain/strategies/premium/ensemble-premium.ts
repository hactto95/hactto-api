import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';
import { mutualInformationPremium } from './mutual-information-premium';
import { bayesianPremium } from './bayesian-premium';
import { graphNetworkPremium } from './graph-network-premium';
import { spectralPremium } from './spectral-premium';
import { evolutionaryPremium } from './evolutionary-premium';
import { mcmcPremium } from './mcmc-premium';

export const ensemblePremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  const subModels: PremiumFunction[] = [
    mutualInformationPremium,
    bayesianPremium,
    graphNetworkPremium,
    spectralPremium,
    evolutionaryPremium,
    mcmcPremium,
  ];

  // Run all 6 sub-models sharing the same CooccurrenceModel
  const subResults = await Promise.all(
    subModels.map((fn) =>
      fn(data, {
        rng: new SeededRandom(rng.nextInt(1, 0x7fffffff)),
        model,
      }),
    ),
  );

  // Aggregate Borda Consensus votes across 45 balls
  const bordaVotes = new Float64Array(46).fill(0.2);
  bordaVotes[0] = 0;

  for (const res of subResults) {
    const weight = res.insight.connectivityScore / 50;
    for (const ball of res.numbers) {
      bordaVotes[ball] += 1.5 * weight;
      for (let other = 1; other <= 45; other++) {
        if (other !== ball) {
          bordaVotes[other] += Math.max(0, model.getPMI(ball, other)) * 0.08;
        }
      }
    }
  }

  const balls = Array.from({ length: 45 }, (_, i) => i + 1);
  const priorWeights = balls.map((b) => bordaVotes[b]);

  const consensusEnergy = (combo: number[]): number => {
    let score = 0;
    for (let i = 0; i < 6; i++) {
      score += bordaVotes[combo[i]] * 1.4;
      for (let j = i + 1; j < 6; j++) {
        score +=
          model.getPMI(combo[i], combo[j]) +
          model.getLift(combo[i], combo[j]) * 0.5;
      }
    }
    return -(score - evaluateComboPenalty(combo) * 0.6);
  };

  let state = rng.weightedSampleWithoutReplacement(balls, priorWeights, 6);
  let currentE = consensusEnergy(state);
  let bestState = [...state];
  let bestE = currentE;

  for (let step = 0; step < 500; step++) {
    const idx = rng.nextInt(0, 5);
    const remaining = balls.filter((b) => !state.includes(b));
    const remWeights = remaining.map((b) => bordaVotes[b]);
    const nextBall = rng.weightedSampleWithoutReplacement(
      remaining,
      remWeights,
      1,
    )[0];

    const proposal = [...state];
    proposal[idx] = nextBall;
    proposal.sort((a, b) => a - b);

    const propE = consensusEnergy(proposal);
    const dE = propE - currentE;
    if (dE <= 0 || rng.next() < Math.exp(-2.0 * dE)) {
      state = proposal;
      currentE = propE;
      if (currentE < bestE) {
        bestState = [...state];
        bestE = currentE;
      }
    }
  }

  const agreementCount = subResults.reduce(
    (acc, r) => acc + r.numbers.filter((n) => bestState.includes(n)).length,
    0,
  );

  return {
    numbers: bestState,
    insight: buildPremiumInsight(bestState, model, {
      consensusScore: Math.abs(bestE),
      ensembleAgreement: (agreementCount / 36) * 100,
      refinedEnergy: bestE,
    }),
  };
};
