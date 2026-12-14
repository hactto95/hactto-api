import { CooccurrenceModel } from '../premium/core/cooccurrence-model';
import { SeededRandom } from '../premium/core/seeded-random';
import { evaluateComboPenalty } from '../premium/core/combo-constraints';
import { buildPremiumInsight } from '../premium/core/insight-builder';
import { PremiumFunction, PremiumResult } from '../premium/core/premium-types';
import { computeTemporalContext } from './core/temporal-resonance-core';

/**
 * TEMPORAL_RESONANCE_ULTRA_PREMIUM (시계열 위상·이월 공명)
 * Combines four time-axis dynamics with fixed standard weights:
 * 1) Survival / Hazard overdue ratio (current gap vs empirical mean cycle per ball)
 * 2) Multi-horizon EWMA momentum (5 / 15 / 50 draws, fixed 0.5 / 0.3 / 0.2)
 * 3) Carryover & +/-1 Neighbor transition matrix from latest draw
 * 4) Autocorrelation phase resonance (dominant lag periodicity alignment)
 */
export const temporalResonanceUltraPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);
  const n = data.length;

  // 1-3) Shared survival/hazard overdue ratio, multi-horizon EWMA, carryover/neighbor transition
  const {
    overdueRatio,
    hazardScore,
    momentumScore,
    transitionScore,
    latestDrawSet,
    latestNeighborSet,
  } = computeTemporalContext(data);

  // 4) Autocorrelation phase resonance (lags 2..15)
  const phaseScore = new Float64Array(46);
  const recentWindow = Math.min(n, 120);
  const winStart = Math.max(0, n - recentWindow);
  for (let b = 1; b <= 45; b += 1) {
    const series = new Uint8Array(recentWindow);
    for (let i = 0; i < recentWindow; i += 1) {
      if (data[winStart + i].slice(0, 6).includes(b)) series[i] = 1;
    }
    let bestResonance = 0;
    for (let lag = 2; lag <= Math.min(15, recentWindow - 2); lag += 1) {
      let matches = 0;
      let count = 0;
      for (let t = lag; t < recentWindow; t += 1) {
        if (series[t - lag] === 1) {
          count += 1;
          if (series[t] === 1) matches += 1;
        }
      }
      // If the ball appeared exactly `lag` draws ago, check empirical resonance
      if (count >= 2 && series[recentWindow - lag] === 1) {
        const rate = matches / count;
        if (rate > bestResonance) bestResonance = rate;
      }
    }
    phaseScore[b] = 0.4 + bestResonance * 2.4;
  }

  // Fixed standard composite score per ball
  const compositeBallWeight = new Float64Array(46);
  for (let b = 1; b <= 45; b += 1) {
    compositeBallWeight[b] = Math.max(
      0.15,
      hazardScore[b] * 0.3 +
        momentumScore[b] * 0.25 +
        transitionScore[b] * 0.25 +
        phaseScore[b] * 0.2,
    );
  }

  const balls = Array.from({ length: 45 }, (_, i) => i + 1);
  const priorWeights = balls.map((b) => compositeBallWeight[b]);

  const computeEnergy = (combo: number[]): number => {
    let temporalSum = 0;
    let pairScore = 0;
    let carryCnt = 0;
    let neighborCnt = 0;

    for (let i = 0; i < 6; i += 1) {
      const b = combo[i];
      temporalSum += compositeBallWeight[b];
      if (latestDrawSet.has(b)) carryCnt += 1;
      else if (latestNeighborSet.has(b)) neighborCnt += 1;

      for (let j = i + 1; j < 6; j += 1) {
        pairScore +=
          model.getPMI(b, combo[j]) * 0.7 + model.getLift(b, combo[j]) * 0.35;
      }
    }

    // Softly encourage realistic carryover (0..2) and neighbor (1..3) counts
    const carryPenalty = carryCnt > 2 ? (carryCnt - 2) * 1.1 : 0;
    const neighborPenalty = neighborCnt > 3 ? (neighborCnt - 3) * 0.9 : 0;
    const structuralPenalty = evaluateComboPenalty(combo) * 0.45;

    return -(
      temporalSum * 1.45 +
      pairScore -
      carryPenalty -
      neighborPenalty -
      structuralPenalty
    );
  };

  let state = rng.weightedSampleWithoutReplacement(balls, priorWeights, 6);
  let currentE = computeEnergy(state);
  let bestState = [...state];
  let bestE = currentE;

  const totalSteps = 600;
  for (let step = 0; step < totalSteps; step += 1) {
    const temp = Math.max(0.25, 1.35 * (1 - step / totalSteps));
    const idx = rng.nextInt(0, 5);
    const remaining = balls.filter((b) => !state.includes(b));
    const remWeights = remaining.map((b) => compositeBallWeight[b]);
    const nextBall = rng.weightedSampleWithoutReplacement(
      remaining,
      remWeights,
      1,
    )[0];

    const proposal = [...state];
    proposal[idx] = nextBall;
    proposal.sort((a, b) => a - b);

    const propE = computeEnergy(proposal);
    const dE = propE - currentE;
    if (dE <= 0 || rng.next() < Math.exp(-dE / temp)) {
      state = proposal;
      currentE = propE;
      if (currentE < bestE) {
        bestState = [...state];
        bestE = currentE;
      }
    }
  }

  const avgOverdue = bestState.reduce((acc, b) => acc + overdueRatio[b], 0) / 6;
  const avgMomentum =
    bestState.reduce((acc, b) => acc + momentumScore[b], 0) / 6;
  const avgPhase = bestState.reduce((acc, b) => acc + phaseScore[b], 0) / 6;
  const carryoverCount = bestState.filter((b) => latestDrawSet.has(b)).length;
  const neighborCount = bestState.filter((b) =>
    latestNeighborSet.has(b),
  ).length;

  return {
    numbers: bestState,
    insight: buildPremiumInsight(bestState, model, {
      avgOverdueRatio: Number(avgOverdue.toFixed(2)),
      ewmaMomentumScore: Number((avgMomentum * 50).toFixed(1)),
      carryoverCount,
      neighborCount,
      phaseResonanceScore: Number((avgPhase * 40).toFixed(1)),
    }),
  };
};
