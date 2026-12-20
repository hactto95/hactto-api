export interface HistoricalDraw {
  episode: number;
  drawDate: string | null;
  numbers: number[]; // 6 sorted main numbers
  bonus: number;
  rank1WinAmount: number | null;
  rank2WinAmount: number | null;
  rank3WinAmount: number | null;
  rank4WinAmount: number | null;
  rank5WinAmount: number | null;
}

export interface PortfolioBalanceReport {
  totalGames: number;
  uniqueCoverageCount: number;
  coveragePercent: number;
  numberFrequency: Record<number, number>;
  overheatedNumbers: number[];
  sectionDistribution: [number, number, number, number, number];
  balanceScore: number;
  balanceGrade: 'EMPTY' | 'EXCELLENT' | 'GOOD' | 'IMBALANCED';
}

export interface BacktestNearMissItem {
  episode: number;
  drawDate: string | null;
  winningNumbers: number[];
  bonus: number;
  matchCount: number;
  bonusMatched: boolean;
  rank: number | null;
  prizeAmount: number;
}

export interface BacktestSimulationResult {
  numbers: number[];
  totalDraws: number;
  totalCost: number;
  totalPrize: number;
  roiPercent: number;
  rankCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  totalWins: number;
  bestRank: number | null;
  bestEpisode: number | null;
  recent100Wins: number;
  nearMissTop3: BacktestNearMissItem[];
}

export const FALLBACK_RANK_PRIZE: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 2_000_000_000,
  2: 50_000_000,
  3: 1_500_000,
  4: 50_000,
  5: 5_000,
};

export const GAME_UNIT_COST = 1_000;

export function normalizeLottoNumbers(numbers: number[]): number[] {
  if (!Array.isArray(numbers) || numbers.length !== 6) {
    throw new Error('로또 번호는 정확히 6개여야 합니다.');
  }
  const unique = new Set<number>();
  for (const n of numbers) {
    if (!Number.isInteger(n) || n < 1 || n > 45) {
      throw new Error('로또 번호는 1부터 45 사이의 정수여야 합니다.');
    }
    unique.add(n);
  }
  if (unique.size !== 6) {
    throw new Error('중복되지 않은 6개 번호를 입력해 주세요.');
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function buildComboKey(numbers: number[]): string {
  return normalizeLottoNumbers(numbers).join('-');
}

export function getRankFromMatch(
  matchCount: number,
  bonusMatched: boolean,
): 1 | 2 | 3 | 4 | 5 | null {
  if (matchCount === 6) return 1;
  if (matchCount === 5 && bonusMatched) return 2;
  if (matchCount === 5) return 3;
  if (matchCount === 4) return 4;
  if (matchCount === 3) return 5;
  return null;
}

export function resolvePrizeAmount(
  rank: 1 | 2 | 3 | 4 | 5 | null,
  draw?: Pick<
    HistoricalDraw,
    | 'rank1WinAmount'
    | 'rank2WinAmount'
    | 'rank3WinAmount'
    | 'rank4WinAmount'
    | 'rank5WinAmount'
  >,
): number {
  if (!rank) return 0;
  if (draw) {
    const map: Record<1 | 2 | 3 | 4 | 5, number | null> = {
      1: draw.rank1WinAmount,
      2: draw.rank2WinAmount,
      3: draw.rank3WinAmount,
      4: draw.rank4WinAmount,
      5: draw.rank5WinAmount,
    };
    const actual = map[rank];
    if (actual !== null && actual > 0) return actual;
  }
  return FALLBACK_RANK_PRIZE[rank];
}

export function computeNearMissNumbers(
  picked: number[],
  winningMain: number[],
): number[] {
  const winSet = new Set(winningMain);
  const near: number[] = [];
  for (const num of picked) {
    if (winSet.has(num)) continue;
    if (winSet.has(num - 1) || winSet.has(num + 1)) {
      near.push(num);
    }
  }
  return near.sort((a, b) => a - b);
}

export function evaluatePortfolioBalance(
  games: number[][],
): PortfolioBalanceReport {
  const totalGames = games.length;
  if (totalGames === 0) {
    return {
      totalGames: 0,
      uniqueCoverageCount: 0,
      coveragePercent: 0,
      numberFrequency: {},
      overheatedNumbers: [],
      sectionDistribution: [0, 0, 0, 0, 0],
      balanceScore: 0,
      balanceGrade: 'EMPTY',
    };
  }

  const numberFrequency: Record<number, number> = {};
  const sectionDistribution: [number, number, number, number, number] = [
    0, 0, 0, 0, 0,
  ];
  let oddCount = 0;
  let totalBalls = 0;

  for (const game of games) {
    for (const num of game) {
      numberFrequency[num] = (numberFrequency[num] ?? 0) + 1;
      const bucketIdx = Math.min(4, Math.floor((num - 1) / 10));
      sectionDistribution[bucketIdx] += 1;
      if (num % 2 === 1) oddCount += 1;
      totalBalls += 1;
    }
  }

  const uniqueCoverageCount = Object.keys(numberFrequency).length;
  const coveragePercent = Math.round((uniqueCoverageCount / 45) * 100);
  const overheatedNumbers = Object.entries(numberFrequency)
    .filter(([, count]) => count >= 3)
    .map(([n]) => Number(n))
    .sort((a, b) => a - b);

  // 1. Diversity score (40 pts): unique numbers vs max possible for given game count
  const maxPossibleUnique = Math.min(45, totalGames * 6);
  const diversityRatio =
    maxPossibleUnique > 0 ? uniqueCoverageCount / maxPossibleUnique : 0;
  const diversityScore = diversityRatio * 40;

  // 2. Section spread score (30 pts): how many of the 5 ranges are covered & balanced
  const activeSections = sectionDistribution.filter((c) => c > 0).length;
  const expectedPerSection = totalBalls / 5;
  const sectionDeviation =
    sectionDistribution.reduce(
      (acc, count) => acc + Math.abs(count - expectedPerSection),
      0,
    ) / Math.max(1, totalBalls);
  const sectionScore = Math.max(
    0,
    (activeSections / 5) * 18 + (1 - Math.min(1, sectionDeviation)) * 12,
  );

  // 3. Odd/Even balance score (20 pts): closer to 50:50 is higher
  const oddRatio = totalBalls > 0 ? oddCount / totalBalls : 0.5;
  const oddEvenScore = Math.max(0, (1 - Math.abs(oddRatio - 0.5) * 2) * 20);

  // 4. Overheat penalty (10 pts base minus 3 per overheated number)
  const overheatScore = Math.max(0, 10 - overheatedNumbers.length * 3);

  const balanceScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(diversityScore + sectionScore + oddEvenScore + overheatScore),
    ),
  );

  const balanceGrade: PortfolioBalanceReport['balanceGrade'] =
    balanceScore >= 80
      ? 'EXCELLENT'
      : balanceScore >= 60
        ? 'GOOD'
        : 'IMBALANCED';

  return {
    totalGames,
    uniqueCoverageCount,
    coveragePercent,
    numberFrequency,
    overheatedNumbers,
    sectionDistribution,
    balanceScore,
    balanceGrade,
  };
}

export function simulateBacktest(
  inputNumbers: number[],
  draws: HistoricalDraw[],
): BacktestSimulationResult {
  const numbers = normalizeLottoNumbers(inputNumbers);
  const pickSet = new Set(numbers);

  const rankCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let totalPrize = 0;
  let totalWins = 0;
  let bestRank: number | null = null;
  let bestEpisode: number | null = null;
  let recent100Wins = 0;

  const sortedDraws = [...draws].sort((a, b) => b.episode - a.episode);
  const candidates: BacktestNearMissItem[] = [];

  for (let i = 0; i < sortedDraws.length; i++) {
    const draw = sortedDraws[i];
    let matchCount = 0;
    for (const wn of draw.numbers) {
      if (pickSet.has(wn)) matchCount += 1;
    }
    const bonusMatched = pickSet.has(draw.bonus);
    const rank = getRankFromMatch(matchCount, bonusMatched);
    const prizeAmount = resolvePrizeAmount(rank, draw);

    if (rank !== null) {
      rankCounts[rank] += 1;
      totalWins += 1;
      totalPrize += prizeAmount;
      if (i < 100) {
        recent100Wins += 1;
      }
      if (bestRank === null || rank < bestRank) {
        bestRank = rank;
        bestEpisode = draw.episode;
      }
    }

    if (matchCount >= 3 || (matchCount === 2 && bonusMatched)) {
      candidates.push({
        episode: draw.episode,
        drawDate: draw.drawDate,
        winningNumbers: draw.numbers,
        bonus: draw.bonus,
        matchCount,
        bonusMatched,
        rank,
        prizeAmount,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    if (Number(b.bonusMatched) !== Number(a.bonusMatched)) {
      return Number(b.bonusMatched) - Number(a.bonusMatched);
    }
    return b.episode - a.episode;
  });

  const totalDraws = sortedDraws.length;
  const totalCost = totalDraws * GAME_UNIT_COST;
  const roiPercent =
    totalCost > 0
      ? Number((((totalPrize - totalCost) / totalCost) * 100).toFixed(1))
      : 0;

  return {
    numbers,
    totalDraws,
    totalCost,
    totalPrize,
    roiPercent,
    rankCounts,
    totalWins,
    bestRank,
    bestEpisode,
    recent100Wins,
    nearMissTop3: candidates.slice(0, 3),
  };
}

/**
 * 토요일 20:00 ~ 20:50 KST 추첨 집계 경계 구간 판별
 */
export function isSaturdayDrawPendingWindow(now: Date = new Date()): boolean {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  const day = kst.getUTCDay(); // 6 = Saturday
  const hour = kst.getUTCHours();
  const minute = kst.getUTCMinutes();
  return day === 6 && hour === 20 && minute < 50;
}
