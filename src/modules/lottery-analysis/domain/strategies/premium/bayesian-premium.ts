import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const bayesianPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  const priorAlpha = 2.0;
  let bestCombo: number[] = [1, 2, 3, 4, 5, 6];
  let bestPosteriorScore = -Infinity;
  let bestCondLift = 1;

  for (let chain = 0; chain < 30; chain++) {
    // Thompson sample from Dirichlet posterior for each ball
    const theta = new Float64Array(46);
    let thetaSum = 0;
    for (let i = 1; i <= 45; i++) {
      const alphaI = priorAlpha + model.rawCounts[i] * 0.25;
      theta[i] = rng.nextGamma(alphaI);
      thetaSum += theta[i];
    }
    for (let i = 1; i <= 45; i++) {
      theta[i] /= Math.max(1e-9, thetaSum);
    }

    const selected: number[] = [];
    let logProb = 0;

    while (selected.length < 6) {
      const candidates: number[] = [];
      const weights: number[] = [];

      for (let j = 1; j <= 45; j++) {
        if (selected.includes(j)) continue;
        let condBoost = 1.0;
        for (const s of selected) {
          condBoost *= Math.max(0.25, model.getLift(s, j));
        }
        const posteriorWeight = theta[j] * Math.pow(condBoost, 1.35);
        candidates.push(j);
        weights.push(posteriorWeight);
      }

      const nextBall = rng.weightedSampleWithoutReplacement(
        candidates,
        weights,
        1,
      )[0];
      const idx = candidates.indexOf(nextBall);
      const wTotal = weights.reduce((a, b) => a + b, 0);
      logProb += Math.log(Math.max(1e-9, weights[idx] / wTotal));
      selected.push(nextBall);
    }

    const sorted = [...selected].sort((a, b) => a - b);
    let liftSum = 0;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        liftSum += model.getLift(sorted[i], sorted[j]);
      }
    }
    const avgLift = liftSum / 15;
    const score = logProb + avgLift * 3.0 - evaluateComboPenalty(sorted) * 0.4;

    if (score > bestPosteriorScore) {
      bestPosteriorScore = score;
      bestCombo = sorted;
      bestCondLift = avgLift;
    }
  }

  return {
    numbers: bestCombo,
    insight: buildPremiumInsight(bestCombo, model, {
      posteriorLogProb: Math.abs(bestPosteriorScore),
      avgConditionalLift: bestCondLift,
      dirichletConcentration: priorAlpha + model.totalWeight * 0.05,
    }),
  };
};
