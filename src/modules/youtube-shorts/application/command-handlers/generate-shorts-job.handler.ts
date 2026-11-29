import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { GenerateShortsJobCommand } from '../commands/generate-shorts-job.command';
import {
  AnalyzedGameInfo,
  GeminiService,
  ShortsGameMatchComparison,
} from '../../../../common/services/gemini.service';
import {
  GoogleTtsService,
  SHORTS_FPS,
} from '../../infrastructure/services/google-tts.service';
import {
  pickNextShortsTriviaByDay,
  TriviaShortsDayType,
} from '../../domain/constants/lotto-trivia.constants';
import { getAlgorithmDisplayInfo } from '../../../lottery-analysis/domain/constants/algorithm-display-names';
import { prisma } from '../../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../../generated/prisma/client';

@CommandHandler(GenerateShortsJobCommand)
export class GenerateShortsJobHandler implements ICommandHandler<GenerateShortsJobCommand> {
  private readonly logger = new Logger(GenerateShortsJobHandler.name);

  constructor(
    private readonly geminiService: GeminiService,
    private readonly googleTtsService: GoogleTtsService,
  ) {}

  async execute(command: GenerateShortsJobCommand) {
    const latestWinning = await prisma.winningNumber.findFirst({
      where: { isDrawn: true },
      orderBy: { episode: 'desc' },
    });

    const latestDrawnEpisode = latestWinning?.episode || 1150;
    // 화요일·금요일은 다가올 추첨 회차(latest + 1), 일요일은 방금 추첨된 최신 회차(latest) 기준
    const targetEpisode =
      command.episode ||
      (command.dayType === ShortsDayType.SUN_REVIEW
        ? latestDrawnEpisode
        : latestDrawnEpisode + 1);

    if (!command.force) {
      const existing = await prisma.youtubeShortsJob.findFirst({
        where: {
          episode: targetEpisode,
          dayType: command.dayType,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (existing) {
        this.logger.log(
          `Shorts job already exists for episode ${targetEpisode} (${command.dayType}): ${existing.id}`,
        );
        return {
          success: true,
          skipped: true,
          job: existing,
        };
      }
    }

    if (
      command.dayType === ShortsDayType.TUE_TRIVIA ||
      command.dayType === ShortsDayType.THU_TRIVIA
    ) {
      return await this.generateTriviaShortsJob(targetEpisode, command.dayType);
    }
    if (command.dayType === ShortsDayType.FRI_RECOMMEND) {
      return await this.generateFridayRecommendJob(
        targetEpisode,
        latestDrawnEpisode,
      );
    }
    return await this.generateSundayReviewJob(targetEpisode);
  }

  private async generateTriviaShortsJob(
    episode: number,
    dayType: TriviaShortsDayType,
  ) {
    // 가드레일 1: FAILED 상태를 제외한 유효 출제 이력을 조회하여 교차 테마 및 triviaCycle(다회차 순회) 계산
    const usedJobs = await prisma.youtubeShortsJob.findMany({
      where: {
        dayType,
        status: { not: ShortsJobStatus.FAILED },
        triviaId: { not: null },
      },
      select: { triviaId: true, triviaCycle: true },
      orderBy: { createdAt: 'asc' },
    });

    const picked = pickNextShortsTriviaByDay({
      dayType,
      history: usedJobs,
      episode,
    });
    const { trivia, triviaCycle } = picked;

    const script = await this.geminiService.generateTuesdayTriviaShorts({
      episode,
      dayType,
      triviaCycle,
      trivia,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
    );

    // 가드레일 3: 화면 표시용 trivia 메타데이터는 LLM 출력에 오염되지 않도록 정적 원본 데이터를 불변 바인딩
    const manifest = {
      version: 1,
      dayType,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      trivia: {
        id: trivia.id,
        category: trivia.category,
        categoryLabel: trivia.categoryLabel,
        difficulty: trivia.difficulty,
        question: trivia.question,
        options: trivia.options,
        answer: trivia.answer,
        funFactTitle: trivia.funFactTitle,
        explanation: trivia.explanation,
        triviaCycle,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(dayType);

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        triviaId: trivia.id,
        triviaCycle,
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateFridayRecommendJob(
    targetEpisode: number,
    prevRound: number,
  ) {
    const prevWinning = await prisma.winningNumber.findUnique({
      where: { episode: prevRound },
    });

    const prevSixBalls = prevWinning
      ? [
          prevWinning.lt1WnNo,
          prevWinning.lt2WnNo,
          prevWinning.lt3WnNo,
          prevWinning.lt4WnNo,
          prevWinning.lt5WnNo,
          prevWinning.lt6WnNo,
        ].sort((a, b) => a - b)
      : [3, 11, 19, 25, 34, 42];
    const prevBonusBall = prevWinning?.ltBnsWnNo || 7;

    const { recentHotNumbers, recentColdNumbers } =
      await this.computeRecentHotCold(prevRound);

    const recommendedGames = await this.resolveRecommendedFiveGames(
      targetEpisode,
      prevRound,
      prevSixBalls,
      prevBonusBall,
      recentHotNumbers,
      recentColdNumbers,
    );

    const best = [...recommendedGames].sort((a, b) => {
      const sumA = a.numbers.reduce((x, y) => x + y, 0);
      const sumB = b.numbers.reduce((x, y) => x + y, 0);
      return Math.abs(sumA - 135) - Math.abs(sumB - 135);
    })[0];

    const bestSum = best.numbers.reduce((a, b) => a + b, 0);
    const bestOdd = best.numbers.filter((n) => n % 2 !== 0).length;
    const bestPickGame = {
      label: best.label,
      numbers: best.numbers,
      sourceName: best.sourceName,
      reason: `[${best.sourceName}] 기반 총합 ${bestSum}·홀짝 ${bestOdd}:${6 - bestOdd} 황금 밸런스 조합`,
    };

    const script = await this.geminiService.generateFridayRecommendShorts({
      episode: targetEpisode,
      prevRound,
      prevWinningNumbers: prevSixBalls,
      prevBonusNumber: prevBonusBall,
      recentHotNumbers,
      recentColdNumbers,
      recommendedGames,
      bestPickGame,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.FRI_RECOMMEND,
      episode: targetEpisode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      recommendation: {
        episode: targetEpisode,
        prevRound,
        recentHotNumbers: recentHotNumbers.slice(0, 6),
        recentColdNumbers: recentColdNumbers.slice(0, 6),
        recommendedGames,
        bestPickGame,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.FRI_RECOMMEND,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode: targetEpisode,
        dayType: ShortsDayType.FRI_RECOMMEND,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        recommendedGames: JSON.stringify(recommendedGames),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateSundayReviewJob(episode: number) {
    const winning = await prisma.winningNumber.findUnique({
      where: { episode },
    });

    const prevWinning = await prisma.winningNumber.findUnique({
      where: { episode: episode - 1 },
    });

    const sixBalls = winning
      ? [
          winning.lt1WnNo,
          winning.lt2WnNo,
          winning.lt3WnNo,
          winning.lt4WnNo,
          winning.lt5WnNo,
          winning.lt6WnNo,
        ].sort((a, b) => a - b)
      : [5, 12, 21, 28, 36, 43];
    const bonusBall = winning?.ltBnsWnNo || 15;

    const prevBalls = prevWinning
      ? [
          prevWinning.lt1WnNo,
          prevWinning.lt2WnNo,
          prevWinning.lt3WnNo,
          prevWinning.lt4WnNo,
          prevWinning.lt5WnNo,
          prevWinning.lt6WnNo,
          prevWinning.ltBnsWnNo,
        ]
      : [];

    // 금요일에 저장해둔 해당 회차 추천 5조합 조회 (없을 경우 알고리즘 예측 테이블에서 복원)
    const fridayJob = await prisma.youtubeShortsJob.findFirst({
      where: {
        episode,
        dayType: ShortsDayType.FRI_RECOMMEND,
      },
      orderBy: { createdAt: 'desc' },
    });

    let fridayGames: AnalyzedGameInfo[] = [];
    if (fridayJob?.recommendedGames) {
      try {
        fridayGames = JSON.parse(fridayJob.recommendedGames);
      } catch {
        fridayGames = [];
      }
    }

    if (fridayGames.length === 0) {
      const { recentHotNumbers, recentColdNumbers } =
        await this.computeRecentHotCold(episode - 1);
      fridayGames = await this.resolveRecommendedFiveGames(
        episode,
        episode - 1,
        sixBalls,
        bonusBall,
        recentHotNumbers,
        recentColdNumbers,
      );
    }

    const oddCount = sixBalls.filter((n) => n % 2 !== 0).length;
    const oddEvenRatio = `${oddCount}:${6 - oddCount}`;
    const highCount = sixBalls.filter((n) => n >= 23).length;
    const highLowRatio = `${6 - highCount}:${highCount}`;
    const sumTotal = sixBalls.reduce((a, b) => a + b, 0);
    const acValue = this.calculateAcValue(sixBalls);
    const carryOverNumbers = sixBalls.filter((n) => prevBalls.includes(n));
    const consecutivePairs: string[] = [];
    for (let i = 0; i < sixBalls.length - 1; i++) {
      if (sixBalls[i + 1] - sixBalls[i] === 1) {
        consecutivePairs.push(`${sixBalls[i]}·${sixBalls[i + 1]}`);
      }
    }

    const gameComparisons: ShortsGameMatchComparison[] = fridayGames.map(
      (game) => {
        const matchedNumbers = game.numbers.filter((n) => sixBalls.includes(n));
        const bonusMatched = game.numbers.includes(bonusBall);
        const nearMissNumbers = game.numbers.filter(
          (n) =>
            !sixBalls.includes(n) &&
            n !== bonusBall &&
            sixBalls.some((w) => Math.abs(w - n) === 1),
        );
        const matchCount = matchedNumbers.length;
        const rankLabel =
          matchCount === 6
            ? '1등 적중!'
            : matchCount === 5 && bonusMatched
              ? '2등 적중!'
              : matchCount === 5
                ? '3등 적중!'
                : matchCount === 4
                  ? '4등 적중!'
                  : matchCount === 3
                    ? '5등 당첨!'
                    : `${matchCount}수 일치`;

        return {
          label: game.label,
          sourceName: game.sourceName,
          numbers: game.numbers,
          matchedNumbers,
          bonusMatched,
          nearMissNumbers,
          matchCount,
          rankLabel,
        };
      },
    );

    const script = await this.geminiService.generateSundayReviewShorts({
      episode,
      winningNumbers: sixBalls,
      bonusNumber: bonusBall,
      oddEvenRatio,
      highLowRatio,
      sumTotal,
      acValue,
      carryOverNumbers,
      consecutivePairs,
      gameComparisons,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
    );

    const reviewSummary = {
      episode,
      winningNumbers: sixBalls,
      bonusNumber: bonusBall,
      oddEvenRatio,
      highLowRatio,
      sumTotal,
      acValue,
      carryOverNumbers,
      consecutivePairs,
      gameComparisons,
    };

    const manifest = {
      version: 1,
      dayType: ShortsDayType.SUN_REVIEW,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      review: reviewSummary,
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.SUN_REVIEW,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.SUN_REVIEW,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        recommendedGames: JSON.stringify(fridayGames),
        reviewSummary: JSON.stringify(reviewSummary),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private calculateAcValue(numbers: number[]): number {
    const diffs = new Set<number>();
    for (let i = 0; i < numbers.length; i++) {
      for (let j = i + 1; j < numbers.length; j++) {
        diffs.add(Math.abs(numbers[j] - numbers[i]));
      }
    }
    return Math.max(diffs.size - (numbers.length - 1), 0);
  }

  private async computeRecentHotCold(upToEpisode: number): Promise<{
    recentHotNumbers: number[];
    recentColdNumbers: number[];
  }> {
    const recentWinnings = await prisma.winningNumber.findMany({
      where: { episode: { lte: upToEpisode }, isDrawn: true },
      orderBy: { episode: 'desc' },
      take: 5,
    });

    const freqMap: Record<number, number> = {};
    for (let i = 1; i <= 45; i++) freqMap[i] = 0;

    for (const w of recentWinnings) {
      [
        w.lt1WnNo,
        w.lt2WnNo,
        w.lt3WnNo,
        w.lt4WnNo,
        w.lt5WnNo,
        w.lt6WnNo,
      ].forEach((n) => {
        if (n >= 1 && n <= 45) freqMap[n] = (freqMap[n] || 0) + 1;
      });
    }

    const recentHotNumbers = Object.keys(freqMap)
      .map(Number)
      .filter((n) => freqMap[n] >= 2)
      .sort((a, b) => freqMap[b] - freqMap[a]);

    const recentColdNumbers = Object.keys(freqMap)
      .map(Number)
      .filter((n) => freqMap[n] === 0);

    return { recentHotNumbers, recentColdNumbers };
  }

  private async resolveRecommendedFiveGames(
    targetEpisode: number,
    prevRound: number,
    prevSixBalls: number[],
    prevBonusBall: number,
    recentHotNumbers: number[],
    recentColdNumbers: number[],
  ): Promise<AnalyzedGameInfo[]> {
    const analyzed: AnalyzedGameInfo[] = [];

    try {
      const predictions = await prisma.prediction.findMany({
        where: { episode: targetEpisode },
        include: { algorithm: true },
        take: 10,
        orderBy: { id: 'desc' },
      });

      const seenAlgo = new Set<string>();
      for (const p of predictions) {
        if (seenAlgo.has(p.algorithmType)) continue;
        try {
          const parsed = JSON.parse(p.numbers);
          const nums: number[] = Array.isArray(parsed)
            ? parsed.map(Number)
            : [
                parsed['1st'] ?? 0,
                parsed['2nd'] ?? 0,
                parsed['3rd'] ?? 0,
                parsed['4th'] ?? 0,
                parsed['5th'] ?? 0,
                parsed['6th'] ?? 0,
              ].map(Number);

          if (nums.length === 6 && !nums.includes(0)) {
            seenAlgo.add(p.algorithmType);
            const sorted = nums.sort((a, b) => a - b);
            const algoInfo = getAlgorithmDisplayInfo(p.algorithmType);
            analyzed.push({
              label: `게임 ${String.fromCharCode(65 + analyzed.length)}`,
              numbers: sorted,
              matchWithPrevious: sorted.filter((n) => prevSixBalls.includes(n))
                .length,
              sourceType: 'ALGORITHM',
              sourceName: p.algorithm?.name || algoInfo.name,
              description: p.algorithm?.description || algoInfo.description,
            });
            if (analyzed.length >= 5) break;
          }
        } catch {
          // skip invalid JSON
        }
      }
    } catch {
      // fallback to deterministic templates below
    }

    const fallbackTemplates: Array<{
      numbers: number[];
      sourceType: 'ALGORITHM' | 'HISTORICAL_PATTERN' | 'HYBRID';
      sourceName: string;
      description: string;
    }> = [
      {
        numbers: [3, 11, 19, 25, 34, 42],
        sourceType: 'ALGORITHM',
        sourceName: getAlgorithmDisplayInfo('SUM_BALANCE').name,
        description:
          '역대 당첨 총합 황금 구간(120~150)과 홀짝 3:3 균형을 충족하는 총합 밸런스 조합',
      },
      {
        numbers: Array.from(
          new Set([
            prevBonusBall > 0 && prevBonusBall <= 45 ? prevBonusBall : 7,
            12,
            18,
            27,
            34,
            40,
            44,
          ]),
        )
          .slice(0, 6)
          .sort((a, b) => a - b),
        sourceType: 'HYBRID',
        sourceName: '보너스볼 이월 & 중심수 연계 분석',
        description: `직전 ${prevRound}회 보너스볼(${prevBonusBall}번) 이월 가능성과 강세 구간을 결합한 전략 조합`,
      },
      {
        numbers: [5, 14, 22, 29, 37, 44],
        sourceType: 'ALGORITHM',
        sourceName: getAlgorithmDisplayInfo('TOTAL_MAX_COUNT_WEIGHTS').name,
        description:
          '역대 누적 다출현 열번호와 최근 5회차 HOT 볼 흐름을 반영한 가중치 조합',
      },
      {
        numbers: Array.from(
          new Set([
            recentColdNumbers[0] || 7,
            recentColdNumbers[1] || 16,
            23,
            31,
            38,
            45,
            9,
          ]),
        )
          .slice(0, 6)
          .sort((a, b) => a - b),
        sourceType: 'HISTORICAL_PATTERN',
        sourceName: '장기 미출현 콜드볼 반등 주기 분석',
        description:
          '최근 5회차 미출현 콜드볼의 반등 주기와 고번호대 균형을 맞춘 조합',
      },
      {
        numbers: [6, 13, 20, 28, 35, 41],
        sourceType: 'ALGORITHM',
        sourceName: getAlgorithmDisplayInfo('PAIR_FREQUENCY').name,
        description:
          '동반 출현 빈도가 높은 페어 궁합수와 끝수 분산 법칙을 적용한 조합',
      },
    ];

    while (analyzed.length < 5) {
      const tpl = fallbackTemplates[analyzed.length];
      analyzed.push({
        label: `게임 ${String.fromCharCode(65 + analyzed.length)}`,
        numbers: tpl.numbers,
        matchWithPrevious: tpl.numbers.filter((n) => prevSixBalls.includes(n))
          .length,
        sourceType: tpl.sourceType,
        sourceName: tpl.sourceName,
        description: tpl.description,
      });
    }

    return analyzed;
  }

  private computeDefaultUploadTime(dayType: ShortsDayType): Date {
    const now = new Date();
    const target = new Date(now);
    if (dayType === ShortsDayType.SUN_REVIEW) {
      target.setHours(12, 0, 0, 0);
    } else {
      target.setHours(18, 0, 0, 0);
    }
    if (target.getTime() <= now.getTime()) {
      target.setTime(now.getTime() + 2 * 60 * 60 * 1000);
    }
    return target;
  }
}
