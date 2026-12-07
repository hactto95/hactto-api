import { BadRequestException, Injectable } from '@nestjs/common';
import { LottoSlipPatternAnalyzer } from '../../../lottery-analysis/domain/services/lotto-slip-pattern-analyzer';
import { CooccurrenceModel } from '../../../lottery-analysis/domain/strategies/premium/core/cooccurrence-model';
import { buildPremiumInsight } from '../../../lottery-analysis/domain/strategies/premium/core/insight-builder';
import {
  computeAcValue,
  HistoricalDrawRow,
} from './evening-shorts-data.service';

export interface FridayGameEExtraction {
  label: string;
  numbers: number[];
  sourceName: string;
  tier: 'PREMIUM' | 'STANDARD';
  description?: string;
}

export interface FridayPremiumAnalysisPayload {
  mode?: 'FRIDAY_GAME_E' | 'SUNDAY_WINNING';
  episode: number;
  sourceJobId: string;
  morningVideoId: string | null;
  morningShortsUrl: string | null;
  gameLabel: string;
  algorithmName: string;
  tier: 'PREMIUM' | 'STANDARD';
  numbers: number[];
  bonusNumber?: number;
  profileClassification?: '정석 균형형' | '부분 편중형' | '희귀 이례형';
  stats: {
    sum: number;
    oddCount: number;
    evenCount: number;
    lowCount: number;
    highCount: number;
    acValue: number;
  };
  geometry: {
    shapeType: string;
    shapeSummary: string;
    patternScore: number;
    coverageRatio: number;
    occupiedRows: number;
    occupiedCols: number;
    points: Array<{ number: number; row: number; col: number }>;
    centroid?: { row: number; col: number };
    paths?: {
      sequential: [number, number][];
      mst: [number, number][];
      hull: number[];
    };
  };
  cooccurrence: {
    connectivityScore: number;
    graphDensity: number;
    topPairs: Array<{ pair: [number, number]; strength: number }>;
  };
  historicalSim: {
    totalEpisodesTested: number;
    win1: number;
    win2: number;
    win3: number;
    win4: number;
    win5: number;
    totalWins: number;
    bestRankLabel: string;
  };
  summaryLine: string;
}

const HISTORICAL_SUM_MEAN = 138;
const HISTORICAL_SUM_STD = 31;

export function buildMorningShortsUrl(videoId?: string | null): string | null {
  const trimmed = String(videoId || '').trim();
  return trimmed ? `https://youtube.com/shorts/${trimmed}` : null;
}

export function injectMorningShortsLink(
  description: string,
  morningVideoId?: string | null,
): string {
  const url = buildMorningShortsUrl(morningVideoId);
  if (!url) return description;
  if (description.includes(url)) return description;
  const block = `📌 오늘 아침 7시 공개된 5게임 전체 추천번호 보기:\n${url}\n\n`;
  return `${block}${description}`;
}

export function extractGameEFromRecommendedGames(
  rawRecommendedGames?: string | null,
): FridayGameEExtraction {
  if (!rawRecommendedGames) {
    throw new BadRequestException(
      '금요일 07:00 추천번호(FRI_RECOMMEND)에 recommendedGames 데이터가 없습니다.',
    );
  }

  let parsed: any[];
  try {
    parsed = JSON.parse(rawRecommendedGames);
  } catch {
    throw new BadRequestException(
      '금요일 07:00 추천번호(recommendedGames) JSON 파싱에 실패했습니다.',
    );
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new BadRequestException(
      '금요일 07:00 추천번호 목록이 비어 있습니다.',
    );
  }

  const target =
    parsed.find((g) => g?.label === '게임 E') ||
    parsed.find((g) => g?.tier === 'PREMIUM') ||
    parsed[parsed.length - 1];

  const numbers: number[] = Array.isArray(target?.numbers)
    ? Array.from(
        new Set<number>(
          target.numbers
            .map((v: unknown) => Number(v))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 45),
        ),
      ).sort((a, b) => a - b)
    : [];

  if (numbers.length !== 6) {
    throw new BadRequestException(
      '금요일 게임 E 조합 번호가 6개로 구성되어 있지 않습니다.',
    );
  }

  return {
    label: String(target.label || '게임 E'),
    numbers,
    sourceName: String(target.sourceName || 'AI PREMIUM 엔진'),
    tier: target.tier === 'PREMIUM' ? 'PREMIUM' : 'STANDARD',
    description: target.description ? String(target.description) : undefined,
  };
}

@Injectable()
export class FridayPremiumShortsService {
  analyzeGameE(params: {
    episode: number;
    sourceJobId: string;
    morningVideoId?: string | null;
    gameE: FridayGameEExtraction;
    drawRows: HistoricalDrawRow[];
  }): FridayPremiumAnalysisPayload {
    const sortedNumbers = [...params.gameE.numbers].sort((a, b) => a - b);

    // 1. 7x7 slip geometry analysis (pure domain analyzer, zero HON/DB side effects)
    const geometry = LottoSlipPatternAnalyzer.analyze(sortedNumbers);

    // 2. Co-occurrence model & quantitative PREMIUM insight
    const historicalDraws = params.drawRows.map((d) => d.numbers);
    const model = CooccurrenceModel.fromDraws(historicalDraws);

    let pmiSum = 0;
    let liftSum = 0;
    let phiSum = 0;
    let miSum = 0;
    let positiveEdgeCount = 0;
    let pairCount = 0;

    for (let i = 0; i < sortedNumbers.length; i++) {
      for (let j = i + 1; j < sortedNumbers.length; j++) {
        const a = sortedNumbers[i];
        const b = sortedNumbers[j];
        const pmi = model.getPMI(a, b);
        const lift = model.getLift(a, b);
        const phi = model.getPhi(a, b);
        const mi = model.getMI(a, b);
        pmiSum += pmi;
        liftSum += lift;
        phiSum += phi;
        miSum += mi;
        if (lift >= 1.05) positiveEdgeCount++;
        pairCount++;
      }
    }

    let tripletSum = 0;
    for (let i = 0; i < sortedNumbers.length; i++) {
      for (let j = i + 1; j < sortedNumbers.length; j++) {
        for (let k = j + 1; k < sortedNumbers.length; k++) {
          tripletSum += model.getTripletBonus(
            sortedNumbers[i],
            sortedNumbers[j],
            sortedNumbers[k],
          );
        }
      }
    }

    const marginalLogSum = sortedNumbers.reduce(
      (acc, n) => acc + Math.log(Math.max(1e-6, model.marginalProb[n] ?? 0.13)),
      0,
    );
    const bayesianLogScore = marginalLogSum + pmiSum * 0.35;
    const sum = sortedNumbers.reduce((a, b) => a + b, 0);
    const sumZScore = (sum - HISTORICAL_SUM_MEAN) / HISTORICAL_SUM_STD;
    const graphDensity =
      pairCount > 0
        ? Number(((positiveEdgeCount / pairCount) * 100).toFixed(1))
        : 0;

    const insight = buildPremiumInsight(sortedNumbers, model, {
      avgPmi: pairCount > 0 ? pmiSum / pairCount : 0,
      avgLift: pairCount > 0 ? liftSum / pairCount : 1,
      avgPhi: pairCount > 0 ? phiSum / pairCount : 0,
      totalMi: miSum,
      tripletSupport: tripletSum * 100,
      bayesianLogScore,
      graphDensity,
      sumZScore,
    });

    // 3. Historical win1~win5 simulation
    const pickSet = new Set(sortedNumbers);
    let win1 = 0;
    let win2 = 0;
    let win3 = 0;
    let win4 = 0;
    let win5 = 0;
    for (const row of params.drawRows) {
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
    let bestRankLabel = '미당첨';
    if (win1 > 0) bestRankLabel = '1등';
    else if (win2 > 0) bestRankLabel = '2등';
    else if (win3 > 0) bestRankLabel = '3등';
    else if (win4 > 0) bestRankLabel = '4등';
    else if (win5 > 0) bestRankLabel = '5등';

    const oddCount = sortedNumbers.filter((n) => n % 2 !== 0).length;
    const lowCount = sortedNumbers.filter((n) => n <= 22).length;
    const acValue = computeAcValue(sortedNumbers);

    const morningVideoId = params.morningVideoId || null;
    const morningShortsUrl = buildMorningShortsUrl(morningVideoId);

    const summaryLine = `기하학 패턴 ${geometry.patternScore}점(${geometry.shapeType}) · 동반출현 연결도 ${insight.connectivityScore}점 · 역대 ${params.drawRows.length}회 중 ${totalWins}회 당첨 이력`;

    return {
      mode: 'FRIDAY_GAME_E',
      episode: params.episode,
      sourceJobId: params.sourceJobId,
      morningVideoId,
      morningShortsUrl,
      gameLabel: params.gameE.label,
      algorithmName: params.gameE.sourceName,
      tier: params.gameE.tier,
      numbers: sortedNumbers,
      stats: {
        sum,
        oddCount,
        evenCount: 6 - oddCount,
        lowCount,
        highCount: 6 - lowCount,
        acValue,
      },
      geometry: {
        shapeType: geometry.shapeType,
        shapeSummary: geometry.shapeSummary,
        patternScore: geometry.patternScore,
        coverageRatio: geometry.coverageRatio,
        occupiedRows: geometry.occupiedRows,
        occupiedCols: geometry.occupiedCols,
        points: geometry.points.map((p) => ({
          number: p.num,
          row: p.row,
          col: p.col,
        })),
        centroid: {
          row: Number(geometry.centroid.row.toFixed(2)),
          col: Number(geometry.centroid.col.toFixed(2)),
        },
        paths: {
          sequential: geometry.paths.sequential,
          mst: geometry.paths.mst,
          hull: geometry.paths.hull,
        },
      },
      cooccurrence: {
        connectivityScore: insight.connectivityScore,
        graphDensity,
        topPairs: insight.topPairs.slice(0, 3).map((tp) => ({
          pair: tp.pair,
          strength: Number((tp.strength ?? 1).toFixed(2)),
        })),
      },
      historicalSim: {
        totalEpisodesTested: params.drawRows.length,
        win1,
        win2,
        win3,
        win4,
        win5,
        totalWins,
        bestRankLabel,
      },
      summaryLine,
    };
  }

  /**
   * 일요일 20:00 (SUN_WINNING_PREMIUM): 실제 추첨된 N회 1등 당첨번호를
   * 점수 평가가 아닌 '역대 1등 분포 내 위치 프로파일링(정석 균형형 vs 희귀 이례형)' 관점으로 역해부.
   */
  analyzeWinningNumbers(params: {
    episode: number;
    winningNumbers: number[];
    bonusNumber: number;
    drawRows: HistoricalDrawRow[];
  }): FridayPremiumAnalysisPayload {
    const priorDraws = params.drawRows.filter(
      (row) => row.episode !== params.episode,
    );
    const base = this.analyzeGameE({
      episode: params.episode,
      sourceJobId: `winning-${params.episode}`,
      morningVideoId: null,
      gameE: {
        label: `제 ${params.episode}회 1등 번호`,
        numbers: params.winningNumbers,
        sourceName: '핵또 PREMIUM 역해부',
        tier: 'PREMIUM',
      },
      drawRows: priorDraws,
    });

    const isGoldenSum = base.stats.sum >= 100 && base.stats.sum <= 175;
    const isBalancedOdd = base.stats.oddCount >= 2 && base.stats.oddCount <= 4;
    const isGoldenAc = base.stats.acValue >= 7;
    const goldenSignals =
      (isGoldenSum ? 1 : 0) +
      (isBalancedOdd ? 1 : 0) +
      (isGoldenAc ? 1 : 0) +
      (base.geometry.patternScore >= 70 ? 1 : 0);

    let profileClassification: '정석 균형형' | '부분 편중형' | '희귀 이례형' =
      '부분 편중형';
    if (goldenSignals >= 3) {
      profileClassification = '정석 균형형';
    } else if (goldenSignals <= 1) {
      profileClassification = '희귀 이례형';
    }

    const summaryLine = `역대 1등 분포 프로파일: ${profileClassification} · ${base.geometry.shapeType} · 직전 ${priorDraws.length}회 중 ${base.historicalSim.totalWins}회 유사 당첨`;

    return {
      ...base,
      mode: 'SUNDAY_WINNING',
      bonusNumber: params.bonusNumber,
      profileClassification,
      summaryLine,
    };
  }
}
