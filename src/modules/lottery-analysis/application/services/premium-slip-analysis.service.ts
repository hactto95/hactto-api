import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { plainToClass } from 'class-transformer';
import {
  WINNING_NUMBER_READER_TOKEN,
  WinningNumberReader,
} from '../../domain/ports/winning-number-reader.port';
import { HonService } from '../../../user/application/hon.service';
import {
  PREMIUM_SLIP_ANALYSIS_FEATURE_CODE,
  PREMIUM_SLIP_ANALYSIS_HON,
  PREMIUM_SLIP_UPGRADE_HON,
  PremiumAccessPolicy,
  PremiumAccessStatus,
} from './premium-access.policy';
import { PersonalAnalysisAutoSaveService } from '../../../user/application/personal-analysis-autosave.service';
import { RedisService } from '../../../../helpers/redis/application/redis.service';
import {
  LottoSlipPatternAnalyzer,
  SlipGeometryAnalysis,
} from '../../domain/services/lotto-slip-pattern-analyzer';
import { CooccurrenceModel } from '../../domain/strategies/premium/core/cooccurrence-model';
import { buildPremiumInsight } from '../../domain/strategies/premium/core/insight-builder';
import { PremiumInsight } from '../../domain/strategies/premium/core/premium-types';
import {
  analyzeRegimeState,
  RegimeStateAnalysis,
} from '../../domain/strategies/ultra-premium/core/anomaly-regime-core';
import {
  computeTemporalContext,
  TemporalBallStats,
} from '../../domain/strategies/ultra-premium/core/temporal-resonance-core';
import {
  UltraSlipAnalysisData,
  UltraSlipAnalyzer,
} from '../../domain/services/ultra-slip-analyzer';
import { AnalyzePersonalPredictionCommand } from '../../../user/application/commands/analyze-personal-prediction.command';
import { DomainPersonalAnalysis } from '../../../user/domain/aggregates/personal-analysis.entity';
import { AnalyzePersonalPredictionResponseDto } from '../../../user/presentation/dtos/responses/analyze-personal-prediction-response.dto';

export interface PremiumSlipAnalysisResult {
  id: number;
  episode: number;
  upgraded: boolean;
  numbers: number[];
  analysis: AnalyzePersonalPredictionResponseDto;
  geometry: SlipGeometryAnalysis;
  insight: PremiumInsight;
  chargedHon: number;
  premiumAccess: PremiumAccessStatus;
}

export interface UltraPremiumSlipAnalysisResult extends PremiumSlipAnalysisResult {
  isPremium: true;
  isUltraPremium: true;
  ultraAnalysis: UltraSlipAnalysisData;
}

interface CachedEpisodeCoreStats {
  latestEpisode: number;
  drawnWinningNumbers: number[][];
  model: CooccurrenceModel;
  regime: RegimeStateAnalysis;
  temporalCtx: TemporalBallStats;
}

const HISTORICAL_SUM_MEAN = 138;
const HISTORICAL_SUM_STD = 31;

@Injectable()
export class PremiumSlipAnalysisService {
  private cachedEpisodeStats: CachedEpisodeCoreStats | null = null;

  constructor(
    @Inject(WINNING_NUMBER_READER_TOKEN)
    private readonly winningNumberReader: WinningNumberReader,
    private readonly commandBus: CommandBus,
    private readonly honService: HonService,
    private readonly premiumAccessPolicy: PremiumAccessPolicy,
    private readonly redisService: RedisService,
    private readonly autoSaveService: PersonalAnalysisAutoSaveService,
  ) {}

  async analyzeSlip(
    userId: string,
    prediction: number[],
    alias?: string,
  ): Promise<PremiumSlipAnalysisResult> {
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    const sortedNumbers = Array.from(
      new Set(
        (prediction || []).filter(
          (n) => Number.isInteger(n) && n >= 1 && n <= 45,
        ),
      ),
    ).sort((a, b) => a - b);

    if (sortedNumbers.length !== 6) {
      throw new BadRequestException(
        '1~45 사이의 서로 다른 번호 6개를 선택해 주세요.',
      );
    }

    const lockKey = `personal-slip:lock:${userId}`;
    const acquired = await this.redisService.setNx(lockKey, '1', 15);
    if (!acquired) {
      throw new BadRequestException(
        '이전 용지 분석 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.',
      );
    }

    try {
      // 0. Resolve current episode & check existing analysis (normal -> 5 HON upgrade, premium -> 409)
      const targetEpisode = await this.autoSaveService.resolveTargetEpisode();
      const existing = await this.autoSaveService.findExistingInEpisode(
        userId,
        targetEpisode,
        sortedNumbers,
      );
      if (existing?.isPremium) {
        throw new ConflictException({
          message: '이번 회차에 이미 PREMIUM 분석까지 완료한 조합입니다.',
          code: 'ALREADY_PREMIUM_ANALYZED',
          existingId: existing.id,
          isPremium: true,
        });
      }

      const isUpgrade = Boolean(existing && !existing.isPremium);
      const listHon = isUpgrade
        ? PREMIUM_SLIP_UPGRADE_HON
        : PREMIUM_SLIP_ANALYSIS_HON;

      // 1. Refund inquiry lock & policy/balance pre-check BEFORE heavy computation
      await this.honService.assertNoActiveRefundInquiry(userId);
      const decision = await this.premiumAccessPolicy.evaluateSlipAnalysis(
        userId,
        listHon,
      );
      if (decision.chargeMode === 'HON' && decision.requiredHon > 0) {
        await this.honService.ensureSufficientHon(userId, decision.requiredHon);
      }

      // 2. Pure computation outside DB transaction/lock (if this throws, 0 HON is deducted)
      const geometry = LottoSlipPatternAnalyzer.analyze(sortedNumbers);

      const [coreStats, personalAnalysis] = await Promise.all([
        this.getEpisodeCoreStats(),
        this.commandBus.execute<
          AnalyzePersonalPredictionCommand,
          DomainPersonalAnalysis
        >(new AnalyzePersonalPredictionCommand(sortedNumbers)),
      ]);

      const insight = this.computeQuantitativeInsight(
        sortedNumbers,
        coreStats.model,
      );
      const analysis = plainToClass(
        AnalyzePersonalPredictionResponseDto,
        personalAnalysis,
      );

      // 3. Persist auto-save / in-place upgrade, then deduct HON atomically (rollback DB on HON failure)
      const persisted = await this.autoSaveService.persistPremiumResult({
        userId,
        episode: targetEpisode,
        sortedNumbers,
        personalAnalysis,
        geometry,
        insight,
        existingId: existing ? existing.id : null,
        alias,
      });

      let chargedHon = 0;
      if (decision.chargeMode === 'HON' && decision.requiredHon > 0) {
        try {
          await this.premiumAccessPolicy.evaluateSlipAnalysis(
            userId,
            decision.requiredHon,
          );
          chargedHon = await this.honService.deductHon(
            userId,
            decision.requiredHon,
            isUpgrade
              ? '로또용지 PREMIUM 업그레이드'
              : '로또용지 PREMIUM 심층 분석',
            false,
            PREMIUM_SLIP_ANALYSIS_FEATURE_CODE,
          );
        } catch (err) {
          await this.autoSaveService.rollbackPremiumPersist(
            persisted.id,
            persisted.upgraded,
          );
          await this.autoSaveService.invalidateUserArchiveCaches(userId);
          throw err;
        }
      }

      const premiumAccess = await this.premiumAccessPolicy.getStatus(userId);

      return {
        id: persisted.id,
        episode: targetEpisode,
        upgraded: persisted.upgraded,
        numbers: sortedNumbers,
        analysis,
        geometry,
        insight,
        chargedHon,
        premiumAccess,
      };
    } finally {
      await this.redisService.del(lockKey);
    }
  }

  async analyzeUltraSlip(
    userId: string,
    prediction: number[],
    alias?: string,
  ): Promise<UltraPremiumSlipAnalysisResult> {
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    const sortedNumbers = Array.from(
      new Set(
        (prediction || []).filter(
          (n) => Number.isInteger(n) && n >= 1 && n <= 45,
        ),
      ),
    ).sort((a, b) => a - b);

    if (sortedNumbers.length !== 6) {
      throw new BadRequestException(
        '1~45 사이의 서로 다른 번호 6개를 선택해 주세요.',
      );
    }

    const lockKey = `personal-slip:lock:${userId}`;
    const acquired = await this.redisService.setNx(lockKey, '1', 15);
    if (!acquired) {
      throw new BadRequestException(
        '이전 용지 분석 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.',
      );
    }

    try {
      await this.honService.assertNoActiveRefundInquiry(userId);
      // 0. Resolve current episode & check existing analysis (NORMAL or PREMIUM -> U-PREMIUM upgrade, U-PREMIUM -> 409)
      const targetEpisode = await this.autoSaveService.resolveTargetEpisode();
      const existing = await this.autoSaveService.findExistingInEpisode(
        userId,
        targetEpisode,
        sortedNumbers,
      );
      if (existing?.isUltraPremium) {
        throw new ConflictException({
          message:
            '이번 회차에 이미 U · PREMIUM 초고도화 분석까지 완료한 조합입니다.',
          code: 'ALREADY_ULTRA_PREMIUM_ANALYZED',
          existingId: existing.id,
          isPremium: true,
          isUltraPremium: true,
        });
      }

      // 1. Strict subscriber-only check BEFORE heavy computation
      await this.premiumAccessPolicy.evaluateUltraSlipAnalysis(userId);

      // 2. Pure computation using episode-cached immutable core stats
      const geometry = LottoSlipPatternAnalyzer.analyze(sortedNumbers);
      const [coreStats, personalAnalysis] = await Promise.all([
        this.getEpisodeCoreStats(),
        this.commandBus.execute<
          AnalyzePersonalPredictionCommand,
          DomainPersonalAnalysis
        >(new AnalyzePersonalPredictionCommand(sortedNumbers)),
      ]);

      const insight = this.computeQuantitativeInsight(
        sortedNumbers,
        coreStats.model,
      );
      const ultraAnalysis = UltraSlipAnalyzer.analyze(
        sortedNumbers,
        coreStats.drawnWinningNumbers,
        {
          regime: coreStats.regime,
          temporalCtx: coreStats.temporalCtx,
        },
      );
      const analysis = plainToClass(
        AnalyzePersonalPredictionResponseDto,
        personalAnalysis,
      );

      // 3. Persist auto-save / in-place upgrade (0 HON for subscribers)
      const persisted = await this.autoSaveService.persistUltraPremiumResult({
        userId,
        episode: targetEpisode,
        sortedNumbers,
        personalAnalysis,
        geometry,
        insight,
        ultraAnalysis,
        existingId: existing ? existing.id : null,
        alias,
      });

      const premiumAccess = await this.premiumAccessPolicy.getStatus(userId);

      return {
        id: persisted.id,
        episode: targetEpisode,
        upgraded: persisted.upgraded,
        numbers: sortedNumbers,
        analysis,
        geometry,
        insight,
        ultraAnalysis,
        isPremium: true,
        isUltraPremium: true,
        chargedHon: 0,
        premiumAccess,
      };
    } finally {
      await this.redisService.del(lockKey);
    }
  }

  private async getEpisodeCoreStats(): Promise<CachedEpisodeCoreStats> {
    const winningNumbers = await this.winningNumberReader.findAll({
      orderByEpisode: 'asc',
    });
    const drawn = winningNumbers.filter(
      (wn) =>
        wn.isDrawn !== false &&
        wn.numbers.slice(0, 6).every((n) => n >= 1 && n <= 45),
    );
    const latestEpisode =
      drawn.length > 0 ? drawn[drawn.length - 1].episode : 0;

    if (
      this.cachedEpisodeStats &&
      this.cachedEpisodeStats.latestEpisode === latestEpisode &&
      this.cachedEpisodeStats.drawnWinningNumbers.length === drawn.length
    ) {
      return this.cachedEpisodeStats;
    }

    const drawnWinningNumbers = drawn.map((wn) => wn.numbers);
    const model = CooccurrenceModel.fromDraws(drawnWinningNumbers);
    const regime = analyzeRegimeState(drawnWinningNumbers);
    const temporalCtx = computeTemporalContext(drawnWinningNumbers);

    this.cachedEpisodeStats = {
      latestEpisode,
      drawnWinningNumbers,
      model,
      regime,
      temporalCtx,
    };
    return this.cachedEpisodeStats;
  }

  private computeQuantitativeInsight(
    sortedNumbers: number[],
    model: CooccurrenceModel,
  ): PremiumInsight {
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

    // Bayesian log-likelihood score combining marginal posterior & pairwise lift
    const marginalLogSum = sortedNumbers.reduce(
      (acc, n) => acc + Math.log(Math.max(1e-6, model.marginalProb[n] ?? 0.13)),
      0,
    );
    const bayesianLogScore = marginalLogSum + pmiSum * 0.35;

    const comboSum = sortedNumbers.reduce((a, b) => a + b, 0);
    const sumZScore = (comboSum - HISTORICAL_SUM_MEAN) / HISTORICAL_SUM_STD;
    const graphDensity =
      pairCount > 0 ? (positiveEdgeCount / pairCount) * 100 : 0;

    return buildPremiumInsight(sortedNumbers, model, {
      avgPmi: pairCount > 0 ? pmiSum / pairCount : 0,
      avgLift: pairCount > 0 ? liftSum / pairCount : 1,
      avgPhi: pairCount > 0 ? phiSum / pairCount : 0,
      totalMi: miSum,
      tripletSupport: tripletSum * 100,
      bayesianLogScore,
      graphDensity,
      sumZScore,
    });
  }
}
