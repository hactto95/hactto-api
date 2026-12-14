import { CooccurrenceModel } from '../premium/core/cooccurrence-model';
import { SeededRandom } from '../premium/core/seeded-random';
import { evaluateComboPenalty } from '../premium/core/combo-constraints';
import { buildPremiumInsight } from '../premium/core/insight-builder';
import { PremiumFunction, PremiumResult } from '../premium/core/premium-types';
import {
  analyzeRegimeState,
  computeSoftAnomalyWeight,
  evaluateCombinationAnomaly,
} from './core/anomaly-regime-core';

/**
 * ANOMALY_REGIME_ULTRA_PREMIUM (이상 감지 상태 적응형)
 * 1) Evaluates current draw regime via Markov transition & adaptive Hazard gap
 *    (NORMAL_REVERSION | CAUTION_BALANCED | EXTREME_ALERT).
 * 2) Builds ball prior weights from PMI + Lift + smoothed empirical probability.
 * 3) Runs simulated-annealing / MCMC refinement combining connectivity energy
 *    with continuous soft anomaly weighting exp(-lambda * penalty) so search space
 *    is never hard-truncated.
 */
export const anomalyRegimeUltraPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);
  const regime = analyzeRegimeState(data);

  // Build smoothed ball prior weights from CooccurrenceModel (PMI + Lift + marginal)
  const ballPrior = new Float64Array(46).fill(0.25);
  ballPrior[0] = 0;

  for (let b = 1; b <= 45; b += 1) {
    const marginal = model.marginalProb[b];
    let pmiPos = 0;
    let liftExcess = 0;
    for (let other = 1; other <= 45; other += 1) {
      if (other === b) continue;
      pmiPos += Math.max(0, model.getPMI(b, other));
      liftExcess += Math.max(0, model.getLift(b, other) - 1);
    }
    ballPrior[b] =
      0.35 + marginal * 18 + (pmiPos / 44) * 1.6 + (liftExcess / 44) * 0.9;
  }

  // Regime-specific soft weighting strength (fixed standard defaults)
  const anomalyWeightScale =
    regime.regimeMode === 'NORMAL_REVERSION'
      ? 4.2
      : regime.regimeMode === 'EXTREME_ALERT'
        ? 3.0
        : 3.4;

  const balls = Array.from({ length: 45 }, (_, i) => i + 1);
  const priorWeights = balls.map((b) => ballPrior[b]);

  const computeEnergy = (combo: number[]) => {
    let pairScore = 0;
    let marginalScore = 0;
    for (let i = 0; i < 6; i += 1) {
      marginalScore += ballPrior[combo[i]];
      for (let j = i + 1; j < 6; j += 1) {
        pairScore +=
          model.getPMI(combo[i], combo[j]) * 1.15 +
          model.getLift(combo[i], combo[j]) * 0.45;
      }
    }

    const evalRes = evaluateCombinationAnomaly(combo);
    const softWeight = computeSoftAnomalyWeight(evalRes, regime.regimeMode);
    const structuralPenalty = evaluateComboPenalty(combo) * 0.35;

    // Lower energy is better; log(softWeight) smoothly penalizes regime mismatch
    const totalScore =
      marginalScore * 0.75 +
      pairScore +
      Math.log(softWeight) * anomalyWeightScale -
      structuralPenalty;

    return { energy: -totalScore, evalRes, softWeight };
  };

  let state = rng.weightedSampleWithoutReplacement(balls, priorWeights, 6);
  let current = computeEnergy(state);
  let bestState = [...state];
  let best = current;

  const totalSteps = 600;
  for (let step = 0; step < totalSteps; step += 1) {
    const temp = Math.max(0.25, 1.4 * (1 - step / totalSteps));
    const idx = rng.nextInt(0, 5);
    const remaining = balls.filter((b) => !state.includes(b));
    const remWeights = remaining.map((b) => ballPrior[b]);
    const nextBall = rng.weightedSampleWithoutReplacement(
      remaining,
      remWeights,
      1,
    )[0];

    const proposal = [...state];
    proposal[idx] = nextBall;
    proposal.sort((a, b) => a - b);

    const prop = computeEnergy(proposal);
    const dE = prop.energy - current.energy;
    if (dE <= 0 || rng.next() < Math.exp(-dE / temp)) {
      state = proposal;
      current = prop;
      if (current.energy < best.energy) {
        bestState = [...state];
        best = current;
      }
    }
  }

  return {
    numbers: bestState,
    insight: buildPremiumInsight(bestState, model, {
      regimeCode: regime.regimeCode,
      currentAnomalyGap: regime.currentGap,
      anomalyHazardRate: Number((regime.currentHazardRate * 100).toFixed(1)),
      markovAnomalyProb: Number((regime.markovAnomalyProb * 100).toFixed(1)),
      candidateCompositeZ: best.evalRes.compositeZ,
      softPenaltyMultiplier: Number((best.softWeight * 100).toFixed(1)),
    }),
  };
};
