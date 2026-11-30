import { CooccurrenceModel } from './cooccurrence-model';
import { PremiumInsight, PremiumPairStrength } from './premium-types';

export function buildPremiumInsight(
  numbers: number[],
  model: CooccurrenceModel,
  rawMetrics: Record<string, number>,
): PremiumInsight {
  const sorted = [...numbers].sort((a, b) => a - b);
  const pairs: {
    pair: [number, number];
    pmi: number;
    lift: number;
    synergy: number;
  }[] = [];

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      const lift = model.getLift(a, b);
      const pmi = model.getPMI(a, b);
      const p11 = model.pairProb[a]?.[b] ?? 0;
      // Synergy combines excess co-occurrence Lift with empirical joint support
      const synergy = lift * (1 + Math.sqrt(p11) * 2.5);
      pairs.push({
        pair: [a, b],
        pmi,
        lift,
        synergy,
      });
    }
  }

  const avgPmi =
    pairs.length > 0
      ? pairs.reduce((acc, p) => acc + p.pmi, 0) / pairs.length
      : 0;
  const z = (avgPmi - model.pmiMean) / model.pmiStd;

  // Sigmoid normalization into [55, 98] range for objective connectivity index
  const sigmoid = 1 / (1 + Math.exp(-z * 1.15));
  const connectivityScore = Math.max(
    10,
    Math.min(99, Math.round(45 + sigmoid * 52)),
  );

  const topPairs: PremiumPairStrength[] = pairs
    .sort((a, b) => b.synergy - a.synergy)
    .slice(0, 3)
    .map((p) => ({
      pair: p.pair,
      strength: Math.round(p.synergy * 100) / 100,
    }));

  const metrics: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawMetrics)) {
    metrics[k] = Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
  }

  return {
    connectivityScore,
    topPairs,
    metrics,
  };
}
