import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { PublishAiWeeklyBriefingCommand } from '../commands/publish-ai-weekly-briefing.command';
import {
  GeminiRetryExhaustedError,
  GeminiService,
  WeatherSimilarityBriefingInfo,
} from '../../../../common/services/gemini.service';
import { SlackNotifierService } from '../../../../common/services/slack-notifier.service';
import { prisma } from '../../../../libs/prisma';
import {
  BoardCategory,
  ShortsDayType,
} from '../../../../generated/prisma/client';
import {
  AI_ANALYST_USER_ID,
  ensureAiAnalystUser,
} from '../../../user/infrastructure/seeds/ai-analyst.seed';
import { GetLatestWinningNumberQuery } from '../../../number/application/queries/get-latest-winning-number.query';
import { GetWinningNumberByEpisodeQuery } from '../../../number/application/queries/get-winning-number-by-episode.query';
import { getAlgorithmDisplayInfo } from '../../domain/constants/algorithm-display-names';
import { LotteryAnalyzer } from '../../../../libs/lottery-analyzer';
import {
  AI_POST_TYPES,
  WeeklyKnowhowMetadata,
  buildYoutubeShortsUrl,
  formatWeatherSummary,
} from '../../domain/types/ai-post-metadata.types';

@CommandHandler(PublishAiWeeklyBriefingCommand)
export class PublishAiWeeklyBriefingHandler implements ICommandHandler<PublishAiWeeklyBriefingCommand> {
  private readonly logger = new Logger(PublishAiWeeklyBriefingHandler.name);

  constructor(
    private readonly queryBus: QueryBus,
    private readonly geminiService: GeminiService,
    private readonly slackNotifierService: SlackNotifierService,
  ) {}

  async execute(command: PublishAiWeeklyBriefingCommand): Promise<{
    success: boolean;
    postId?: number;
    skipped?: boolean;
    round?: number;
    title?: string;
  }> {
    let targetRound = command.round || 0;
    try {
      // 1. 최신 당첨 번호 조회 (직전 회차) 및 이번 주 추첨 목표 회차 결정
      const latestWinning = await this.queryBus.execute(
        new GetLatestWinningNumberQuery(),
      );

      let prevWinning = latestWinning;
      if (command.round) {
        targetRound = command.round;
        const prevEpisode = await this.queryBus.execute(
          new GetWinningNumberByEpisodeQuery(command.round - 1),
        );
        if (prevEpisode) {
          prevWinning = prevEpisode;
        }
      } else if (latestWinning) {
        targetRound = latestWinning.episode + 1;
      }

      if (!prevWinning || !targetRound) {
        this.logger.warn(
          command.round
            ? `제 ${command.round}회차 기준 직전 당첨 번호를 찾을 수 없습니다.`
            : '최신 당첨 번호를 찾을 수 없습니다.',
        );
        return { success: false };
      }

      const prevRound = prevWinning.episode;

      // 2. 멱등성 검사: (lottoRound, KNOWHOW, isAi, aiPostType='WEEKLY_KNOWHOW')
      const existing = await prisma.post.findFirst({
        where: {
          lottoRound: targetRound,
          category: BoardCategory.KNOWHOW,
          isAi: true,
          aiPostType: AI_POST_TYPES.WEEKLY_KNOWHOW,
          isDeleted: false,
        },
      });

      if (existing && !command.force) {
        this.logger.log(
          `제 ${targetRound}회차 AI 토요일 노하우 글이 이미 존재합니다 (Post ID: ${existing.id}). 스킵합니다.`,
        );
        return {
          success: true,
          postId: existing.id,
          skipped: true,
          round: targetRound,
          title: existing.title,
        };
      }

      // 3. AI 분석관 계정 보장
      await ensureAiAnalystUser();

      // 4. 직전 회차 및 최근 5회차 통계 계산
      const numberArray = prevWinning.getNumberArray();
      const sixBalls = numberArray
        .slice(0, 6)
        .sort((a: number, b: number) => a - b);
      const bonusBall = numberArray[6] || 0;

      const oddCount = sixBalls.filter((n: number) => n % 2 !== 0).length;
      const oddEvenRatio = `${oddCount}:${6 - oddCount}`;
      const sumRange = sixBalls.reduce(
        (acc: number, curr: number) => acc + curr,
        0,
      );

      let recentHotNumbers: number[] = [];
      let recentColdNumbers: number[] = [];
      try {
        const recentWinnings = await prisma.winningNumber.findMany({
          where: { episode: { lte: prevRound } },
          orderBy: { episode: 'desc' },
          take: 5,
        });

        if (recentWinnings.length > 0) {
          const freqMap: Record<number, number> = {};
          for (let i = 1; i <= 45; i++) freqMap[i] = 0;

          recentWinnings.forEach((w) => {
            [
              w.lt1WnNo,
              w.lt2WnNo,
              w.lt3WnNo,
              w.lt4WnNo,
              w.lt5WnNo,
              w.lt6WnNo,
            ].forEach((num) => {
              if (num >= 1 && num <= 45) {
                freqMap[num] = (freqMap[num] || 0) + 1;
              }
            });
          });

          recentHotNumbers = Object.keys(freqMap)
            .map(Number)
            .filter((n) => freqMap[n] >= 2)
            .sort((a, b) => freqMap[b] - freqMap[a]);

          recentColdNumbers = Object.keys(freqMap)
            .map(Number)
            .filter((n) => freqMap[n] === 0);
        }
      } catch (err) {
        this.logger.warn(
          `최근 5회차 당첨번호 통계 조회 실패 (기본값 사용): ${err}`,
        );
      }

      // 5. 금요일 숏츠(FRI_RECOMMEND)에서 AI ONE-PICK 1조합 추출 (5게임 전체는 제외)
      const onePick = await this.resolveFridayOnePick(targetRound, sixBalls);
      const onePickSum = onePick.numbers.reduce((a, b) => a + b, 0);
      const onePickOdd = onePick.numbers.filter((n) => n % 2 !== 0).length;
      const onePickLow = onePick.numbers.filter((n) => n <= 22).length;
      const onePickAc = LotteryAnalyzer.calculateArithmeticComplexity(
        onePick.numbers,
      );
      const onePickOddEven = `${onePickOdd}:${6 - onePickOdd}`;
      const onePickLowHigh = `${onePickLow}:${6 - onePickLow}`;

      // 6. 토요일 날씨 유사도 숏츠(SAT_WEATHER) 조회 (Best-Effort)
      const weatherData = await this.resolveSaturdayWeatherSimilarity(
        targetRound,
        onePick.numbers,
      );

      // 7. 구조화 메타데이터 구성
      const aiMetadata: WeeklyKnowhowMetadata = {
        schemaVersion: 1,
        type: AI_POST_TYPES.WEEKLY_KNOWHOW,
        targetRound,
        onePick: {
          numbers: onePick.numbers,
          algorithmName: onePick.sourceName,
          sum: onePickSum,
          oddEvenRatio: onePickOddEven,
          lowHighRatio: onePickLowHigh,
          ac: onePickAc,
        },
        ...(weatherData ? { weatherSimilarity: weatherData.metadata } : {}),
      };

      // 8. Gemini 3.8 API 호출 (최대 3회 재시도, 3.5 폴백 없음)
      const { title, content } = await this.geminiService.generateBriefing(
        {
          round: prevRound,
          targetRound,
          winningNumbers: sixBalls,
          bonusNumber: bonusBall,
          oddEvenRatio,
          sumRange,
          recentHotNumbers,
          recentColdNumbers,
          bestPickGame: {
            label: onePick.label,
            numbers: onePick.numbers,
            sourceName: onePick.sourceName,
            reason: onePick.reason,
            sum: onePickSum,
            oddEvenRatio: onePickOddEven,
            lowHighRatio: onePickLowHigh,
            ac: onePickAc,
          },
          weatherSimilarity: weatherData?.briefingInfo,
        },
        { modelOverride: command.modelOverride },
      );

      // 9. DB 게시글 저장
      const serializedMeta = JSON.stringify(aiMetadata);
      let post;
      if (existing) {
        post = await prisma.post.update({
          where: { id: existing.id },
          data: {
            title,
            content,
            isAi: true,
            isAdmin: true,
            category: BoardCategory.KNOWHOW,
            aiPostType: AI_POST_TYPES.WEEKLY_KNOWHOW,
            aiMetadata: serializedMeta,
          },
        });
        this.logger.log(
          `제 ${targetRound}회차 기존 AI 토요일 노하우 게시글이 업데이트되었습니다 (Post ID: ${post.id})`,
        );
      } else {
        post = await prisma.post.create({
          data: {
            userId: AI_ANALYST_USER_ID,
            category: BoardCategory.KNOWHOW,
            title,
            content,
            lottoRound: targetRound,
            isAdmin: true,
            isAi: true,
            aiPostType: AI_POST_TYPES.WEEKLY_KNOWHOW,
            aiMetadata: serializedMeta,
          },
        });
        this.logger.log(
          `제 ${targetRound}회차 AI 토요일 노하우 게시글이 발행되었습니다 (Post ID: ${post.id})`,
        );
      }

      // 10. 슬랙 알림 발송
      await this.slackNotifierService.notifyAiPostPublished({
        round: targetRound,
        title: post.title,
        postId: post.id,
        postType: AI_POST_TYPES.WEEKLY_KNOWHOW,
      });

      return {
        success: true,
        postId: post.id,
        round: targetRound,
        title: post.title,
      };
    } catch (error: any) {
      this.logger.error('AI 토요일 노하우 글 발행 중 오류 발생:', error);
      const isExhausted = error instanceof GeminiRetryExhaustedError;
      await this.slackNotifierService.notifyAiPostFailed(
        targetRound,
        error?.message || String(error),
        {
          postType: AI_POST_TYPES.WEEKLY_KNOWHOW,
          model: isExhausted ? error.model : undefined,
          attempts: isExhausted ? error.attempts : undefined,
        },
      );
      throw error;
    }
  }

  private async resolveFridayOnePick(
    targetRound: number,
    prevSixBalls: number[],
  ): Promise<{
    label: string;
    numbers: number[];
    sourceName: string;
    reason: string;
  }> {
    try {
      const friJob = await prisma.youtubeShortsJob.findFirst({
        where: {
          episode: targetRound,
          dayType: ShortsDayType.FRI_RECOMMEND,
        },
        orderBy: { id: 'desc' },
      });

      if (friJob?.manifestJson) {
        const manifest = JSON.parse(friJob.manifestJson);
        const bestPick = manifest?.recommendation?.bestPickGame;
        if (
          bestPick &&
          Array.isArray(bestPick.numbers) &&
          bestPick.numbers.length === 6
        ) {
          const sorted = bestPick.numbers
            .map(Number)
            .sort((a: number, b: number) => a - b);
          return {
            label: bestPick.label || 'AI ONE-PICK',
            numbers: sorted,
            sourceName: bestPick.sourceName || '핵또 프리미엄 AI 알고리즘',
            reason:
              bestPick.reason ||
              bestPick.description ||
              `제 ${targetRound}회 금요일 숏츠에서 선정된 프리미엄 AI ONE-PICK 조합`,
          };
        }
      }
    } catch (err) {
      this.logger.warn(
        `금요일 숏츠(FRI_RECOMMEND) AI ONE-PICK 조회 실패, Prediction 폴백 사용: ${err}`,
      );
    }

    // Fallback: latest PREMIUM/top prediction for targetRound
    try {
      const prediction = await prisma.prediction.findFirst({
        where: { episode: targetRound },
        include: { algorithm: true },
        orderBy: { id: 'desc' },
      });
      if (prediction?.numbers) {
        const parsed = JSON.parse(prediction.numbers);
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
          const sorted = nums.sort((a, b) => a - b);
          const algoInfo = getAlgorithmDisplayInfo(prediction.algorithmType);
          const sourceName = prediction.algorithm?.name || algoInfo.name;
          const matchCount = sorted.filter((n) =>
            prevSixBalls.includes(n),
          ).length;
          return {
            label: 'AI ONE-PICK',
            numbers: sorted,
            sourceName,
            reason: `[${sourceName}] 기반으로 산출된 제 ${targetRound}회 대표 조합 (직전 회차와 ${matchCount}수 연계)`,
          };
        }
      }
    } catch (err) {
      this.logger.warn(`Prediction 폴백 조회 실패: ${err}`);
    }

    return {
      label: 'AI ONE-PICK',
      numbers: [3, 11, 19, 25, 34, 42],
      sourceName: getAlgorithmDisplayInfo('SUM_BALANCE').name,
      reason:
        '역대 당첨 총합 황금 구간(120~150)과 홀짝 3:3 균형 기반 기본 조합',
    };
  }

  private async resolveSaturdayWeatherSimilarity(
    targetRound: number,
    onePickNumbers: number[],
  ): Promise<{
    metadata: NonNullable<WeeklyKnowhowMetadata['weatherSimilarity']>;
    briefingInfo: WeatherSimilarityBriefingInfo;
  } | null> {
    try {
      const satJob = await prisma.youtubeShortsJob.findFirst({
        where: {
          episode: targetRound,
          dayType: ShortsDayType.SAT_WEATHER,
        },
        orderBy: { id: 'desc' },
      });

      if (!satJob?.manifestJson) return null;

      const manifest = JSON.parse(satJob.manifestJson);
      const weather = manifest?.weather;
      if (!weather || !weather.matchedEpisode) return null;

      const matchedWinningNumbers: number[] = Array.isArray(
        weather.matchedWinningNumbers,
      )
        ? weather.matchedWinningNumbers.map(Number)
        : [];
      const overlappingNumbers = onePickNumbers.filter((n) =>
        matchedWinningNumbers.includes(n),
      );
      const youtubeVideoId = satJob.youtubeVideoId || null;
      const youtubeShortsUrl = buildYoutubeShortsUrl(youtubeVideoId);

      const metadata: NonNullable<WeeklyKnowhowMetadata['weatherSimilarity']> =
        {
          satShortsJobId: satJob.id,
          youtubeVideoId,
          youtubeShortsUrl,
          todayDate: String(weather.todayDate || ''),
          todayWeather: formatWeatherSummary(weather.todayWeather),
          matchedEpisode: Number(weather.matchedEpisode),
          matchedDate: String(weather.matchedDate || ''),
          matchedWeather: formatWeatherSummary(weather.matchedWeather),
          similarityPercent: Number(weather.similarityPercent || 0),
          matchedWinningNumbers,
          matchedBonusNumber: Number(weather.matchedBonusNumber || 0),
          overlappingNumbers,
        };

      const briefingInfo: WeatherSimilarityBriefingInfo = {
        todayDate: metadata.todayDate,
        todayWeather: metadata.todayWeather,
        matchedEpisode: metadata.matchedEpisode,
        matchedDate: metadata.matchedDate,
        matchedWeather: metadata.matchedWeather,
        similarityPercent: metadata.similarityPercent,
        matchedWinningNumbers: metadata.matchedWinningNumbers,
        matchedBonusNumber: metadata.matchedBonusNumber,
        overlappingNumbers: metadata.overlappingNumbers,
        youtubeShortsUrl: metadata.youtubeShortsUrl,
      };

      return { metadata, briefingInfo };
    } catch (err) {
      this.logger.warn(
        `토요일 날씨 유사도 숏츠(SAT_WEATHER) 조회 실패 (Best-Effort 계속 진행): ${err}`,
      );
      return null;
    }
  }
}
