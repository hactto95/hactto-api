import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { plainToClass } from 'class-transformer';
import { prisma } from '../../../libs/prisma';
import { RedisService } from '../../../helpers/redis/application/redis.service';
import { HonService } from './hon.service';
import { AnalyzePersonalPredictionCommand } from './commands/analyze-personal-prediction.command';
import { DomainPersonalAnalysis } from '../domain/aggregates/personal-analysis.entity';
import { AnalyzePersonalPredictionResponseDto } from '../presentation/dtos/responses/analyze-personal-prediction-response.dto';
import { InfraPersonalAnalysisMapper } from '../infrastructure/mappers/infra-personal-analysis.mapper';

export const NORMAL_PERSONAL_ANALYSIS_HON = 5;

export interface NormalPersonalAnalysisResult extends AnalyzePersonalPredictionResponseDto {
  id: number;
  episode: number;
  numbers: number[];
  chargedHon: number;
}

export interface ExistingPersonalAnalysisRecord {
  id: number;
  episode: number;
  isPremium: boolean;
  isUltraPremium: boolean;
}

@Injectable()
export class PersonalAnalysisAutoSaveService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly honService: HonService,
    private readonly redisService: RedisService,
  ) {}

  normalizeNumbers(prediction: number[]): number[] {
    const sorted = Array.from(
      new Set(
        (prediction || []).filter(
          (n) => Number.isInteger(n) && n >= 1 && n <= 45,
        ),
      ),
    ).sort((a, b) => a - b);

    if (sorted.length !== 6) {
      throw new BadRequestException(
        '1~45 사이의 서로 다른 번호 6개를 선택해 주세요.',
      );
    }
    return sorted;
  }

  async resolveTargetEpisode(): Promise<number> {
    const latestDrawn = await prisma.winningNumber.findFirst({
      where: { isDrawn: true },
      orderBy: { episode: 'desc' },
      select: { episode: true },
    });
    return (latestDrawn?.episode ?? 0) + 1;
  }

  async findExistingInEpisode(
    userId: string,
    episode: number,
    sortedNumbers: number[],
  ): Promise<ExistingPersonalAnalysisRecord | null> {
    const existing = await prisma.personalPrediction.findFirst({
      where: {
        userId,
        episode,
        pp1WnNo: sortedNumbers[0],
        pp2WnNo: sortedNumbers[1],
        pp3WnNo: sortedNumbers[2],
        pp4WnNo: sortedNumbers[3],
        pp5WnNo: sortedNumbers[4],
        pp6WnNo: sortedNumbers[5],
      },
      include: {
        personalAnalysis: {
          select: { isPremium: true, isUltraPremium: true },
        },
      },
    });

    if (!existing) return null;
    return {
      id: existing.id,
      episode: existing.episode,
      isPremium: Boolean(existing.personalAnalysis?.isPremium),
      isUltraPremium: Boolean(existing.personalAnalysis?.isUltraPremium),
    };
  }

  async invalidateUserArchiveCaches(userId: string): Promise<void> {
    await Promise.all([
      this.redisService.del(`user:${userId}:archive`),
      this.redisService.del(`user:${userId}:personal-predictions:history`),
    ]);
  }

  async ensureWinningNumberPlaceholder(
    tx: any,
    episode: number,
  ): Promise<void> {
    await tx.winningNumber.upsert({
      where: { episode },
      update: {},
      create: {
        episode,
        lt1WnNo: 0,
        lt2WnNo: 0,
        lt3WnNo: 0,
        lt4WnNo: 0,
        lt5WnNo: 0,
        lt6WnNo: 0,
        ltBnsWnNo: 0,
        isDrawn: false,
      },
    });
  }

  async analyzeTrial(
    prediction: number[],
  ): Promise<NormalPersonalAnalysisResult> {
    const sortedNumbers = this.normalizeNumbers(prediction);
    const targetEpisode = await this.resolveTargetEpisode();
    const personalAnalysis = await this.commandBus.execute<
      AnalyzePersonalPredictionCommand,
      DomainPersonalAnalysis
    >(new AnalyzePersonalPredictionCommand(sortedNumbers));

    const dto = plainToClass(
      AnalyzePersonalPredictionResponseDto,
      personalAnalysis,
    );

    return {
      ...dto,
      id: 0,
      episode: targetEpisode,
      numbers: sortedNumbers,
      chargedHon: 0,
    };
  }

  async analyzeAndSaveNormal(
    userId: string,
    prediction: number[],
    alias?: string,
  ): Promise<NormalPersonalAnalysisResult> {
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    const sortedNumbers = this.normalizeNumbers(prediction);
    const lockKey = `personal-analysis:lock:${userId}`;
    const existingLock = await this.redisService.get(lockKey);
    if (existingLock) {
      throw new BadRequestException(
        '이전 번호 분석 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.',
      );
    }
    await this.redisService.set(lockKey, '1', 10);

    try {
      const targetEpisode = await this.resolveTargetEpisode();
      const existing = await this.findExistingInEpisode(
        userId,
        targetEpisode,
        sortedNumbers,
      );
      if (existing) {
        throw new ConflictException({
          message: existing.isPremium
            ? '이번 회차에 이미 PREMIUM 분석까지 완료한 조합입니다.'
            : '이번 회차에 이미 분석한 조합입니다. PREMIUM 분석으로 업그레이드할 수 있습니다 (5 HON).',
          code: existing.isPremium
            ? 'ALREADY_PREMIUM_ANALYZED'
            : 'ALREADY_ANALYZED_COMBINATION',
          existingId: existing.id,
          isPremium: existing.isPremium,
        });
      }

      await this.honService.assertNoActiveRefundInquiry(userId);
      const isSubscriber = await this.honService.isEffectiveSubscriber(userId);
      if (!isSubscriber) {
        await this.honService.ensureSufficientHon(
          userId,
          NORMAL_PERSONAL_ANALYSIS_HON,
        );
      }

      // Pure computation outside DB transaction
      const personalAnalysis = await this.commandBus.execute<
        AnalyzePersonalPredictionCommand,
        DomainPersonalAnalysis
      >(new AnalyzePersonalPredictionCommand(sortedNumbers));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id: _ignoredId, ...analysisData } =
        InfraPersonalAnalysisMapper.toPersistence(personalAnalysis);

      const normalizedAlias = alias?.trim() ? alias.trim().slice(0, 40) : null;

      const saved = await prisma.$transaction(async (tx) => {
        await this.ensureWinningNumberPlaceholder(tx, targetEpisode);
        return tx.personalPrediction.create({
          data: {
            userId,
            episode: targetEpisode,
            alias: normalizedAlias,
            pp1WnNo: sortedNumbers[0],
            pp2WnNo: sortedNumbers[1],
            pp3WnNo: sortedNumbers[2],
            pp4WnNo: sortedNumbers[3],
            pp5WnNo: sortedNumbers[4],
            pp6WnNo: sortedNumbers[5],
            personalAnalysis: {
              create: {
                ...analysisData,
                isPremium: false,
                premiumGeometry: null,
                premiumInsight: null,
                upgradedAt: null,
              },
            },
          },
          select: { id: true },
        });
      });

      let chargedHon = 0;
      try {
        chargedHon = await this.honService.deductHon(
          userId,
          NORMAL_PERSONAL_ANALYSIS_HON,
          '로또 번호 분석',
        );
      } catch (err) {
        // Compensate: remove auto-saved record if HON deduction fails
        await prisma.personalPrediction
          .delete({ where: { id: saved.id } })
          .catch(() => undefined);
        throw err;
      }

      await this.invalidateUserArchiveCaches(userId);

      const dto = plainToClass(
        AnalyzePersonalPredictionResponseDto,
        personalAnalysis,
      );

      return {
        ...dto,
        id: saved.id,
        episode: targetEpisode,
        numbers: sortedNumbers,
        chargedHon,
      };
    } finally {
      await this.redisService.del(lockKey);
    }
  }

  async persistPremiumResult(params: {
    userId: string;
    episode: number;
    sortedNumbers: number[];
    personalAnalysis: DomainPersonalAnalysis;
    geometry: unknown;
    insight: unknown;
    existingId: number | null;
    alias?: string;
  }): Promise<{ id: number; upgraded: boolean }> {
    const {
      userId,
      episode,
      sortedNumbers,
      personalAnalysis,
      geometry,
      insight,
      existingId,
      alias,
    } = params;

    const geometryJson = JSON.stringify(geometry);
    const insightJson = JSON.stringify(insight);
    const normalizedAlias = alias?.trim() ? alias.trim().slice(0, 40) : null;

    if (existingId) {
      await prisma.personalAnalysis.update({
        where: { id: existingId },
        data: {
          isPremium: true,
          premiumGeometry: geometryJson,
          premiumInsight: insightJson,
          upgradedAt: new Date(),
        },
      });
      if (normalizedAlias) {
        await prisma.personalPrediction.updateMany({
          where: { id: existingId, alias: null },
          data: { alias: normalizedAlias },
        });
      }
      await this.invalidateUserArchiveCaches(userId);
      return { id: existingId, upgraded: true };
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _ignoredId, ...analysisData } =
      InfraPersonalAnalysisMapper.toPersistence(personalAnalysis);

    const saved = await prisma.$transaction(async (tx) => {
      await this.ensureWinningNumberPlaceholder(tx, episode);
      return tx.personalPrediction.create({
        data: {
          userId,
          episode,
          alias: normalizedAlias,
          pp1WnNo: sortedNumbers[0],
          pp2WnNo: sortedNumbers[1],
          pp3WnNo: sortedNumbers[2],
          pp4WnNo: sortedNumbers[3],
          pp5WnNo: sortedNumbers[4],
          pp6WnNo: sortedNumbers[5],
          personalAnalysis: {
            create: {
              ...analysisData,
              isPremium: true,
              premiumGeometry: geometryJson,
              premiumInsight: insightJson,
              upgradedAt: null,
            },
          },
        },
        select: { id: true },
      });
    });

    await this.invalidateUserArchiveCaches(userId);
    return { id: saved.id, upgraded: false };
  }

  async persistUltraPremiumResult(params: {
    userId: string;
    episode: number;
    sortedNumbers: number[];
    personalAnalysis: DomainPersonalAnalysis;
    geometry: unknown;
    insight: unknown;
    ultraAnalysis: unknown;
    existingId: number | null;
    alias?: string;
  }): Promise<{ id: number; upgraded: boolean }> {
    const {
      userId,
      episode,
      sortedNumbers,
      personalAnalysis,
      geometry,
      insight,
      ultraAnalysis,
      existingId,
      alias,
    } = params;

    const geometryJson = JSON.stringify(geometry);
    const insightJson = JSON.stringify(insight);
    const ultraJson = JSON.stringify(ultraAnalysis);
    const normalizedAlias = alias?.trim() ? alias.trim().slice(0, 40) : null;

    if (existingId) {
      await prisma.personalAnalysis.update({
        where: { id: existingId },
        data: {
          isPremium: true,
          isUltraPremium: true,
          premiumGeometry: geometryJson,
          premiumInsight: insightJson,
          ultraAnalysis: ultraJson,
          upgradedAt: new Date(),
        },
      });
      if (normalizedAlias) {
        await prisma.personalPrediction.updateMany({
          where: { id: existingId, alias: null },
          data: { alias: normalizedAlias },
        });
      }
      await this.invalidateUserArchiveCaches(userId);
      return { id: existingId, upgraded: true };
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _ignoredId, ...analysisData } =
      InfraPersonalAnalysisMapper.toPersistence(personalAnalysis);

    const saved = await prisma.$transaction(async (tx) => {
      await this.ensureWinningNumberPlaceholder(tx, episode);
      return tx.personalPrediction.create({
        data: {
          userId,
          episode,
          alias: normalizedAlias,
          pp1WnNo: sortedNumbers[0],
          pp2WnNo: sortedNumbers[1],
          pp3WnNo: sortedNumbers[2],
          pp4WnNo: sortedNumbers[3],
          pp5WnNo: sortedNumbers[4],
          pp6WnNo: sortedNumbers[5],
          personalAnalysis: {
            create: {
              ...analysisData,
              isPremium: true,
              isUltraPremium: true,
              premiumGeometry: geometryJson,
              premiumInsight: insightJson,
              ultraAnalysis: ultraJson,
              upgradedAt: null,
            },
          },
        },
        select: { id: true },
      });
    });

    await this.invalidateUserArchiveCaches(userId);
    return { id: saved.id, upgraded: false };
  }

  async rollbackPremiumPersist(id: number, upgraded: boolean): Promise<void> {
    if (upgraded) {
      await prisma.personalAnalysis
        .update({
          where: { id },
          data: {
            isPremium: false,
            premiumGeometry: null,
            premiumInsight: null,
            upgradedAt: null,
          },
        })
        .catch(() => undefined);
    } else {
      await prisma.personalPrediction
        .delete({ where: { id } })
        .catch(() => undefined);
    }
  }
}
