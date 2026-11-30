import { CooccurrenceModel } from './core/cooccurrence-model';
import { SeededRandom } from './core/seeded-random';
import { evaluateComboPenalty } from './core/combo-constraints';
import { buildPremiumInsight } from './core/insight-builder';
import { PremiumFunction, PremiumResult } from './core/premium-types';

export const mutualInformationPremium: PremiumFunction = async (
  data,
  ctx,
): Promise<PremiumResult> => {
  const rng = ctx?.rng ?? new SeededRandom();
  const model = ctx?.model ?? CooccurrenceModel.fromDraws(data);

  // Build Chow-Liu Maximum Weight Spanning Tree over 45 balls using Kruskal's algorithm
  const edges: { u: number; v: number; mi: number }[] = [];
  for (let u = 1; u <= 45; u++) {
    for (let v = u + 1; v <= 45; v++) {
      edges.push({ u, v, mi: model.getMI(u, v) + model.getPMI(u, v) * 0.05 });
    }
  }
  edges.sort((a, b) => b.mi - a.mi);

  const parent = Array.from({ length: 46 }, (_, i) => i);
  const find = (x: number): number =>
    parent[x] === x ? x : (parent[x] = find(parent[x]));

  const adj: Map<number, { to: number; weight: number }[]> = new Map();
  for (let i = 1; i <= 45; i++) adj.set(i, []);

  for (const e of edges) {
    const ru = find(e.u);
    const rv = find(e.v);
    if (ru !== rv) {
      parent[ru] = rv;
      adj.get(e.u)!.push({ to: e.v, weight: Math.max(1e-5, e.mi) });
      adj.get(e.v)!.push({ to: e.u, weight: Math.max(1e-5, e.mi) });
    }
  }

  // Evaluate 40 stochastic connected 6-node subtrees grown from high-MI seeds
  let bestCombo: number[] = [1, 2, 3, 4, 5, 6];
  let bestScore = -Infinity;
  let bestMiSum = 0;

  for (let trial = 0; trial < 40; trial++) {
    const startNode = rng.nextInt(1, 45);
    const chosen = new Set<number>([startNode]);

    while (chosen.size < 6) {
      const frontier: { node: number; w: number }[] = [];
      for (const u of chosen) {
        for (const nb of adj.get(u) || []) {
          if (!chosen.has(nb.to)) {
            let pairBonus = 0;
            for (const c of chosen) {
              pairBonus += Math.max(0, model.getPMI(c, nb.to));
            }
            frontier.push({
              node: nb.to,
              w: Math.max(1e-4, nb.weight * 10 + pairBonus),
            });
          }
        }
      }
      if (frontier.length === 0) {
        chosen.add(rng.nextInt(1, 45));
      } else {
        const picked = rng.weightedSampleWithoutReplacement(
          frontier.map((f) => f.node),
          frontier.map((f) => f.w),
          1,
        )[0];
        chosen.add(picked);
      }
    }

    const combo = Array.from(chosen).sort((a, b) => a - b);
    let miSum = 0;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        miSum +=
          model.getMI(combo[i], combo[j]) * 100 +
          model.getPMI(combo[i], combo[j]);
      }
    }
    const penalty = evaluateComboPenalty(combo);
    const score = miSum - penalty * 0.45;
    if (score > bestScore) {
      bestScore = score;
      bestCombo = combo;
      bestMiSum = miSum;
    }
  }

  let liftSum = 0;
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      liftSum += model.getLift(bestCombo[i], bestCombo[j]);
    }
  }

  return {
    numbers: bestCombo,
    insight: buildPremiumInsight(bestCombo, model, {
      totalMutualInfo: bestMiSum,
      treeEdgeLift: liftSum / 15,
      constraintScore: Math.max(0, 100 - evaluateComboPenalty(bestCombo) * 12),
    }),
  };
};
