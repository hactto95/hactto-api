import { Injectable } from '@nestjs/common';
import {
  BACKTEST_TOPIC_POOL,
  BacktestTopicItem,
  FACTCHECK_TOPIC_POOL,
  FactcheckTopicItem,
} from '../constants/evening-shorts-topics.constants';

export interface HistoricalDrawRow {
  episode: number;
  numbers: number[];
  bonus: number;
}

export interface HotColdNumberItem {
  number: number;
  count: number;
}

export interface DecadeDistributionItem {
  label: string;
  count: number;
  percent: number;
}

export interface WeeklyTrendData {
  latestEpisode: number;
  recentWindow: number;
  hotTop5: HotColdNumberItem[];
  coldTop5: Array<{ number: number; droughtRounds: number }>;
  decadeSummary: DecadeDistributionItem[];
  highlightNote: string;
}

export interface ExtremeBacktestData {
  topicKey: string;
  title: string;
  hookQuestion: string;
  numbers: number[];
  totalEpisodesTested: number;
  win1: number;
  win2: number;
  win3: number;
  win4: number;
  win5: number;
  totalWins: number;
  bestRankLabel: string;
  winRatePercent: number;
  summaryLine: string;
}

export interface FactcheckData {
  topicKey: string;
  mythTitle: string;
  question: string;
  verdict: 'O' | 'X' | 'CONDITIONAL';
  verdictLabel: string;
  actualPercent: number;
  matchedCount: number;
  totalEpisodes: number;
  evidenceSummary: string;
}

export interface AlgorithmMvpCandidate {
  algorithmType: string;
  algorithmName: string;
  tier: 'PREMIUM' | 'STANDARD';
  numbers: number[];
}

export interface AlgorithmSignalData {
  prevEpisode: number;
  targetEpisode: number;
  prevWinningNumbers: number[];
  prevBonusNumber: number;
  mvpAlgorithmName: string;
  mvpTier: 'PREMIUM' | 'STANDARD';
  mvpNumbers: number[];
  matchedNumbers: number[];
  bonusMatched: boolean;
  matchCount: number;
  isFallback: boolean;
  nextPatternTeaser: string;
}

const PRIMES_UP_TO_45 = new Set([
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43,
]);

export function computeAcValue(numbers: number[]): number {
  const sorted = [...numbers].sort((a, b) => a - b);
  const diffs = new Set<number>();
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      diffs.add(sorted[j] - sorted[i]);
    }
  }
  return diffs.size - (sorted.length - 1);
}

export function pickNextTopicByKey<T extends { topicKey: string }>(
  pool: readonly T[],
  usedTopicKeys: string[],
): { topic: T; cycle: number } {
  if (pool.length === 0) {
    throw new Error('Topic pool cannot be empty');
  }
  const counts = new Map<string, number>();
  for (const item of pool) counts.set(item.topicKey, 0);
  for (const key of usedTopicKeys) {
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const minCount = Math.min(...counts.values());
  const nextTopic =
    pool.find((item) => (counts.get(item.topicKey) || 0) === minCount) ||
    pool[0];
  return { topic: nextTopic, cycle: minCount + 1 };
}

@Injectable()
export class EveningShortsDataService {
  computeWeeklyTrendData(drawRows: HistoricalDrawRow[]): WeeklyTrendData {
    const sortedDesc = [...drawRows].sort((a, b) => b.episode - a.episode);
    const latestEpisode = sortedDesc[0]?.episode || 0;
    const recent10 = sortedDesc.slice(0, 10);
    const recent5 = sortedDesc.slice(0, 5);

    const freqMap = new Map<number, number>();
    for (let n = 1; n <= 45; n++) freqMap.set(n, 0);
    for (const row of recent10) {
      for (const n of row.numbers) {
        freqMap.set(n, (freqMap.get(n) || 0) + 1);
      }
    }

    const hotTop5 = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 5)
      .map(([number, count]) => ({ number, count }));

    const droughtList: Array<{ number: number; droughtRounds: number }> = [];
    for (let n = 1; n <= 45; n++) {
      let drought = 0;
      for (const row of sortedDesc) {
        if (row.numbers.includes(n)) break;
        drought++;
      }
      droughtList.push({ number: n, droughtRounds: drought });
    }
    const coldTop5 = droughtList
      .sort((a, b) => b.droughtRounds - a.droughtRounds || a.number - b.number)
      .slice(0, 5);

    const buckets = [
      { label: '1~9', min: 1, max: 9, count: 0 },
      { label: '10~19', min: 10, max: 19, count: 0 },
      { label: '20~29', min: 20, max: 29, count: 0 },
      { label: '30~39', min: 30, max: 39, count: 0 },
      { label: '40~45', min: 40, max: 45, count: 0 },
    ];
    let totalBalls = 0;
    for (const row of recent5) {
      for (const n of row.numbers) {
        const b = buckets.find((x) => n >= x.min && n <= x.max);
        if (b) {
          b.count++;
          totalBalls++;
        }
      }
    }

    const decadeSummary: DecadeDistributionItem[] = buckets.map((b) => ({
      label: b.label,
      count: b.count,
      percent: totalBalls > 0 ? Math.round((b.count / totalBalls) * 100) : 0,
    }));

    const topDecade = [...decadeSummary].sort((a, b) => b.count - a.count)[0];
    const highlightNote = topDecade
      ? `최근 5회차 ${topDecade.label}번대 강세 (${topDecade.percent}%) · 최장 미출현 ${coldTop5[0]?.number ?? '-'}번 (${coldTop5[0]?.droughtRounds ?? 0}회 연속)`
      : '최근 10회차 HOT/COLD 번호 흐름 요약';

    return {
      latestEpisode,
      recentWindow: recent10.length,
      hotTop5,
      coldTop5,
      decadeSummary,
      highlightNote,
    };
  }

  pickNextBacktestTopic(usedTopicKeys: string[]) {
    return pickNextTopicByKey(BACKTEST_TOPIC_POOL, usedTopicKeys);
  }

  pickNextFactcheckTopic(usedTopicKeys: string[]) {
    return pickNextTopicByKey(FACTCHECK_TOPIC_POOL, usedTopicKeys);
  }

  runExtremeBacktest(
    topic: BacktestTopicItem,
    drawRows: HistoricalDrawRow[],
  ): ExtremeBacktestData {
    let numbers: number[];
    if (topic.numbers === 'DYNAMIC_TOP_FREQ') {
      const freq = new Map<number, number>();
      for (let n = 1; n <= 45; n++) freq.set(n, 0);
      for (const row of drawRows) {
        for (const n of row.numbers) freq.set(n, (freq.get(n) || 0) + 1);
      }
      numbers = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, 6)
        .map(([n]) => n)
        .sort((a, b) => a - b);
    } else if (topic.numbers === 'DYNAMIC_COLDEST_6') {
      const trend = this.computeWeeklyTrendData(drawRows);
      const sortedDesc = [...drawRows].sort((a, b) => b.episode - a.episode);
      const droughts: Array<{ number: number; drought: number }> = [];
      for (let n = 1; n <= 45; n++) {
        let d = 0;
        for (const row of sortedDesc) {
          if (row.numbers.includes(n)) break;
          d++;
        }
        droughts.push({ number: n, drought: d });
      }
      numbers = droughts
        .sort((a, b) => b.drought - a.drought || a.number - b.number)
        .slice(0, 6)
        .map((x) => x.number)
        .sort((a, b) => a - b);
      void trend;
    } else {
      numbers = [...topic.numbers].sort((a, b) => a - b);
    }

    const pickSet = new Set(numbers);
    let win1 = 0;
    let win2 = 0;
    let win3 = 0;
    let win4 = 0;
    let win5 = 0;

    for (const row of drawRows) {
      let match = 0;
      for (const n of row.numbers) {
        if (pickSet.has(n)) match++;
      }
      const bonusMatch = pickSet.has(row.bonus);
      if (match === 6) win1++;
      else if (match === 5 && bonusMatch) win2++;
      else if (match === 5) win3++;
      else if (match === 4) win4++;
      else if (match === 3) win5++;
    }

    const totalWins = win1 + win2 + win3 + win4 + win5;
    const totalEpisodesTested = drawRows.length;
    const winRatePercent =
      totalEpisodesTested > 0
        ? Number(((totalWins / totalEpisodesTested) * 100).toFixed(2))
        : 0;

    let bestRankLabel = '미당첨';
    if (win1 > 0) bestRankLabel = '1등';
    else if (win2 > 0) bestRankLabel = '2등';
    else if (win3 > 0) bestRankLabel = '3등';
    else if (win4 > 0) bestRankLabel = '4등';
    else if (win5 > 0) bestRankLabel = '5등';

    const summaryLine = `역대 ${totalEpisodesTested}회 대입 결과 총 ${totalWins}회 당첨 (최고 ${bestRankLabel}, 당첨률 ${winRatePercent}%)`;

    return {
      topicKey: topic.topicKey,
      title: topic.title,
      hookQuestion: topic.hookQuestion,
      numbers,
      totalEpisodesTested,
      win1,
      win2,
      win3,
      win4,
      win5,
      totalWins,
      bestRankLabel,
      winRatePercent,
      summaryLine,
    };
  }

  computeFactcheckResult(
    topic: FactcheckTopicItem,
    drawRows: HistoricalDrawRow[],
  ): FactcheckData {
    const sortedAsc = [...drawRows].sort((a, b) => a.episode - b.episode);
    const total = sortedAsc.length;
    let matchedCount = 0;
    let denominator = total;

    switch (topic.evaluatorId) {
      case 'CARRYOVER_WEEKLY': {
        denominator = Math.max(0, total - 1);
        for (let i = 1; i < sortedAsc.length; i++) {
          const prevSet = new Set(sortedAsc[i - 1].numbers);
          if (sortedAsc[i].numbers.some((n) => prevSet.has(n))) matchedCount++;
        }
        break;
      }
      case 'CONSECUTIVE_PAIR_RATE': {
        for (const row of sortedAsc) {
          const s = [...row.numbers].sort((a, b) => a - b);
          if (s.some((n, idx) => idx > 0 && n - s[idx - 1] === 1)) {
            matchedCount++;
          }
        }
        break;
      }
      case 'SUM_GOLDEN_120_150': {
        for (const row of sortedAsc) {
          const sum = row.numbers.reduce((a, b) => a + b, 0);
          if (sum >= 120 && sum <= 150) matchedCount++;
        }
        break;
      }
      case 'ODD_EVEN_3_3_MOST_COMMON': {
        for (const row of sortedAsc) {
          const odd = row.numbers.filter((n) => n % 2 !== 0).length;
          if (odd === 3) matchedCount++;
        }
        break;
      }
      case 'BONUS_NEXT_ROUND_CARRYOVER': {
        denominator = Math.max(0, total - 1);
        for (let i = 1; i < sortedAsc.length; i++) {
          if (sortedAsc[i].numbers.includes(sortedAsc[i - 1].bonus)) {
            matchedCount++;
          }
        }
        break;
      }
      case 'ALL_BIRTHDAY_1_31_RATE': {
        for (const row of sortedAsc) {
          if (row.numbers.every((n) => n <= 31)) matchedCount++;
        }
        break;
      }
      case 'HIGH_LOW_3_3_RATE': {
        for (const row of sortedAsc) {
          const low = row.numbers.filter((n) => n <= 22).length;
          if (low === 3) matchedCount++;
        }
        break;
      }
      case 'AC_VALUE_7_OR_HIGHER': {
        for (const row of sortedAsc) {
          if (computeAcValue(row.numbers) >= 7) matchedCount++;
        }
        break;
      }
      case 'SAME_LAST_DIGIT_PAIR': {
        for (const row of sortedAsc) {
          const lastDigits = new Set(row.numbers.map((n) => n % 10));
          if (lastDigits.size < row.numbers.length) matchedCount++;
        }
        break;
      }
      case 'DECADE_40S_APPEARANCE': {
        for (const row of sortedAsc) {
          if (row.numbers.some((n) => n >= 40)) matchedCount++;
        }
        break;
      }
      case 'ALL_ODD_OR_ALL_EVEN_RARE': {
        for (const row of sortedAsc) {
          const odd = row.numbers.filter((n) => n % 2 !== 0).length;
          if (odd === 6 || odd === 0) matchedCount++;
        }
        break;
      }
      case 'PRIME_COUNT_2_TO_3': {
        for (const row of sortedAsc) {
          const primes = row.numbers.filter((n) =>
            PRIMES_UP_TO_45.has(n),
          ).length;
          if (primes === 2 || primes === 3) matchedCount++;
        }
        break;
      }
    }

    const actualPercent =
      denominator > 0
        ? Number(((matchedCount / denominator) * 100).toFixed(1))
        : 0;

    let verdict: 'O' | 'X' | 'CONDITIONAL' = 'CONDITIONAL';
    if (
      topic.evaluatorId === 'ALL_ODD_OR_ALL_EVEN_RARE' ||
      topic.evaluatorId === 'ALL_BIRTHDAY_1_31_RATE'
    ) {
      verdict = actualPercent <= 15 ? 'O' : 'X';
    } else if (topic.evaluatorId === 'ODD_EVEN_3_3_MOST_COMMON') {
      verdict = actualPercent >= 30 ? 'O' : 'CONDITIONAL';
    } else if (topic.evaluatorId === 'BONUS_NEXT_ROUND_CARRYOVER') {
      verdict = actualPercent >= 25 ? 'O' : 'X';
    } else if (actualPercent >= 50) {
      verdict = 'O';
    } else if (actualPercent >= 35) {
      verdict = 'CONDITIONAL';
    } else {
      verdict = 'X';
    }

    const verdictLabel =
      verdict === 'O'
        ? '팩트 (O)'
        : verdict === 'X'
          ? '속설 (X)'
          : '절반의 진실 (△)';

    return {
      topicKey: topic.topicKey,
      mythTitle: topic.mythTitle,
      question: topic.question,
      verdict,
      verdictLabel,
      actualPercent,
      matchedCount,
      totalEpisodes: denominator,
      evidenceSummary: `역대 ${denominator}회 중 ${matchedCount}회 해당 (실제 비율 ${actualPercent}%)`,
    };
  }

  selectAlgorithmMvp(params: {
    prevEpisode: number;
    targetEpisode: number;
    prevWinningNumbers: number[];
    prevBonusNumber: number;
    candidates: AlgorithmMvpCandidate[];
  }): AlgorithmSignalData {
    const winSet = new Set(params.prevWinningNumbers);

    if (params.candidates.length === 0) {
      const sortedPrev = [...params.prevWinningNumbers].sort((a, b) => a - b);
      return {
        prevEpisode: params.prevEpisode,
        targetEpisode: params.targetEpisode,
        prevWinningNumbers: sortedPrev,
        prevBonusNumber: params.prevBonusNumber,
        mvpAlgorithmName: '핵또 AI 밸런스 앙상블',
        mvpTier: 'STANDARD',
        mvpNumbers: [4, 12, 19, 27, 34, 42],
        matchedNumbers: [],
        bonusMatched: false,
        matchCount: 0,
        isFallback: true,
        nextPatternTeaser: `내일 아침 7시 제 ${params.targetEpisode}회 AI 5게임 추천번호(PREMIUM 포함) 공개!`,
      };
    }

    const scored = params.candidates.map((c) => {
      const matchedNumbers = c.numbers
        .filter((n) => winSet.has(n))
        .sort((a, b) => a - b);
      const bonusMatched = c.numbers.includes(params.prevBonusNumber);
      return {
        ...c,
        matchedNumbers,
        bonusMatched,
        matchCount: matchedNumbers.length,
        score:
          matchedNumbers.length * 10 +
          (bonusMatched ? 3 : 0) +
          (c.tier === 'PREMIUM' ? 1 : 0),
      };
    });

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    const sumPrev = params.prevWinningNumbers.reduce((a, b) => a + b, 0);
    const oddPrev = params.prevWinningNumbers.filter((n) => n % 2 !== 0).length;
    const nextPatternTeaser = `직전 ${params.prevEpisode}회 총합 ${sumPrev}·홀짝 ${oddPrev}:${6 - oddPrev} 흐름! 내일 아침 7시 5게임 추천번호에서 확인하세요.`;

    return {
      prevEpisode: params.prevEpisode,
      targetEpisode: params.targetEpisode,
      prevWinningNumbers: [...params.prevWinningNumbers].sort((a, b) => a - b),
      prevBonusNumber: params.prevBonusNumber,
      mvpAlgorithmName: best.algorithmName,
      mvpTier: best.tier,
      mvpNumbers: [...best.numbers].sort((a, b) => a - b),
      matchedNumbers: best.matchedNumbers,
      bonusMatched: best.bonusMatched,
      matchCount: best.matchCount,
      isFallback: false,
      nextPatternTeaser,
    };
  }
}
