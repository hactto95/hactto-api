import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import {
  jacobiEigenDecomposition,
  kMeansPlusPlus,
} from './core/linear-algebra';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const spectralPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  // Build 45x45 symmetric Phi correlation matrix (0-indexed for balls 1..45)
  const phiMat: number[][] = Array.from({ length: 45 }, (_, i) =>
    Array.from({ length: 45 }, (__, j) => model.getPhi(i + 1, j + 1)),
  );

  const { eigenvalues, eigenvectors } = jacobiEigenDecomposition(phiMat, 20);
  const k = 6;

  // Spectral embedding of 45 balls into top-6 eigenvectors
  const embeddings: number[][] = Array.from({ length: 45 }, (_, ballIdx) =>
    Array.from({ length: k }, (__, dim) => {
      const scale = Math.sqrt(Math.max(1e-4, Math.abs(eigenvalues[dim])));
      return eigenvectors[dim][ballIdx] * scale;
    }),
  );

  const clusters = kMeansPlusPlus(embeddings, k, rng, 25);
  const leverage = embeddings.map((vec) =>
    vec.reduce((acc, val) => acc + val * val, 0),
  );

  let bestCombo: number[] = [1, 2, 3, 4, 5, 6];
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < 25; attempt++) {
    const selected: number[] = [];
    for (let c = 0; c < k; c++) {
      const members = Array.from({ length: 45 }, (_, i) => i + 1).filter(
        (ball) => clusters[ball - 1] === c && !selected.includes(ball),
      );
      if (members.length > 0) {
        const weights = members.map((b) => Math.max(1e-4, leverage[b - 1]));
        selected.push(
          rng.weightedSampleWithoutReplacement(members, weights, 1)[0],
        );
      }
    }
    while (selected.length < 6) {
      const remaining = Array.from({ length: 45 }, (_, i) => i + 1).filter(
        (b) => !selected.includes(b),
      );
      selected.push(
        rng.weightedSampleWithoutReplacement(
          remaining,
          remaining.map((b) => leverage[b - 1]),
          1,
        )[0],
      );
    }

    const sorted = [...selected].sort((a, b) => a - b);
    let pmiSum = 0;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        pmiSum += model.getPMI(sorted[i], sorted[j]);
      }
    }
    const score =
      pmiSum +
      sorted.reduce((acc, b) => acc + leverage[b - 1], 0) -
      evaluateComboPenalty(sorted) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      bestCombo = sorted;
    }
  }

  const totalVar = eigenvalues.reduce((acc, v) => acc + Math.abs(v), 0);
  const topVar = eigenvalues
    .slice(0, k)
    .reduce((acc, v) => acc + Math.abs(v), 0);

  return {
    numbers: bestCombo,
    insight: buildPremiumInsight(bestCombo, model, {
      explainedVariance: (topVar / Math.max(1e-9, totalVar)) * 100,
      spectralGap: Math.abs(eigenvalues[0] - (eigenvalues[1] ?? 0)),
      clusterCohesion: bestScore,
    }),
  };
};
