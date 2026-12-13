import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException, Logger, Optional } from '@nestjs/common';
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
import { KmaWeatherService } from '../../infrastructure/services/kma-weather.service';
import {
  computeTopThreeCommonNumbers,
  getWeatherConditionKoreanLabel,
  pickTopSimilarEpisodes,
  WeatherConditionValue,
  WeatherSkyCodeValue,
} from '../../domain/services/weather-similarity.service';
import {
  isTriviaShortsDayType,
  pickNextShortsTriviaByDay,
  TriviaShortsDayType,
} from '../../domain/constants/lotto-trivia.constants';
import {
  EveningShortsDataService,
  HistoricalDrawRow,
} from '../../domain/services/evening-shorts-data.service';
import {
  extractGameEFromRecommendedGames,
  FridayPremiumShortsService,
  injectMorningShortsLink,
} from '../../domain/services/friday-premium-shorts.service';
import {
  SaturdayUserWinnersService,
  UserPredictionCandidateInput,
} from '../../domain/services/saturday-user-winners.service';
import { SlackNotifierService } from '../../../../common/services/slack-notifier.service';
import { getAlgorithmDisplayInfo } from '../../../lottery-analysis/domain/constants/algorithm-display-names';
import { PremiumCommand } from '../../../lottery-analysis/domain/services/executor/commands/premium-command';
import { SeededRandom } from '../../../lottery-analysis/domain/strategies/premium/core/seeded-random';
import { prisma } from '../../../../libs/prisma';
import {
  ShortsDayType,
  ShortsJobStatus,
} from '../../../../generated/prisma/client';

export const PREMIUM_ALGORITHM_TYPES = [
  'MUTUAL_INFORMATION_PREMIUM',
  'BAYESIAN_PREMIUM',
  'GRAPH_NETWORK_PREMIUM',
  'SPECTRAL_PREMIUM',
  'EVOLUTIONARY_PREMIUM',
  'MCMC_PREMIUM',
  'ENSEMBLE_PREMIUM',
] as const;

export type PremiumAlgorithmType = (typeof PREMIUM_ALGORITHM_TYPES)[number];

export function pickRandomPremiumAlgorithm(
  types: readonly PremiumAlgorithmType[] = PREMIUM_ALGORITHM_TYPES,
  randomFn: () => number = Math.random,
): PremiumAlgorithmType {
  const rawIdx = Math.floor(randomFn() * types.length);
  const clampedIdx = Math.max(0, Math.min(rawIdx, types.length - 1));
  return types[clampedIdx];
}

const PREMIUM_EXECUTION_TIMEOUT_MS = 5000;

@CommandHandler(GenerateShortsJobCommand)
export class GenerateShortsJobHandler implements ICommandHandler<GenerateShortsJobCommand> {
  private readonly logger = new Logger(GenerateShortsJobHandler.name);

  constructor(
    private readonly geminiService: GeminiService,
    private readonly googleTtsService: GoogleTtsService,
    @Optional() private readonly kmaWeatherService?: KmaWeatherService,
    @Optional()
    private readonly eveningShortsDataService: EveningShortsDataService = new EveningShortsDataService(),
    @Optional()
    private readonly fridayPremiumShortsService: FridayPremiumShortsService = new FridayPremiumShortsService(),
    @Optional()
    private readonly saturdayUserWinnersService: SaturdayUserWinnersService = new SaturdayUserWinnersService(),
    @Optional() private readonly slackNotifierService?: SlackNotifierService,
  ) {}

  async execute(command: GenerateShortsJobCommand) {
    const latestWinning = await prisma.winningNumber.findFirst({
      where: { isDrawn: true },
      orderBy: { episode: 'desc' },
    });

    const latestDrawnEpisode = latestWinning?.episode || 1150;
    // 평일·토요일 오전은 다가올 추첨 회차(latest + 1), 토요일 밤·일요일은 방금 추첨된 최신 회차(latest) 기준
    const isPostDrawType =
      command.dayType === ShortsDayType.SUN_REVIEW ||
      command.dayType === ShortsDayType.SAT_USER_WINNERS ||
      command.dayType === ShortsDayType.SUN_WINNING_PREMIUM;
    const targetEpisode =
      command.episode ||
      (isPostDrawType ? latestDrawnEpisode : latestDrawnEpisode + 1);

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

    let result: { success: boolean; skipped: boolean; job: any };
    if (isTriviaShortsDayType(command.dayType)) {
      result = await this.generateTriviaShortsJob(
        targetEpisode,
        command.dayType,
      );
    } else if (command.dayType === ShortsDayType.MON_EVENING_TREND) {
      result = await this.generateMondayEveningTrendJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.TUE_EVENING_BACKTEST) {
      result = await this.generateTuesdayEveningBacktestJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.WED_EVENING_FACTCHECK) {
      result = await this.generateWednesdayEveningFactcheckJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.WED_EVENING_ANOMALY) {
      result = await this.generateWednesdayEveningAnomalyJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.THU_EVENING_SIGNAL) {
      result = await this.generateThursdayEveningSignalJob(
        targetEpisode,
        latestDrawnEpisode,
      );
    } else if (command.dayType === ShortsDayType.FRI_RECOMMEND) {
      result = await this.generateFridayRecommendJob(
        targetEpisode,
        latestDrawnEpisode,
      );
    } else if (command.dayType === ShortsDayType.FRI_PREMIUM_ANALYSIS) {
      result = await this.generateFridayPremiumAnalysisJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.SAT_WEATHER) {
      result = await this.generateSaturdayWeatherJob(
        targetEpisode,
        latestDrawnEpisode,
      );
    } else if (command.dayType === ShortsDayType.SAT_USER_WINNERS) {
      result = await this.generateSaturdayUserWinnersJob(targetEpisode);
    } else if (command.dayType === ShortsDayType.SUN_WINNING_PREMIUM) {
      result = await this.generateSundayWinningPremiumJob(targetEpisode);
    } else {
      result = await this.generateSundayReviewJob(targetEpisode);
    }

    if (result?.success && !result.skipped && result.job) {
      void this.slackNotifierService?.notifyShortsJobCreated({
        jobId: result.job.id,
        episode: result.job.episode,
        dayType: result.job.dayType,
        title: result.job.title,
        scheduledUploadAt: result.job.scheduledUploadAt,
      });
    }

    return result;
  }

  private async generateTriviaShortsJob(
    episode: number,
    dayType: TriviaShortsDayType,
  ) {
    // 가드레일 1: FAILED 상태를 제외한 전체 요일 공용 유효 출제 이력을 조회하여 전역 triviaId 중복 방지 및 triviaCycle 계산
    const usedJobs = await prisma.youtubeShortsJob.findMany({
      where: {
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
      { dayType },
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
      ttsVoice: ttsResult.ttsVoice,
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

    const rawRecommendedGames = await this.resolveRecommendedFiveGames(
      targetEpisode,
      prevRound,
      prevSixBalls,
      prevBonusBall,
      recentHotNumbers,
      recentColdNumbers,
    );

    const premiumBest = rawRecommendedGames.find((g) => g.tier === 'PREMIUM');
    const selectedBest =
      premiumBest ||
      [...rawRecommendedGames].sort((a, b) => {
        const sumA = a.numbers.reduce((x, y) => x + y, 0);
        const sumB = b.numbers.reduce((x, y) => x + y, 0);
        return Math.abs(sumA - 135) - Math.abs(sumB - 135);
      })[0];

    // 시청 유지율 극대화: AI ONE-PICK을 마지막 슬롯(게임 E)에 고정 배치하여 끝까지 시청 유도
    const orderedGames = [...rawRecommendedGames];
    const bestIdx = orderedGames.indexOf(selectedBest);
    if (bestIdx !== -1 && bestIdx !== orderedGames.length - 1) {
      const [movedBest] = orderedGames.splice(bestIdx, 1);
      orderedGames.push(movedBest);
    }
    const recommendedGames = orderedGames.map((item, idx) => ({
      ...item,
      label: `게임 ${String.fromCharCode(65 + idx)}`,
    }));
    const best = recommendedGames[recommendedGames.length - 1];

    const bestSum = best.numbers.reduce((a, b) => a + b, 0);
    const bestOdd = best.numbers.filter((n) => n % 2 !== 0).length;
    const bestPickGame = {
      label: best.label,
      numbers: best.numbers,
      sourceName: best.sourceName,
      tier: best.tier,
      reason:
        best.tier === 'PREMIUM'
          ? `[PREMIUM · ${best.sourceName}] AI ONE-PICK 조합 (총합 ${bestSum}·홀짝 ${bestOdd}:${6 - bestOdd})`
          : `[${best.sourceName}] 기반 총합 ${bestSum}·홀짝 ${bestOdd}:${6 - bestOdd} 황금 밸런스 조합`,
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
      { dayType: ShortsDayType.FRI_RECOMMEND },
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
      ttsVoice: ttsResult.ttsVoice,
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

  private async generateSaturdayWeatherJob(
    targetEpisode: number,
    latestDrawnEpisode: number,
  ) {
    if (!this.kmaWeatherService) {
      throw new BadRequestException(
        'KmaWeatherService가 초기화되지 않아 토요일 날씨 숏츠를 생성할 수 없습니다.',
      );
    }

    // 1. Compute today's KST date (YYYYMMDD and YYYY-MM-DD)
    const kstNow = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const kstYear = kstNow.getUTCFullYear();
    const kstMonth = String(kstNow.getUTCMonth() + 1).padStart(2, '0');
    const kstDay = String(kstNow.getUTCDate()).padStart(2, '0');
    const todayYmd = `${kstYear}${kstMonth}${kstDay}`;
    const todayDate = `${kstYear}-${kstMonth}-${kstDay}`;

    // 2. Fetch today's Seoul weather from KMA
    const todayWeather =
      await this.kmaWeatherService.fetchTodaySaturdayWeather(todayYmd);

    // 3. Load all historical episode weather records for drawn episodes
    const rawEpisodeWeathers = await prisma.episodeWeather.findMany({
      where: {
        winningNumber: { isDrawn: true },
      },
      include: { winningNumber: true },
    });

    const candidates = rawEpisodeWeathers
      .filter((row) => row.winningNumber?.isDrawn === true)
      .map((row) => ({
        episode: row.episode,
        drawDate: row.drawDate,
        avgTemp: row.avgTemp,
        minTemp: row.minTemp,
        maxTemp: row.maxTemp,
        precipitation: row.precipitation,
        avgHumidity: row.avgHumidity,
        avgWindSpeed: row.avgWindSpeed,
        skyCode: row.skyCode as WeatherSkyCodeValue,
        condition: row.condition as WeatherConditionValue,
        winningNumber: row.winningNumber,
      }));

    if (candidates.length === 0) {
      throw new BadRequestException(
        '과거 추첨일 날씨 데이터(episode_weather)가 비어 있습니다. 먼저 scripts/backfill-episode-weather.ts 백필을 실행해 주세요.',
      );
    }

    // 4. Query recent 8 SAT_WEATHER jobs for 8-week cooldown deduplication
    const recentSatJobs = await prisma.youtubeShortsJob.findMany({
      where: {
        dayType: ShortsDayType.SAT_WEATHER,
        status: { not: ShortsJobStatus.FAILED },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { manifestJson: true },
    });

    const recentShownEpisodes: number[] = [];
    for (const recentJob of recentSatJobs) {
      try {
        const parsed = JSON.parse(recentJob.manifestJson);
        const matchedEp = Number(parsed?.weather?.matchedEpisode);
        if (Number.isInteger(matchedEp) && matchedEp > 0) {
          recentShownEpisodes.push(matchedEp);
        }
      } catch {
        // skip malformed manifestJson
      }
    }

    // 5. Pick TOP 3 weather-similar historical episodes respecting 8-week Rank-1 cooldown
    const topRankedMatches = pickTopSimilarEpisodes(
      todayWeather,
      candidates,
      recentShownEpisodes,
      3,
    );

    if (topRankedMatches.length === 0) {
      throw new BadRequestException(
        '오늘 날씨와 비교할 역대 추첨일 날씨 후보를 찾지 못했습니다.',
      );
    }

    const topMatches = topRankedMatches.map((entry) => {
      const wn = entry.matched.winningNumber;
      const winningNumbers = [
        wn.lt1WnNo,
        wn.lt2WnNo,
        wn.lt3WnNo,
        wn.lt4WnNo,
        wn.lt5WnNo,
        wn.lt6WnNo,
      ].sort((a, b) => a - b);

      return {
        rank: entry.rank,
        episode: entry.matched.episode,
        drawDate: entry.matched.drawDate,
        similarityPercent: entry.similarityPercent,
        weather: {
          minTemp: entry.matched.minTemp,
          maxTemp: entry.matched.maxTemp,
          avgHumidity: entry.matched.avgHumidity,
          conditionLabel: getWeatherConditionKoreanLabel(
            entry.matched.condition,
          ),
          skyCode: entry.matched.skyCode,
        },
        winningNumbers,
        bonusNumber: wn.ltBnsWnNo,
      };
    });

    const bestMatch = topRankedMatches[0];
    const matchedWinningNumbers = topMatches[0].winningNumbers;
    const matchedBonusNumber = topMatches[0].bonusNumber;
    const topThreeCommonNumbers = computeTopThreeCommonNumbers(
      topMatches.map((m) => m.winningNumbers),
    );

    // 6. Load Friday's AI ONE-PICK for targetEpisode (with fallback generation)
    const fridayJob = await prisma.youtubeShortsJob.findFirst({
      where: {
        episode: targetEpisode,
        dayType: ShortsDayType.FRI_RECOMMEND,
      },
      orderBy: { createdAt: 'desc' },
    });

    let fridayOnePick: {
      label: string;
      sourceName: string;
      numbers: number[];
      tier?: 'PREMIUM' | 'STANDARD';
    } | null = null;

    if (fridayJob?.manifestJson) {
      try {
        const parsedManifest = JSON.parse(fridayJob.manifestJson);
        const bestPick = parsedManifest?.recommendation?.bestPickGame;
        if (
          bestPick &&
          Array.isArray(bestPick.numbers) &&
          bestPick.numbers.length === 6
        ) {
          fridayOnePick = {
            label: bestPick.label || '게임 E',
            sourceName: bestPick.sourceName || 'AI ONE-PICK',
            numbers: [...bestPick.numbers].map(Number).sort((a, b) => a - b),
            ...(bestPick.tier ? { tier: bestPick.tier } : {}),
          };
        } else if (
          Array.isArray(parsedManifest?.recommendation?.recommendedGames) &&
          parsedManifest.recommendation.recommendedGames.length > 0
        ) {
          const lastGame =
            parsedManifest.recommendation.recommendedGames[
              parsedManifest.recommendation.recommendedGames.length - 1
            ];
          if (
            Array.isArray(lastGame?.numbers) &&
            lastGame.numbers.length === 6
          ) {
            fridayOnePick = {
              label: lastGame.label || '게임 E',
              sourceName: lastGame.sourceName || 'AI ONE-PICK',
              numbers: [...lastGame.numbers].map(Number).sort((a, b) => a - b),
              ...(lastGame.tier ? { tier: lastGame.tier } : {}),
            };
          }
        }
      } catch {
        // fallback below
      }
    }

    if (!fridayOnePick && fridayJob?.recommendedGames) {
      try {
        const games: AnalyzedGameInfo[] = JSON.parse(
          fridayJob.recommendedGames,
        );
        const lastGame = games[games.length - 1];
        if (
          lastGame &&
          Array.isArray(lastGame.numbers) &&
          lastGame.numbers.length === 6
        ) {
          fridayOnePick = {
            label: lastGame.label || '게임 E',
            sourceName: lastGame.sourceName || 'AI ONE-PICK',
            numbers: [...lastGame.numbers].map(Number).sort((a, b) => a - b),
            ...(lastGame.tier ? { tier: lastGame.tier } : {}),
          };
        }
      } catch {
        // fallback below
      }
    }

    if (!fridayOnePick) {
      const prevWinning = await prisma.winningNumber.findUnique({
        where: { episode: latestDrawnEpisode },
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
        await this.computeRecentHotCold(latestDrawnEpisode);

      const generatedGames = await this.resolveRecommendedFiveGames(
        targetEpisode,
        latestDrawnEpisode,
        prevSixBalls,
        prevBonusBall,
        recentHotNumbers,
        recentColdNumbers,
      );
      const slot5 = generatedGames[generatedGames.length - 1];
      fridayOnePick = {
        label: slot5.label,
        sourceName: slot5.sourceName,
        numbers: [...slot5.numbers].sort((a, b) => a - b),
        ...(slot5.tier ? { tier: slot5.tier } : {}),
      };
    }

    // 7. Compute overlapping numbers sorted ascending
    const overlappingNumbers = matchedWinningNumbers
      .filter((n) => fridayOnePick!.numbers.includes(n))
      .sort((a, b) => a - b);

    // 8. Build exact ShortsWeatherPayload matching client contract
    const weatherPayload = {
      episode: targetEpisode,
      todayDate: todayWeather.drawDate || todayDate,
      todayWeather: {
        minTemp: todayWeather.minTemp,
        maxTemp: todayWeather.maxTemp,
        avgHumidity: todayWeather.avgHumidity,
        conditionLabel: getWeatherConditionKoreanLabel(todayWeather.condition),
        skyCode: todayWeather.skyCode,
      },
      matchedEpisode: bestMatch.matched.episode,
      matchedDate: bestMatch.matched.drawDate,
      matchedWeather: {
        minTemp: bestMatch.matched.minTemp,
        maxTemp: bestMatch.matched.maxTemp,
        avgHumidity: bestMatch.matched.avgHumidity,
        conditionLabel: getWeatherConditionKoreanLabel(
          bestMatch.matched.condition,
        ),
      },
      similarityPercent: bestMatch.similarityPercent,
      matchedWinningNumbers,
      matchedBonusNumber,
      fridayOnePick,
      overlappingNumbers,
      topMatches,
      topThreeCommonNumbers,
    };

    // 9. Generate Gemini script and synthesize TTS
    const script =
      await this.geminiService.generateSaturdayWeatherShorts(weatherPayload);

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.SAT_WEATHER },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.SAT_WEATHER,
      episode: targetEpisode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      weather: weatherPayload,
      scenes: ttsResult.scenes,
    };

    // 10. Save job scheduled at 12:00 KST
    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.SAT_WEATHER,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode: targetEpisode,
        dayType: ShortsDayType.SAT_WEATHER,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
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
      { dayType: ShortsDayType.SUN_REVIEW },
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
      ttsVoice: ttsResult.ttsVoice,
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

  private parsePredictionNumbers(rawNumbers: string): number[] | null {
    try {
      const parsed = JSON.parse(rawNumbers);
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

      const uniqueValid = Array.from(
        new Set(nums.filter((n) => Number.isInteger(n) && n >= 1 && n <= 45)),
      );
      if (uniqueValid.length === 6) {
        return uniqueValid.sort((a, b) => a - b);
      }
    } catch {
      // skip invalid JSON
    }
    return null;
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

    // Slot 0 (게임 A): PREMIUM 1종 랜덤 선정 (DB 조회 우선 → 미존재 시 on-the-fly 5초 타임아웃 가드 실행)
    try {
      const premiumPredictions = await prisma.prediction.findMany({
        where: {
          episode: targetEpisode,
          algorithmType: { in: [...PREMIUM_ALGORITHM_TYPES] },
        },
        include: { algorithm: true },
        orderBy: { id: 'desc' },
      });

      const validPremiumPreds = premiumPredictions
        .map((prediction) => ({
          prediction,
          numbers: this.parsePredictionNumbers(prediction.numbers),
        }))
        .filter(
          (
            item,
          ): item is {
            prediction: (typeof premiumPredictions)[number];
            numbers: number[];
          } => item.numbers !== null,
        );

      if (validPremiumPreds.length > 0) {
        const chosenIdx = Math.floor(Math.random() * validPremiumPreds.length);
        const chosen = validPremiumPreds[chosenIdx];
        const algoInfo = getAlgorithmDisplayInfo(
          chosen.prediction.algorithmType,
        );
        analyzed.push({
          label: '게임 A',
          numbers: chosen.numbers,
          matchWithPrevious: chosen.numbers.filter((n) =>
            prevSixBalls.includes(n),
          ).length,
          sourceType: 'ALGORITHM',
          sourceName: chosen.prediction.algorithm?.name || algoInfo.name,
          description:
            chosen.prediction.algorithm?.description || algoInfo.description,
          tier: 'PREMIUM',
        });
      } else {
        const selectedType = pickRandomPremiumAlgorithm();
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
          const drawnWinnings = await prisma.winningNumber.findMany({
            where: { isDrawn: true },
            orderBy: { episode: 'asc' },
          });
          const historicalDraws: number[][] = drawnWinnings.map((w) => [
            w.lt1WnNo,
            w.lt2WnNo,
            w.lt3WnNo,
            w.lt4WnNo,
            w.lt5WnNo,
            w.lt6WnNo,
          ]);

          const command = new PremiumCommand(selectedType, historicalDraws, {
            rng: new SeededRandom(targetEpisode * 997 + Date.now()),
          });
          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () =>
                reject(
                  new Error(
                    `PremiumCommand(${selectedType}) timed out after ${PREMIUM_EXECUTION_TIMEOUT_MS}ms`,
                  ),
                ),
              PREMIUM_EXECUTION_TIMEOUT_MS,
            );
          });

          const rawNums = await Promise.race([
            command.execute(),
            timeoutPromise,
          ]);

          const validNums = Array.isArray(rawNums)
            ? Array.from(
                new Set(
                  rawNums
                    .map(Number)
                    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 45),
                ),
              ).sort((a, b) => a - b)
            : [];

          if (validNums.length === 6) {
            const algoInfo = getAlgorithmDisplayInfo(selectedType);
            analyzed.push({
              label: '게임 A',
              numbers: validNums,
              matchWithPrevious: validNums.filter((n) =>
                prevSixBalls.includes(n),
              ).length,
              sourceType: 'ALGORITHM',
              sourceName: algoInfo.name,
              description: algoInfo.description,
              tier: 'PREMIUM',
            });
          } else {
            this.logger.warn(
              `PremiumCommand(${selectedType}) returned invalid numbers; falling back to STANDARD.`,
            );
          }
        } catch (err: any) {
          this.logger.warn(
            `On-the-fly PremiumCommand(${selectedType}) failed or timed out: ${err?.message || err}. Falling back to STANDARD.`,
          );
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      }
    } catch (err: any) {
      this.logger.warn(
        `Failed to resolve PREMIUM slot for episode ${targetEpisode}: ${err?.message || err}. Falling back to STANDARD.`,
      );
    }

    // Slots 1~4 (게임 B~E, 또는 PREMIUM 실패 시 최대 5개): STANDARD 알고리즘
    try {
      const predictions = await prisma.prediction.findMany({
        where: { episode: targetEpisode },
        include: { algorithm: true },
        take: 20,
        orderBy: { id: 'desc' },
      });

      const seenAlgo = new Set<string>();
      for (const p of predictions) {
        if (
          p.algorithm?.tier === 'PREMIUM' ||
          p.algorithmType.endsWith('_PREMIUM')
        ) {
          continue;
        }
        if (seenAlgo.has(p.algorithmType)) continue;

        const sorted = this.parsePredictionNumbers(p.numbers);
        if (sorted) {
          seenAlgo.add(p.algorithmType);
          const algoInfo = getAlgorithmDisplayInfo(p.algorithmType);
          analyzed.push({
            label: `게임 ${String.fromCharCode(65 + analyzed.length)}`,
            numbers: sorted,
            matchWithPrevious: sorted.filter((n) => prevSixBalls.includes(n))
              .length,
            sourceType: 'ALGORITHM',
            sourceName: p.algorithm?.name || algoInfo.name,
            description: p.algorithm?.description || algoInfo.description,
            tier: 'STANDARD',
          });
          if (analyzed.length >= 5) break;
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
        tier: 'STANDARD',
      });
    }

    const fiveGames = analyzed.slice(0, 5);
    const premiumIdx = fiveGames.findIndex((item) => item.tier === 'PREMIUM');
    if (premiumIdx !== -1 && premiumIdx !== fiveGames.length - 1) {
      const [premiumItem] = fiveGames.splice(premiumIdx, 1);
      fiveGames.push(premiumItem);
    }

    return fiveGames.map((item, idx) => ({
      ...item,
      label: `게임 ${String.fromCharCode(65 + idx)}`,
    }));
  }

  private async loadAllDrawnRows(): Promise<HistoricalDrawRow[]> {
    const drawnWinnings = await prisma.winningNumber.findMany({
      where: { isDrawn: true },
      orderBy: { episode: 'asc' },
    });
    return drawnWinnings.map((w) => ({
      episode: w.episode,
      numbers: [
        w.lt1WnNo,
        w.lt2WnNo,
        w.lt3WnNo,
        w.lt4WnNo,
        w.lt5WnNo,
        w.lt6WnNo,
      ].sort((a, b) => a - b),
      bonus: w.ltBnsWnNo,
    }));
  }

  private async generateMondayEveningTrendJob(episode: number) {
    const drawRows = await this.loadAllDrawnRows();
    const trend =
      this.eveningShortsDataService.computeWeeklyTrendData(drawRows);

    const script = await this.geminiService.generateEveningDataShorts({
      episode,
      variant: 'TREND',
      trend,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.MON_EVENING_TREND },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.MON_EVENING_TREND,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      eveningData: {
        variant: 'TREND' as const,
        trend,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.MON_EVENING_TREND,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.MON_EVENING_TREND,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateTuesdayEveningBacktestJob(episode: number) {
    const [drawRows, usedJobs] = await Promise.all([
      this.loadAllDrawnRows(),
      prisma.youtubeShortsJob.findMany({
        where: {
          dayType: ShortsDayType.TUE_EVENING_BACKTEST,
          status: { not: ShortsJobStatus.FAILED },
          topicKey: { not: null },
        },
        select: { topicKey: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const usedKeys = usedJobs
      .map((j) => j.topicKey)
      .filter((k): k is string => Boolean(k));
    const { topic } =
      this.eveningShortsDataService.pickNextBacktestTopic(usedKeys);
    const backtest = this.eveningShortsDataService.runExtremeBacktest(
      topic,
      drawRows,
    );

    const script = await this.geminiService.generateEveningSimSignalShorts({
      episode,
      variant: 'BACKTEST',
      backtest,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.TUE_EVENING_BACKTEST },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.TUE_EVENING_BACKTEST,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      eveningSimSignal: {
        variant: 'BACKTEST' as const,
        backtest,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.TUE_EVENING_BACKTEST,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.TUE_EVENING_BACKTEST,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        topicKey: backtest.topicKey,
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateWednesdayEveningFactcheckJob(episode: number) {
    const [drawRows, usedJobs] = await Promise.all([
      this.loadAllDrawnRows(),
      prisma.youtubeShortsJob.findMany({
        where: {
          dayType: ShortsDayType.WED_EVENING_FACTCHECK,
          status: { not: ShortsJobStatus.FAILED },
          topicKey: { not: null },
        },
        select: { topicKey: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const usedKeys = usedJobs
      .map((j) => j.topicKey)
      .filter((k): k is string => Boolean(k));
    const { topic } =
      this.eveningShortsDataService.pickNextFactcheckTopic(usedKeys);
    const factcheck = this.eveningShortsDataService.computeFactcheckResult(
      topic,
      drawRows,
    );

    const script = await this.geminiService.generateEveningDataShorts({
      episode,
      variant: 'FACTCHECK',
      factcheck,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.WED_EVENING_FACTCHECK },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.WED_EVENING_FACTCHECK,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      eveningData: {
        variant: 'FACTCHECK' as const,
        factcheck,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.WED_EVENING_FACTCHECK,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.WED_EVENING_FACTCHECK,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        topicKey: factcheck.topicKey,
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateWednesdayEveningAnomalyJob(episode: number) {
    const drawRows = await this.loadAllDrawnRows();
    const anomaly = this.eveningShortsDataService.computeWeeklyAnomalyData(
      drawRows,
      episode,
    );

    const script = await this.geminiService.generateEveningDataShorts({
      episode,
      variant: 'ANOMALY',
      anomaly,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.WED_EVENING_ANOMALY },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.WED_EVENING_ANOMALY,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      eveningData: {
        variant: 'ANOMALY' as const,
        anomaly,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.WED_EVENING_ANOMALY,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.WED_EVENING_ANOMALY,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        topicKey: `anomaly-${episode}`,
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateThursdayEveningSignalJob(
    targetEpisode: number,
    prevRound: number,
  ) {
    const [prevWinning, prevPredictions] = await Promise.all([
      prisma.winningNumber.findUnique({ where: { episode: prevRound } }),
      prisma.prediction.findMany({
        where: { episode: prevRound },
        include: { algorithm: true },
        take: 40,
      }),
    ]);

    const prevWinningNumbers = prevWinning
      ? [
          prevWinning.lt1WnNo,
          prevWinning.lt2WnNo,
          prevWinning.lt3WnNo,
          prevWinning.lt4WnNo,
          prevWinning.lt5WnNo,
          prevWinning.lt6WnNo,
        ].sort((a, b) => a - b)
      : [3, 11, 19, 25, 34, 42];
    const prevBonusNumber = prevWinning?.ltBnsWnNo || 7;

    const candidates = prevPredictions
      .map((p) => {
        const nums = this.parsePredictionNumbers(p.numbers);
        if (!nums) return null;
        const algoInfo = getAlgorithmDisplayInfo(p.algorithmType);
        return {
          algorithmType: p.algorithmType,
          algorithmName: p.algorithm?.name || algoInfo.name,
          tier:
            p.algorithm?.tier === 'PREMIUM' ||
            p.algorithmType.endsWith('_PREMIUM')
              ? ('PREMIUM' as const)
              : ('STANDARD' as const),
          numbers: nums,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const aiSignal = this.eveningShortsDataService.selectAlgorithmMvp({
      prevEpisode: prevRound,
      targetEpisode,
      prevWinningNumbers,
      prevBonusNumber,
      candidates,
    });

    const script = await this.geminiService.generateEveningSimSignalShorts({
      episode: targetEpisode,
      variant: 'AI_SIGNAL',
      aiSignal,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.THU_EVENING_SIGNAL },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.THU_EVENING_SIGNAL,
      episode: targetEpisode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      eveningSimSignal: {
        variant: 'AI_SIGNAL' as const,
        aiSignal,
      },
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.THU_EVENING_SIGNAL,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode: targetEpisode,
        dayType: ShortsDayType.THU_EVENING_SIGNAL,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateFridayPremiumAnalysisJob(targetEpisode: number) {
    const friRecommendJob = await prisma.youtubeShortsJob.findFirst({
      where: {
        episode: targetEpisode,
        dayType: ShortsDayType.FRI_RECOMMEND,
        status: { not: ShortsJobStatus.FAILED },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!friRecommendJob) {
      throw new BadRequestException(
        `제 ${targetEpisode}회 금요일 07:00 추천번호(FRI_RECOMMEND) 잡이 먼저 생성되어야 게임 E PREMIUM 분석을 생성할 수 있습니다.`,
      );
    }

    const gameE = extractGameEFromRecommendedGames(
      friRecommendJob.recommendedGames,
    );
    const drawRows = await this.loadAllDrawnRows();

    const premiumAnalysis = this.fridayPremiumShortsService.analyzeGameE({
      episode: targetEpisode,
      sourceJobId: friRecommendJob.id,
      morningVideoId: friRecommendJob.youtubeVideoId,
      gameE,
      drawRows,
    });

    const script = await this.geminiService.generateFridayPremiumShorts({
      episode: targetEpisode,
      morningShortsUrl: premiumAnalysis.morningShortsUrl,
      gameLabel: premiumAnalysis.gameLabel,
      algorithmName: premiumAnalysis.algorithmName,
      numbers: premiumAnalysis.numbers,
      stats: premiumAnalysis.stats,
      geometry: premiumAnalysis.geometry,
      cooccurrence: premiumAnalysis.cooccurrence,
      historicalSim: premiumAnalysis.historicalSim,
    });

    const description = injectMorningShortsLink(
      script.description,
      friRecommendJob.youtubeVideoId,
    );

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.FRI_PREMIUM_ANALYSIS },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.FRI_PREMIUM_ANALYSIS,
      episode: targetEpisode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      premiumAnalysis,
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.FRI_PREMIUM_ANALYSIS,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode: targetEpisode,
        dayType: ShortsDayType.FRI_PREMIUM_ANALYSIS,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description,
        tags: JSON.stringify(script.tags),
        sourceJobId: friRecommendJob.id,
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateSaturdayUserWinnersJob(episode: number) {
    const [winning, prevWinning] = await Promise.all([
      prisma.winningNumber.findUnique({ where: { episode } }),
      prisma.winningNumber.findUnique({ where: { episode: episode - 1 } }),
    ]);

    if (!winning || !winning.isDrawn) {
      throw new BadRequestException(
        `제 ${episode}회 당첨번호가 아직 추첨되지 않아 이용자 당첨 리포트(SAT_USER_WINNERS)를 생성할 수 없습니다.`,
      );
    }

    const winningNumbers = [
      winning.lt1WnNo,
      winning.lt2WnNo,
      winning.lt3WnNo,
      winning.lt4WnNo,
      winning.lt5WnNo,
      winning.lt6WnNo,
    ].sort((a, b) => a - b);
    const bonusNumber = winning.ltBnsWnNo;

    const prevWinningNumbers =
      prevWinning && prevWinning.isDrawn
        ? [
            prevWinning.lt1WnNo,
            prevWinning.lt2WnNo,
            prevWinning.lt3WnNo,
            prevWinning.lt4WnNo,
            prevWinning.lt5WnNo,
            prevWinning.lt6WnNo,
          ]
        : [];

    const [userPredictions, personalPredictions, bannedWords] =
      await Promise.all([
        prisma.prediction.findMany({
          where: { episode, userId: { not: null } },
          include: { algorithm: true },
        }),
        prisma.personalPrediction.findMany({
          where: { episode },
        }),
        prisma.bannedWord.findMany({ select: { word: true } }),
      ]);

    const candidates: UserPredictionCandidateInput[] = [];
    const uniqueUserIds = new Set<string>();

    for (const pred of userPredictions) {
      if (!pred.userId) continue;
      const nums = this.parsePredictionNumbers(pred.numbers);
      if (!nums) continue;
      uniqueUserIds.add(pred.userId);
      const isPremium =
        pred.algorithm?.tier === 'PREMIUM' ||
        pred.algorithmType.endsWith('_PREMIUM');
      candidates.push({
        id: pred.id,
        userId: pred.userId,
        numbers: nums,
        sourceType: 'ALGORITHM',
        algorithmType: pred.algorithmType,
        tier: isPremium ? 'PREMIUM' : 'STANDARD',
        createdAt: pred.createdAt,
      });
    }

    for (const pp of personalPredictions) {
      const nums = [
        pp.pp1WnNo,
        pp.pp2WnNo,
        pp.pp3WnNo,
        pp.pp4WnNo,
        pp.pp5WnNo,
        pp.pp6WnNo,
      ].filter((n) => Number.isInteger(n) && n >= 1 && n <= 45);
      if (new Set(nums).size !== 6) continue;
      uniqueUserIds.add(pp.userId);
      candidates.push({
        id: pp.id,
        userId: pp.userId,
        numbers: nums,
        sourceType: 'PERSONAL',
        tier: 'PERSONAL',
        createdAt: pp.createdAt,
      });
    }

    const users =
      uniqueUserIds.size > 0
        ? await prisma.user.findMany({
            where: { id: { in: Array.from(uniqueUserIds) } },
            select: { id: true, nickname: true },
          })
        : [];

    const nicknameByUserId = new Map<string, string | null>(
      users.map((u) => [u.id, u.nickname]),
    );

    const bannedSet = new Set(bannedWords.map((b) => b.word));
    const isNicknameBlocked = (text: string): boolean => {
      const normalized = text.replace(/[^가-힣a-zA-Z0-9]/g, '');
      for (const word of bannedSet) {
        if (word && (normalized.includes(word) || text.includes(word))) {
          return true;
        }
      }
      return false;
    };

    const userWinners = this.saturdayUserWinnersService.buildPayload({
      episode,
      winningNumbers,
      bonusNumber,
      prevWinningNumbers,
      candidates,
      nicknameByUserId,
      isNicknameBlocked,
    });

    const script =
      await this.geminiService.generateSaturdayUserWinnersShorts(userWinners);

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.SAT_USER_WINNERS },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.SAT_USER_WINNERS,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      userWinners,
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.SAT_USER_WINNERS,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.SAT_USER_WINNERS,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        reviewSummary: JSON.stringify({
          mode: userWinners.mode,
          totalGeneratedGames: userWinners.totalGeneratedGames,
          totalWinners: userWinners.totalWinners,
          bestRank: userWinners.bestRank,
          nearMissCount: userWinners.nearMissCount,
        }),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private async generateSundayWinningPremiumJob(episode: number) {
    const winning = await prisma.winningNumber.findUnique({
      where: { episode },
    });

    if (!winning || !winning.isDrawn) {
      throw new BadRequestException(
        `제 ${episode}회 당첨번호가 아직 추첨되지 않아 1등 번호 PREMIUM 역해부(SUN_WINNING_PREMIUM)를 생성할 수 없습니다.`,
      );
    }

    const winningNumbers = [
      winning.lt1WnNo,
      winning.lt2WnNo,
      winning.lt3WnNo,
      winning.lt4WnNo,
      winning.lt5WnNo,
      winning.lt6WnNo,
    ].sort((a, b) => a - b);
    const bonusNumber = winning.ltBnsWnNo;
    const drawRows = await this.loadAllDrawnRows();

    const premiumAnalysis =
      this.fridayPremiumShortsService.analyzeWinningNumbers({
        episode,
        winningNumbers,
        bonusNumber,
        drawRows,
      });

    const script = await this.geminiService.generateSundayWinningPremiumShorts({
      episode,
      numbers: premiumAnalysis.numbers,
      bonusNumber,
      profileClassification:
        premiumAnalysis.profileClassification || '부분 편중형',
      stats: premiumAnalysis.stats,
      geometry: premiumAnalysis.geometry,
      cooccurrence: premiumAnalysis.cooccurrence,
      historicalSim: premiumAnalysis.historicalSim,
    });

    const ttsResult = await this.googleTtsService.synthesizeScenes(
      script.scenes,
      { dayType: ShortsDayType.SUN_WINNING_PREMIUM },
    );

    const manifest = {
      version: 1,
      dayType: ShortsDayType.SUN_WINNING_PREMIUM,
      episode,
      fps: SHORTS_FPS,
      width: 1080,
      height: 1920,
      totalFrames: ttsResult.totalFrames,
      title: script.title,
      ttsVoice: ttsResult.ttsVoice,
      premiumAnalysis,
      scenes: ttsResult.scenes,
    };

    const scheduledUploadAt = this.computeDefaultUploadTime(
      ShortsDayType.SUN_WINNING_PREMIUM,
    );

    const job = await prisma.youtubeShortsJob.create({
      data: {
        episode,
        dayType: ShortsDayType.SUN_WINNING_PREMIUM,
        status: ShortsJobStatus.READY_FOR_REVIEW,
        title: script.title,
        description: script.description,
        tags: JSON.stringify(script.tags),
        manifestJson: JSON.stringify(manifest),
        totalFrames: ttsResult.totalFrames,
        scheduledUploadAt,
      },
    });

    return { success: true, skipped: false, job };
  }

  private computeDefaultUploadTime(dayType: ShortsDayType): Date {
    return computeDefaultUploadTime(dayType);
  }
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const MORNING_07_DAY_TYPES = new Set<ShortsDayType>([
  ShortsDayType.MON_TRIVIA,
  ShortsDayType.TUE_TRIVIA,
  ShortsDayType.WED_TRIVIA,
  ShortsDayType.THU_TRIVIA,
  ShortsDayType.FRI_RECOMMEND,
]);

export function computeDefaultUploadTime(
  dayType: ShortsDayType,
  now: Date = new Date(),
): Date {
  const kstNow = new Date(now.getTime() + KST_OFFSET_MS);
  const year = kstNow.getUTCFullYear();
  const month = kstNow.getUTCMonth();
  const day = kstNow.getUTCDate();

  let targetHourKst = 18;
  if (
    dayType === ShortsDayType.SUN_REVIEW ||
    dayType === ShortsDayType.SAT_WEATHER
  ) {
    targetHourKst = 12;
  } else if (dayType === ShortsDayType.SAT_USER_WINNERS) {
    targetHourKst = 22;
  } else if (dayType === ShortsDayType.SUN_WINNING_PREMIUM) {
    targetHourKst = 20;
  } else if (MORNING_07_DAY_TYPES.has(dayType)) {
    targetHourKst = 7;
  }

  let targetUtcMs =
    Date.UTC(year, month, day, targetHourKst, 0, 0, 0) - KST_OFFSET_MS;

  if (MORNING_07_DAY_TYPES.has(dayType)) {
    // 전날 오후(14:00) 생성 시 다음 날 07:00 KST, 당일 07:00 이전 수동 생성 시 당일 07:00 KST
    if (targetUtcMs <= now.getTime()) {
      targetUtcMs =
        Date.UTC(year, month, day + 1, targetHourKst, 0, 0, 0) - KST_OFFSET_MS;
    }
    return new Date(targetUtcMs);
  }

  if (targetUtcMs <= now.getTime()) {
    const fallbackOffsetHours =
      dayType === ShortsDayType.SAT_USER_WINNERS ? 1 : 2;
    targetUtcMs = now.getTime() + fallbackOffsetHours * 60 * 60 * 1000;
  }
  return new Date(targetUtcMs);
}
