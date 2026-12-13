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

export type ShortsAnomalyTagCode =
  | 'HIGH_SUM'
  | 'LOW_SUM'
  | 'DECADE_CLUSTER'
  | 'EXTREME_HIGH_LOW'
  | 'EXTREME_ODD_EVEN'
  | 'LOW_AC'
  | 'CONSECUTIVE_CLUSTER';

export type ShortsAnomalySeverity = 'NORMAL' | 'CAUTION' | 'EXTREME';

export interface WeeklyAnomalyTagWatchItem {
  code: ShortsAnomalyTagCode;
  label: string;
  criteria: string;
  theoreticalRate: number;
  actualRate: number;
  currentGap: number;
  averageCycle: number | null;
  overdueRatio: number;
}

export interface WeeklyAnomalyData {
  targetEpisode: number;
  latestEpisode: number;
  totalEpisodes: number;
  anomalyCount: number;
  cautionCount: number;
  baseRatePercent: number;
  latestSummary: {
    episode: number;
    numbers: number[];
    severity: ShortsAnomalySeverity;
    isAnomaly: boolean;
    compositeZ: number;
    anomalyScore: number;
    tags: Array<{ code: ShortsAnomalyTagCode; label: string; detail: string }>;
  };
  cycleStats: {
    currentGap: number;
    averageGap: number | null;
    medianGap: number | null;
    lastAnomalyEpisode: number | null;
  };
  thisWeekProbability: {
    /** 독립시행 기준 역대 이상 발생 기본률(%) */
    theoreticalAnomalyPercent: number;
    /** 독립시행 기준 정상 구간 회귀/유지 확률(%) */
    theoreticalNormalPercent: number;
    markovState: 'ANOMALY' | 'NORMAL';
    markovRatePercent: number;
    markovCiLowerPercent: number;
    markovCiUpperPercent: number;
    markovSampleLabel: string;
    currentHazardBinLabel: string;
    hazardRatePercent: number;
    hazardCiLowerPercent: number;
    hazardCiUpperPercent: number;
    hazardSampleLabel: string;
  };
  topWatchedTags: WeeklyAnomalyTagWatchItem[];
  highlightSummary: string;
}

const ANOMALY_THEORETICAL_PARAMS = {
  sum: { mean: 138, std: 31.14 },
  highLowDiff: { mean: 1.87, std: 1.46 },
  oddEvenDiff: { mean: 1.87, std: 1.46 },
  decadeHhi: { mean: 0.289, std: 0.088 },
  ac: { mean: 7.75, std: 1.62 },
} as const;

const ANOMALY_TAG_CATALOG: ReadonlyArray<{
  code: ShortsAnomalyTagCode;
  label: string;
  criteria: string;
  theoreticalRate: number;
}> = [
  {
    code: 'HIGH_SUM',
    label: '초고합계',
    criteria: '총합 ≥ 180',
    theoreticalRate: 9.2,
  },
  {
    code: 'LOW_SUM',
    label: '초저합계',
    criteria: '총합 ≤ 95',
    theoreticalRate: 9.2,
  },
  {
    code: 'DECADE_CLUSTER',
    label: '번호대 편중',
    criteria: '단일 구간 ≥ 4개 또는 빈 구간 ≥ 2 & 최대 ≥ 3',
    theoreticalRate: 13.8,
  },
  {
    code: 'EXTREME_HIGH_LOW',
    label: '극단 고저비',
    criteria: '고저비 6:0 또는 0:6',
    theoreticalRate: 2.9,
  },
  {
    code: 'EXTREME_ODD_EVEN',
    label: '극단 홀짝비',
    criteria: '홀짝비 6:0 또는 0:6',
    theoreticalRate: 2.7,
  },
  {
    code: 'LOW_AC',
    label: '저복잡도(저AC)',
    criteria: 'AC ≤ 4',
    theoreticalRate: 6.8,
  },
  {
    code: 'CONSECUTIVE_CLUSTER',
    label: '연번 밀집',
    criteria: '3연번 이상 또는 연번쌍 ≥ 2개',
    theoreticalRate: 6.9,
  },
];

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function wilsonCI(successes: number, total: number, z = 1.96) {
  if (total <= 0) {
    return { rate: 0, lower: 0, upper: 0 };
  }
  const clamped = Math.max(0, Math.min(successes, total));
  const p = clamped / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin =
    (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / denom;
  return {
    rate: roundTo(p * 100, 1),
    lower: roundTo(Math.max(0, center - margin) * 100, 1),
    upper: roundTo(Math.min(1, center + margin) * 100, 1),
  };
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

  /**
   * 수요일 18:00 정량 이상 감지(WED_EVENING_ANOMALY) 리포트 계산
   * - Hactto 웹 대시보드(/anomaly)의 anomalyAnalysis.ts와 동일한 이론 모수·7대 이상 태그·Wilson CI·Markov·Hazard 기준 적용
   */
  computeWeeklyAnomalyData(
    drawRows: HistoricalDrawRow[],
    targetEpisode: number,
  ): WeeklyAnomalyData {
    const sortedAsc = [...drawRows]
      .filter((r) => Array.isArray(r.numbers) && r.numbers.length >= 6)
      .sort((a, b) => a.episode - b.episode);

    if (sortedAsc.length === 0) {
      return {
        targetEpisode,
        latestEpisode: Math.max(1, targetEpisode - 1),
        totalEpisodes: 0,
        anomalyCount: 0,
        cautionCount: 0,
        baseRatePercent: 0,
        latestSummary: {
          episode: Math.max(1, targetEpisode - 1),
          numbers: [],
          severity: 'NORMAL',
          isAnomaly: false,
          compositeZ: 0,
          anomalyScore: 0,
          tags: [],
        },
        cycleStats: {
          currentGap: 0,
          averageGap: null,
          medianGap: null,
          lastAnomalyEpisode: null,
        },
        thisWeekProbability: {
          theoreticalAnomalyPercent: 0,
          theoreticalNormalPercent: 100,
          markovState: 'NORMAL',
          markovRatePercent: 0,
          markovCiLowerPercent: 0,
          markovCiUpperPercent: 0,
          markovSampleLabel: '0/0회',
          currentHazardBinLabel: '0~2회',
          hazardRatePercent: 0,
          hazardCiLowerPercent: 0,
          hazardCiUpperPercent: 0,
          hazardSampleLabel: '0/0회',
        },
        topWatchedTags: [],
        highlightSummary: '역대 당첨 데이터 집계 중입니다.',
      };
    }

    const tagLabelMap = new Map(
      ANOMALY_TAG_CATALOG.map((t) => [t.code, t.label] as const),
    );

    const analyzed = sortedAsc.map((row) => {
      const main = row.numbers
        .slice(0, 6)
        .slice()
        .sort((a, b) => a - b);
      const sum = main.reduce((acc, n) => acc + n, 0);
      const low = main.filter((n) => n <= 22).length;
      const high = 6 - low;
      const odd = main.filter((n) => n % 2 === 1).length;
      const even = 6 - odd;
      const ac = computeAcValue(main);
      const decadeCounts: [number, number, number, number, number] = [
        main.filter((n) => n <= 9).length,
        main.filter((n) => n >= 10 && n <= 19).length,
        main.filter((n) => n >= 20 && n <= 29).length,
        main.filter((n) => n >= 30 && n <= 39).length,
        main.filter((n) => n >= 40).length,
      ];
      const maxDecade = Math.max(...decadeCounts);
      const emptyDecades = decadeCounts.filter((c) => c === 0).length;
      const decadeHhi = roundTo(
        decadeCounts.reduce((acc, c) => acc + (c / 6) ** 2, 0),
        4,
      );

      let maxRunLen = 1;
      let consecutiveGroups = 0;
      let runLen = 1;
      for (let i = 1; i < main.length; i++) {
        if (main[i] === main[i - 1] + 1) {
          runLen += 1;
        } else {
          if (runLen >= 2) {
            consecutiveGroups += 1;
            maxRunLen = Math.max(maxRunLen, runLen);
          }
          runLen = 1;
        }
      }
      if (runLen >= 2) {
        consecutiveGroups += 1;
        maxRunLen = Math.max(maxRunLen, runLen);
      }

      const zSum =
        (sum - ANOMALY_THEORETICAL_PARAMS.sum.mean) /
        ANOMALY_THEORETICAL_PARAMS.sum.std;
      const zHighLow =
        (Math.abs(high - low) - ANOMALY_THEORETICAL_PARAMS.highLowDiff.mean) /
        ANOMALY_THEORETICAL_PARAMS.highLowDiff.std;
      const zOddEven =
        (Math.abs(odd - even) - ANOMALY_THEORETICAL_PARAMS.oddEvenDiff.mean) /
        ANOMALY_THEORETICAL_PARAMS.oddEvenDiff.std;
      const zDecadeHhi =
        (decadeHhi - ANOMALY_THEORETICAL_PARAMS.decadeHhi.mean) /
        ANOMALY_THEORETICAL_PARAMS.decadeHhi.std;
      const zAc =
        (ac - ANOMALY_THEORETICAL_PARAMS.ac.mean) /
        ANOMALY_THEORETICAL_PARAMS.ac.std;

      const gMagnitude = Math.max(Math.abs(zSum), Math.abs(zHighLow));
      const gParity = Math.abs(zOddEven);
      const gSpatialSpread = Math.abs(zDecadeHhi);
      const gSpacingComplexity = Math.max(0, -zAc);

      const compositeZ = roundTo(
        Math.sqrt(
          (gMagnitude ** 2 +
            gParity ** 2 +
            gSpatialSpread ** 2 +
            gSpacingComplexity ** 2) /
            4,
        ),
        2,
      );

      const tags: Array<{
        code: ShortsAnomalyTagCode;
        label: string;
        detail: string;
      }> = [];
      if (sum >= 180) {
        tags.push({
          code: 'HIGH_SUM',
          label: tagLabelMap.get('HIGH_SUM')!,
          detail: `총합 ${sum}`,
        });
      }
      if (sum <= 95) {
        tags.push({
          code: 'LOW_SUM',
          label: tagLabelMap.get('LOW_SUM')!,
          detail: `총합 ${sum}`,
        });
      }
      if (maxDecade >= 4 || (emptyDecades >= 2 && maxDecade >= 3)) {
        tags.push({
          code: 'DECADE_CLUSTER',
          label: tagLabelMap.get('DECADE_CLUSTER')!,
          detail: `최대 ${maxDecade}개 · 빈구간 ${emptyDecades}`,
        });
      }
      if (low === 6 || high === 6) {
        tags.push({
          code: 'EXTREME_HIGH_LOW',
          label: tagLabelMap.get('EXTREME_HIGH_LOW')!,
          detail: `고저 ${low}:${high}`,
        });
      }
      if (odd === 6 || even === 6) {
        tags.push({
          code: 'EXTREME_ODD_EVEN',
          label: tagLabelMap.get('EXTREME_ODD_EVEN')!,
          detail: `홀짝 ${odd}:${even}`,
        });
      }
      if (ac <= 4) {
        tags.push({
          code: 'LOW_AC',
          label: tagLabelMap.get('LOW_AC')!,
          detail: `AC ${ac}`,
        });
      }
      if (maxRunLen >= 3 || consecutiveGroups >= 2) {
        tags.push({
          code: 'CONSECUTIVE_CLUSTER',
          label: tagLabelMap.get('CONSECUTIVE_CLUSTER')!,
          detail:
            maxRunLen >= 3 ? `${maxRunLen}연번` : `연번 ${consecutiveGroups}쌍`,
        });
      }

      const baseScore = (compositeZ / 2.8) * 100;
      const tagBoost =
        tags.length >= 2 ? (tags.length - 1) * 12 : tags.length === 1 ? 6 : 0;
      const anomalyScore = Math.min(
        100,
        Math.max(0, Math.round(baseScore + tagBoost)),
      );

      let severity: ShortsAnomalySeverity = 'NORMAL';
      if (tags.length >= 2 || compositeZ >= 2.2) {
        severity = 'EXTREME';
      } else if (tags.length === 1 || compositeZ >= 1.7) {
        severity = 'CAUTION';
      }
      const isAnomaly = tags.length >= 2 || compositeZ >= 2.0;

      return {
        episode: row.episode,
        numbers: main,
        severity,
        isAnomaly,
        compositeZ,
        anomalyScore,
        tags,
      };
    });

    const totalEpisodes = analyzed.length;
    const latest = analyzed[totalEpisodes - 1];
    const anomalyEpisodes = analyzed.filter((e) => e.isAnomaly);
    const anomalyCount = anomalyEpisodes.length;
    const cautionCount = analyzed.filter(
      (e) => e.severity === 'CAUTION',
    ).length;
    const baseRatePercent = roundTo((anomalyCount / totalEpisodes) * 100, 1);

    const gaps: number[] = [];
    for (let i = 1; i < anomalyEpisodes.length; i++) {
      gaps.push(anomalyEpisodes[i].episode - anomalyEpisodes[i - 1].episode);
    }
    const sortedGaps = [...gaps].sort((a, b) => a - b);
    const averageGap =
      gaps.length > 0
        ? roundTo(gaps.reduce((a, b) => a + b, 0) / gaps.length, 1)
        : null;
    const medianGap =
      sortedGaps.length === 0
        ? null
        : sortedGaps.length % 2 === 1
          ? sortedGaps[Math.floor(sortedGaps.length / 2)]
          : roundTo(
              (sortedGaps[sortedGaps.length / 2 - 1] +
                sortedGaps[sortedGaps.length / 2]) /
                2,
              1,
            );
    const lastAnomalyEpisode =
      anomalyEpisodes.length > 0
        ? anomalyEpisodes[anomalyEpisodes.length - 1].episode
        : null;
    const currentGap =
      lastAnomalyEpisode !== null ? latest.episode - lastAnomalyEpisode : 0;

    // Markov transitions
    let anomToAnom = 0;
    let anomTotal = 0;
    let normToAnom = 0;
    let normTotal = 0;
    for (let i = 1; i < analyzed.length; i++) {
      if (analyzed[i - 1].isAnomaly) {
        anomTotal += 1;
        if (analyzed[i].isAnomaly) anomToAnom += 1;
      } else {
        normTotal += 1;
        if (analyzed[i].isAnomaly) normToAnom += 1;
      }
    }
    const markovState: 'ANOMALY' | 'NORMAL' = latest.isAnomaly
      ? 'ANOMALY'
      : 'NORMAL';
    const markovSuccesses = markovState === 'ANOMALY' ? anomToAnom : normToAnom;
    const markovDenom = markovState === 'ANOMALY' ? anomTotal : normTotal;
    const markovCi = wilsonCI(markovSuccesses, markovDenom);

    // Adaptive Hazard bins (matching anomalyAnalysis.ts)
    const bins: Array<{
      label: string;
      minGap: number;
      maxGap: number | null;
      count: number;
      total: number;
    }> = [
      { label: '0~2회', minGap: 0, maxGap: 2, count: 0, total: 0 },
      { label: '3~5회', minGap: 3, maxGap: 5, count: 0, total: 0 },
      { label: '6~9회', minGap: 6, maxGap: 9, count: 0, total: 0 },
      { label: '10회+', minGap: 10, maxGap: null, count: 0, total: 0 },
    ];
    let lastAnomIdx = -1;
    for (let i = 0; i < analyzed.length; i++) {
      if (lastAnomIdx >= 0) {
        const elapsedBefore = i - lastAnomIdx - 1;
        const target = bins.find(
          (b) =>
            elapsedBefore >= b.minGap &&
            (b.maxGap === null || elapsedBefore <= b.maxGap),
        );
        if (target) {
          target.total += 1;
          if (analyzed[i].isAnomaly) target.count += 1;
        }
      }
      if (analyzed[i].isAnomaly) lastAnomIdx = i;
    }
    while (bins.length > 1 && bins[bins.length - 1].total < 15) {
      const tail = bins.pop()!;
      const prev = bins[bins.length - 1];
      prev.count += tail.count;
      prev.total += tail.total;
      prev.maxGap = null;
      prev.label = `${prev.minGap}회+`;
    }
    const currentBin =
      bins.find(
        (b) =>
          currentGap >= b.minGap &&
          (b.maxGap === null || currentGap <= b.maxGap),
      ) || bins[0];
    const hazardCi = wilsonCI(currentBin.count, currentBin.total);

    // Top 3 watched anomaly tags sorted by overdue ratio (currentGap / averageCycle)
    const tagWatchList: WeeklyAnomalyTagWatchItem[] = ANOMALY_TAG_CATALOG.map(
      (meta) => {
        const matched = analyzed.filter((e) =>
          e.tags.some((t) => t.code === meta.code),
        );
        const count = matched.length;
        const actualRate = roundTo((count / totalEpisodes) * 100, 1);
        let avgCycle: number | null = null;
        if (matched.length >= 2) {
          let sumGap = 0;
          for (let i = 1; i < matched.length; i++) {
            sumGap += matched[i].episode - matched[i - 1].episode;
          }
          avgCycle = roundTo(sumGap / (matched.length - 1), 1);
        }
        const lastEp =
          matched.length > 0 ? matched[matched.length - 1].episode : null;
        const tagGap =
          lastEp !== null ? latest.episode - lastEp : totalEpisodes;
        const overdueRatio =
          avgCycle && avgCycle > 0 ? roundTo(tagGap / avgCycle, 2) : 0;

        return {
          code: meta.code,
          label: meta.label,
          criteria: meta.criteria,
          theoreticalRate: meta.theoreticalRate,
          actualRate,
          currentGap: tagGap,
          averageCycle: avgCycle,
          overdueRatio,
        };
      },
    )
      .sort(
        (a, b) =>
          b.overdueRatio - a.overdueRatio || b.currentGap - a.currentGap,
      )
      .slice(0, 3);

    const theoreticalNormalPercent = roundTo(
      Math.max(0, 100 - baseRatePercent),
      1,
    );
    const highlightSummary = `역대 이상 발생률 ${baseRatePercent}% · 마지막 이상 이후 ${currentGap}회 경과(평균 주기 ${averageGap ?? '-'}회) · 현재 구간(${currentBin.label}) 관측률 ${hazardCi.rate}%`;

    return {
      targetEpisode,
      latestEpisode: latest.episode,
      totalEpisodes,
      anomalyCount,
      cautionCount,
      baseRatePercent,
      latestSummary: {
        episode: latest.episode,
        numbers: latest.numbers,
        severity: latest.severity,
        isAnomaly: latest.isAnomaly,
        compositeZ: latest.compositeZ,
        anomalyScore: latest.anomalyScore,
        tags: latest.tags,
      },
      cycleStats: {
        currentGap,
        averageGap,
        medianGap,
        lastAnomalyEpisode,
      },
      thisWeekProbability: {
        theoreticalAnomalyPercent: baseRatePercent,
        theoreticalNormalPercent,
        markovState,
        markovRatePercent: markovCi.rate,
        markovCiLowerPercent: markovCi.lower,
        markovCiUpperPercent: markovCi.upper,
        markovSampleLabel: `${markovSuccesses}/${markovDenom}회`,
        currentHazardBinLabel: currentBin.label,
        hazardRatePercent: hazardCi.rate,
        hazardCiLowerPercent: hazardCi.lower,
        hazardCiUpperPercent: hazardCi.upper,
        hazardSampleLabel: `${currentBin.count}/${currentBin.total}회`,
      },
      topWatchedTags: tagWatchList,
      highlightSummary,
    };
  }
}
