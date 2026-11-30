import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const graphNetworkPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  // 1. Compute Personalized PageRank over positive-lift co-occurrence graph
  const damping = 0.85;
  let pr = new Float64Array(46).fill(1 / 45);
  pr[0] = 0;

  const transition: Float64Array[] = Array.from(
    { length: 46 },
    () => new Float64Array(46),
  );
  for (let i = 1; i <= 45; i++) {
    let rowSum = 0;
    for (let j = 1; j <= 45; j++) {
      if (i === j) continue;
      const w = Math.max(0.01, model.getLift(i, j) - 0.7);
      transition[i][j] = w;
      rowSum += w;
    }
    for (let j = 1; j <= 45; j++) {
      transition[i][j] /= Math.max(1e-9, rowSum);
    }
  }

  for (let iter = 0; iter < 30; iter++) {
    const nextPr = new Float64Array(46);
    for (let j = 1; j <= 45; j++) {
      let incoming = 0;
      for (let i = 1; i <= 45; i++) {
        incoming += pr[i] * transition[i][j];
      }
      nextPr[j] = (1 - damping) * model.marginalProb[j] + damping * incoming;
    }
    pr = nextPr;
  }

  // 2. Seed initial 6-clique via PageRank-weighted sampling & refine via 2-opt swap search
  const balls = Array.from({ length: 45 }, (_, i) => i + 1);
  const prWeights = balls.map((b) => Math.pow(Math.max(1e-6, pr[b]), 1.5));

  const cliqueEnergy = (combo: number[]): number => {
    let e = 0;
    for (let i = 0; i < 6; i++) {
      e += pr[combo[i]] * 25;
      for (let j = i + 1; j < 6; j++) {
        e +=
          model.getPMI(combo[i], combo[j]) + model.getLift(combo[i], combo[j]);
      }
    }
    return e - evaluateComboPenalty(combo) * 0.5;
  };

  let current = rng.weightedSampleWithoutReplacement(balls, prWeights, 6);
  let currentScore = cliqueEnergy(current);

  for (let step = 0; step < 180; step++) {
    const replaceIdx = rng.nextInt(0, 5);
    const remaining = balls.filter((b) => !current.includes(b));
    const candidateBall = rng.weightedSampleWithoutReplacement(
      remaining,
      remaining.map((b) => pr[b]),
      1,
    )[0];
    const proposal = [...current];
    proposal[replaceIdx] = candidateBall;
    proposal.sort((a, b) => a - b);
    const propScore = cliqueEnergy(proposal);
    if (propScore > currentScore) {
      current = proposal;
      currentScore = propScore;
    }
  }

  const pageRankMass = current.reduce((acc, b) => acc + pr[b], 0) * 100;
  let liftSum = 0;
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      liftSum += model.getLift(current[i], current[j]);
    }
  }

  return {
    numbers: current,
    insight: buildPremiumInsight(current, model, {
      pageRankMass,
      cliqueDensity: currentScore,
      avgPairLift: liftSum / 15,
    }),
  };
};
