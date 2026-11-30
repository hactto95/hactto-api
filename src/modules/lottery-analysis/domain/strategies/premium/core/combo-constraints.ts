export function calculateAC(numbers: number[]): number {
  const sorted = [...numbers].sort((a, b) => a - b);
  const diffs = new Set<number>();
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      diffs.add(sorted[j] - sorted[i]);
    }
  }
  return diffs.size - (sorted.length - 1);
}

/**
 * Returns non-negative structural penalty for a 6-number combination.
 * 0.0 means ideal structural balance (sum 100..175, AC >= 7, odd 2..4, decades spread).
 */
export function evaluateComboPenalty(numbers: number[]): number {
  const sorted = [...numbers].sort((a, b) => a - b);
  let penalty = 0;

  // 1. Sum range penalty (golden interval: 100..175)
  const sum = sorted.reduce((a, b) => a + b, 0);
  if (sum < 100) penalty += ((100 - sum) / 15) ** 2;
  else if (sum > 175) penalty += ((sum - 175) / 15) ** 2;

  // 2. Arithmetic Complexity (AC >= 7)
  const ac = calculateAC(sorted);
  if (ac < 7) penalty += (7 - ac) * 0.85;

  // 3. Odd/Even balance (2..4 odds preferred)
  const oddCount = sorted.filter((n) => n % 2 === 1).length;
  if (oddCount < 2) penalty += (2 - oddCount) * 0.7;
  else if (oddCount > 4) penalty += (oddCount - 4) * 0.7;

  // 4. Consecutive run penalty (avoid >=3 consecutive balls)
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run++;
      if (run >= 3) penalty += 1.2;
    } else {
      run = 1;
    }
  }

  // 5. Decade bucket concentration penalty (max 3 per decade)
  const buckets = [0, 0, 0, 0, 0];
  for (const n of sorted) {
    const b = Math.min(4, Math.floor((n - 1) / 10));
    buckets[b]++;
  }
  for (const count of buckets) {
    if (count > 3) penalty += (count - 3) * 0.9;
  }

  return penalty;
}
