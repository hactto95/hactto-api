import { Injectable } from '@nestjs/common';
import { getShortAlgorithmName } from '../../../lottery-analysis/domain/constants/algorithm-display-names';

export type UserWinnerSourceType = 'ALGORITHM' | 'PERSONAL';
export type UserWinnerTier = 'PREMIUM' | 'STANDARD' | 'PERSONAL';

export interface UserPredictionCandidateInput {
  id: number;
  userId: string;
  numbers: number[];
  sourceType: UserWinnerSourceType;
  algorithmType?: string | null;
  tier: UserWinnerTier;
  createdAt: Date;
}

export interface UserWinnerFeaturedEntry {
  id: number;
  displayName: string;
  createdAtLabel: string;
  rank: 1 | 2 | 3 | 4 | 5 | null;
  rankLabel: string;
  matchedCount: number;
  bonusMatched: boolean;
  numbers: number[];
  matchedNumbers: number[];
  sourceType: UserWinnerSourceType;
  shortLabel: string;
  tier: UserWinnerTier;
}

export interface DrawDifficultyProfile {
  sum: number;
  oddCount: number;
  evenCount: number;
  consecutivePairs: number;
  carryOverCount: number;
  missingDecades: string[];
  decadeCounts: {
    d1: number;
    d10: number;
    d20: number;
    d30: number;
    d40: number;
  };
}

export interface SaturdayUserWinnersPayload {
  episode: number;
  mode: 'WINNERS' | 'NEAR_MISS';
  winningNumbers: number[];
  bonusNumber: number;
  totalGeneratedGames: number;
  totalWinners: number;
  bestRank: 1 | 2 | 3 | 4 | 5 | null;
  rankCounts: {
    rank1: number;
    rank2: number;
    rank3: number;
    rank4: number;
    rank5: number;
  };
  nearMissCount: number;
  maxMatchCount: number;
  drawProfile: DrawDifficultyProfile;
  featuredEntries: UserWinnerFeaturedEntry[];
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_KR = ['일', '월', '화', '수', '목', '금', '토'] as const;

const TIER_PRIORITY: Record<UserWinnerTier, number> = {
  PREMIUM: 0,
  STANDARD: 1,
  PERSONAL: 2,
};

/**
 * 전 등수 동일: 첫 글자 강화 마스킹 (예: '행운아' -> '행***님').
 * 닉네임이 비어있거나 금칙어/부적절 필터에 걸리면 실제 DB 조합 ID('조합 #1842')로 안전 폴백.
 */
export function maskNicknameStrict(
  nickname: string | null | undefined,
  recordId: number,
  isBlocked?: (value: string) => boolean,
): string {
  const trimmed = String(nickname || '').trim();
  if (!trimmed) {
    return `조합 #${recordId}`;
  }
  if (isBlocked && isBlocked(trimmed)) {
    return `조합 #${recordId}`;
  }
  const chars = Array.from(trimmed);
  if (chars.length === 0) {
    return `조합 #${recordId}`;
  }
  return `${chars[0]}***님`;
}

/**
 * KST 기준 생성 시각 요약 라벨 (예: '금 14:22 생성').
 */
export function formatCreatedAtKstLabel(createdAt: Date | string): string {
  const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return '추첨 전 생성';
  }
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  const dayLabel = DAY_KR[kst.getUTCDay()];
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const mm = String(kst.getUTCMinutes()).padStart(2, '0');
  return `${dayLabel} ${hh}:${mm} 생성`;
}

export function evaluateLottoMatch(
  numbers: number[],
  winningNumbers: number[],
  bonusNumber: number,
): {
  matchedNumbers: number[];
  matchedCount: number;
  bonusMatched: boolean;
  rank: 1 | 2 | 3 | 4 | 5 | null;
  rankLabel: string;
} {
  const winSet = new Set(winningNumbers);
  const matchedNumbers = numbers
    .filter((n) => winSet.has(n))
    .sort((a, b) => a - b);
  const matchedCount = matchedNumbers.length;
  const bonusMatched = numbers.includes(bonusNumber);

  let rank: 1 | 2 | 3 | 4 | 5 | null = null;
  let rankLabel = '미당첨';

  if (matchedCount === 6) {
    rank = 1;
    rankLabel = '1등 당첨';
  } else if (matchedCount === 5 && bonusMatched) {
    rank = 2;
    rankLabel = '2등 당첨';
  } else if (matchedCount === 5) {
    rank = 3;
    rankLabel = '3등 당첨';
  } else if (matchedCount === 4) {
    rank = 4;
    rankLabel = '4등 당첨';
  } else if (matchedCount === 3) {
    rank = 5;
    rankLabel = '5등 당첨';
  } else if (matchedCount === 2) {
    rankLabel = '아차상 (2적중)';
  } else if (matchedCount === 1) {
    rankLabel = '1개 적중';
  }

  return {
    matchedNumbers,
    matchedCount,
    bonusMatched,
    rank,
    rankLabel,
  };
}

export function computeDrawDifficultyProfile(
  winningNumbers: number[],
  prevWinningNumbers: number[] = [],
): DrawDifficultyProfile {
  const sorted = [...winningNumbers].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  const oddCount = sorted.filter((n) => n % 2 === 1).length;
  const evenCount = sorted.length - oddCount;

  let consecutivePairs = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] === 1) {
      consecutivePairs++;
    }
  }

  const prevSet = new Set(prevWinningNumbers);
  const carryOverCount = sorted.filter((n) => prevSet.has(n)).length;

  const decadeCounts = {
    d1: sorted.filter((n) => n >= 1 && n <= 9).length,
    d10: sorted.filter((n) => n >= 10 && n <= 19).length,
    d20: sorted.filter((n) => n >= 20 && n <= 29).length,
    d30: sorted.filter((n) => n >= 30 && n <= 39).length,
    d40: sorted.filter((n) => n >= 40 && n <= 45).length,
  };

  const missingDecades: string[] = [];
  if (decadeCounts.d1 === 0) missingDecades.push('단번대');
  if (decadeCounts.d10 === 0) missingDecades.push('10번대');
  if (decadeCounts.d20 === 0) missingDecades.push('20번대');
  if (decadeCounts.d30 === 0) missingDecades.push('30번대');
  if (decadeCounts.d40 === 0) missingDecades.push('40번대');

  return {
    sum,
    oddCount,
    evenCount,
    consecutivePairs,
    carryOverCount,
    missingDecades,
    decadeCounts,
  };
}

@Injectable()
export class SaturdayUserWinnersService {
  buildPayload(params: {
    episode: number;
    winningNumbers: number[];
    bonusNumber: number;
    prevWinningNumbers?: number[];
    candidates: UserPredictionCandidateInput[];
    nicknameByUserId: Map<string, string | null>;
    isNicknameBlocked?: (value: string) => boolean;
  }): SaturdayUserWinnersPayload {
    const sortedWinning = [...params.winningNumbers].sort((a, b) => a - b);
    const drawProfile = computeDrawDifficultyProfile(
      sortedWinning,
      params.prevWinningNumbers || [],
    );

    const rankCounts = {
      rank1: 0,
      rank2: 0,
      rank3: 0,
      rank4: 0,
      rank5: 0,
    };

    let nearMissCount = 0;
    let maxMatchCount = 0;

    const evaluated = params.candidates.map((cand) => {
      const sortedNums = [...cand.numbers].sort((a, b) => a - b);
      const match = evaluateLottoMatch(
        sortedNums,
        sortedWinning,
        params.bonusNumber,
      );

      if (match.matchedCount > maxMatchCount) {
        maxMatchCount = match.matchedCount;
      }

      if (match.rank === 1) rankCounts.rank1++;
      else if (match.rank === 2) rankCounts.rank2++;
      else if (match.rank === 3) rankCounts.rank3++;
      else if (match.rank === 4) rankCounts.rank4++;
      else if (match.rank === 5) rankCounts.rank5++;
      else if (match.matchedCount === 2) nearMissCount++;

      return {
        cand,
        sortedNums,
        match,
      };
    });

    const totalWinners =
      rankCounts.rank1 +
      rankCounts.rank2 +
      rankCounts.rank3 +
      rankCounts.rank4 +
      rankCounts.rank5;

    let bestRank: 1 | 2 | 3 | 4 | 5 | null = null;
    if (rankCounts.rank1 > 0) bestRank = 1;
    else if (rankCounts.rank2 > 0) bestRank = 2;
    else if (rankCounts.rank3 > 0) bestRank = 3;
    else if (rankCounts.rank4 > 0) bestRank = 4;
    else if (rankCounts.rank5 > 0) bestRank = 5;

    const mode: 'WINNERS' | 'NEAR_MISS' =
      totalWinners > 0 ? 'WINNERS' : 'NEAR_MISS';

    const pool =
      mode === 'WINNERS'
        ? evaluated.filter((item) => item.match.rank !== null)
        : nearMissCount > 0
          ? evaluated.filter((item) => item.match.matchedCount === 2)
          : evaluated.filter((item) => item.match.matchedCount === 1);

    pool.sort((a, b) => {
      const rankA = a.match.rank ?? 99;
      const rankB = b.match.rank ?? 99;
      if (rankA !== rankB) return rankA - rankB;
      if (b.match.matchedCount !== a.match.matchedCount) {
        return b.match.matchedCount - a.match.matchedCount;
      }
      if (a.match.bonusMatched !== b.match.bonusMatched) {
        return a.match.bonusMatched ? -1 : 1;
      }
      const tierDiff = TIER_PRIORITY[a.cand.tier] - TIER_PRIORITY[b.cand.tier];
      if (tierDiff !== 0) return tierDiff;
      return a.cand.createdAt.getTime() - b.cand.createdAt.getTime();
    });

    const maxFeatured = mode === 'WINNERS' ? 4 : 3;
    const seenComboKeys = new Set<string>();
    const featuredEntries: UserWinnerFeaturedEntry[] = [];

    for (const item of pool) {
      if (featuredEntries.length >= maxFeatured) break;
      const comboKey = item.sortedNums.join(',');
      if (seenComboKeys.has(comboKey)) continue;
      seenComboKeys.add(comboKey);

      const rawNickname = params.nicknameByUserId.get(item.cand.userId) ?? null;
      const displayName = maskNicknameStrict(
        rawNickname,
        item.cand.id,
        params.isNicknameBlocked,
      );
      const shortLabel =
        item.cand.sourceType === 'PERSONAL'
          ? '직접 조합'
          : getShortAlgorithmName(item.cand.algorithmType);

      featuredEntries.push({
        id: item.cand.id,
        displayName,
        createdAtLabel: formatCreatedAtKstLabel(item.cand.createdAt),
        rank: item.match.rank,
        rankLabel: item.match.rankLabel,
        matchedCount: item.match.matchedCount,
        bonusMatched: item.match.bonusMatched,
        numbers: item.sortedNums,
        matchedNumbers: item.match.matchedNumbers,
        sourceType: item.cand.sourceType,
        shortLabel,
        tier: item.cand.tier,
      });
    }

    return {
      episode: params.episode,
      mode,
      winningNumbers: sortedWinning,
      bonusNumber: params.bonusNumber,
      totalGeneratedGames: params.candidates.length,
      totalWinners,
      bestRank,
      rankCounts,
      nearMissCount,
      maxMatchCount,
      drawProfile,
      featuredEntries,
    };
  }
}
