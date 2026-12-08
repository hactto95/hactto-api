import { CommandHandler, EventPublisher, ICommandHandler } from '@nestjs/cqrs';
import { AnalyzeCommand } from '../commands/analyze.command';
import { Inject, Logger } from '@nestjs/common';
import {
  IPredictionRepository,
  PREDICTION_REPOSITORY_TOKEN,
} from '../../domain/ports/prediction.port';
import {
  WINNING_NUMBER_READER_TOKEN,
  WinningNumberReader,
} from '../../domain/ports/winning-number-reader.port';
import { DomainPrediction } from '../../domain/aggregates/prediction.entity';
import { AnalysisWinningNumber } from '../../domain/aggregates/winning-number.entity';
import { AlgorithmExecutor } from '../../domain/services/algorithm-executor';

import { SystemStatusService } from '../../../../common/utils/system-status/system-status.service';
import {
  ALGORITHM_REPOSITORY_TOKEN,
  IAlgorithmRepository,
} from '../../domain/ports/algorithm.port';
import { RedisService } from '../../../../helpers/redis/application/redis.service';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';
import {
  BALL_STATUS_READER_TOKEN,
  BallStatusReader,
} from '../../domain/ports/ball-status-reader.port';
import {
  ANALYSIS_REPOSITORY_TOKEN,
  IAnalysisRepository,
} from '../../domain/ports/analysis.port';
import {
  WINNING_NUMBER_ANALYSIS_REPOSITORY_TOKEN,
  IWinningNumberAnalysisRepository,
} from '../../domain/ports/winning-number-analysis.port';
import { DomainWinningNumberAnalysis } from '../../domain/aggregates/winning-number-analysis.entity';
import { DomainAnalysis } from '../../domain/aggregates/analysis.entity';

const RUNNING_LOCK_KEY = 'system:status:analysis-running';
const LOCK_TTL_SECONDS = 1800; // 30-minute rolling safety TTL
const EXECUTION_CONCURRENCY = 5;
const PREDICTION_SAVE_CHUNK_SIZE = 50;
const RELIABILITY_SAVE_CHUNK_SIZE = 200;

@CommandHandler(AnalyzeCommand)
export class AnalyzeHandler implements ICommandHandler<AnalyzeCommand> {
  private readonly logger = new Logger(AnalyzeHandler.name);

  constructor(
    @Inject(PREDICTION_REPOSITORY_TOKEN)
    private readonly predictionRepository: IPredictionRepository,
    @Inject(WINNING_NUMBER_READER_TOKEN)
    private readonly winningNumberReader: WinningNumberReader,
    @Inject(ALGORITHM_REPOSITORY_TOKEN)
    private readonly algorithmRepository: IAlgorithmRepository,
    @Inject(BALL_STATUS_READER_TOKEN)
    private readonly ballStatusReader: BallStatusReader,
    @Inject(ANALYSIS_REPOSITORY_TOKEN)
    private readonly analysisRepository: IAnalysisRepository,
    @Inject(WINNING_NUMBER_ANALYSIS_REPOSITORY_TOKEN)
    private readonly winningNumberAnalysisRepository: IWinningNumberAnalysisRepository,
    private readonly publisher: EventPublisher,
    private readonly systemStatusService: SystemStatusService,
    private readonly redisService: RedisService,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async execute(command: AnalyzeCommand): Promise<void> {
    const isRunning = await this.redisService.get(RUNNING_LOCK_KEY);
    if (isRunning === 'true') {
      this.logger.warn(
        '⚠️ Analysis is already in progress. Skipping duplicate run.',
      );
      return;
    }

    try {
      await this.redisService.set(RUNNING_LOCK_KEY, 'true', LOCK_TTL_SECONDS);
      // Lock system status so users see the maintenance/analyzing page
      await this.systemStatusService.setAnalysisStatus(true);
      const estTimeIso = this.getEstimatedCompletionIso();

      // 1. Initialize winning number analyses first
      await this.systemStatusService.updateProgress(
        10,
        '분석 데이터 환경 초기화 중',
        estTimeIso,
      );
      await this.initializeWinningNumberAnalyses();

      // 2. Load drawn winning numbers once and initialize ALL algorithms (STANDARD + PREMIUM)
      const allWinningNumbers: AnalysisWinningNumber[] =
        await this.winningNumberReader.findAll({
          orderByEpisode: 'asc',
        });
      const drawnWinningNumbers = allWinningNumbers.filter(
        (wn) =>
          wn.isDrawn !== false &&
          wn.numbers.slice(0, 6).every((n) => n >= 1 && n <= 45),
      );

      const algorithms = await this.initializeAlgorithms(
        drawnWinningNumbers,
        estTimeIso,
      );

      // 3. Evaluate reliability for all unanalyzed predictions (STANDARD + PREMIUM + user)
      await this.systemStatusService.updateProgress(
        95,
        '예측 신뢰도 평가 진행 중',
        estTimeIso,
      );
      await this.redisService.set(RUNNING_LOCK_KEY, 'true', LOCK_TTL_SECONDS);

      const winningNumberMap = new Map<number, AnalysisWinningNumber>();
      for (const wn of drawnWinningNumbers) {
        winningNumberMap.set(wn.episode, wn);
      }

      const targetPredictions: DomainPrediction[] =
        await this.predictionRepository.findWithoutAnalysisReliability();

      const resultsToSave: DomainPrediction[] = [];

      for (const result of targetPredictions) {
        const winningNumber =
          winningNumberMap.get(result.episode) ??
          (await this.winningNumberReader.findByEpisode(result.episode));
        if (!winningNumber || !winningNumber.isDrawn) continue;

        const prediction = this.publisher.mergeObjectContext(result);
        prediction.calculateReliability(
          winningNumber,
          prediction.weights.toValues(),
        );

        resultsToSave.push(prediction);
      }

      if (resultsToSave.length > 0) {
        for (
          let i = 0;
          i < resultsToSave.length;
          i += RELIABILITY_SAVE_CHUNK_SIZE
        ) {
          const chunk = resultsToSave.slice(i, i + RELIABILITY_SAVE_CHUNK_SIZE);
          await this.predictionRepository.saveMany(chunk);
          for (const prediction of chunk) {
            if (prediction.userId) {
              prediction.commit();
            }
          }
        }
      }

      // 4. Invalidate global algorithm statistics caches once after batch completion
      await this.invalidateStatisticsCaches(algorithms);
    } finally {
      await this.redisService.del(RUNNING_LOCK_KEY);
      this.logger.debug(
        '🔓 Analysis processing completed. Releasing system lock.',
      );
      await this.systemStatusService.setAnalysisStatus(false);
    }
  }

  private getEstimatedCompletionIso(): string {
    const today = new Date();
    const estTime = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      21,
      12,
      0,
    );
    return estTime.toISOString();
  }

  private async invalidateStatisticsCaches(
    algorithms: DomainAlgorithm[],
  ): Promise<void> {
    await this.redisService.del('algorithm:all:overview:v1');
    await this.redisService.del('algorithm:all:average-reliability');
    await this.redisService.del('algorithm:all:averages-list');
    for (const algo of algorithms) {
      await this.redisService.del(`algorithm:${algo.type}:average-reliability`);
    }
  }

  private async initializeWinningNumberAnalyses(): Promise<void> {
    this.logger.debug(`Initializing winning number analyses.`);
    const winningNumbersToAnalyze =
      await this.winningNumberReader.findWithoutAnalysis();
    if (winningNumbersToAnalyze.length === 0) {
      this.logger.debug(`No new winning numbers to analyze.`);
      return;
    }

    this.logger.debug(
      `Found ${winningNumbersToAnalyze.length} winning numbers to analyze.`,
    );

    const batchSize = 10;
    const accumulatedWinningNumberAnalyses: DomainWinningNumberAnalysis[] = [];

    for (let i = 0; i < winningNumbersToAnalyze.length; i += batchSize) {
      const batch = winningNumbersToAnalyze.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (wn) => {
          const temperatures = await this.ballStatusReader.getBallTemperatures(
            wn.numbers,
            wn.episode,
          );
          const analysis = DomainAnalysis.create(wn.numbers, temperatures);
          const savedAnalysis = await this.analysisRepository.insert(analysis);
          return new DomainWinningNumberAnalysis(wn.episode, savedAnalysis.id!);
        }),
      );
      accumulatedWinningNumberAnalyses.push(...batchResults);
    }

    if (accumulatedWinningNumberAnalyses.length > 0) {
      this.logger.debug(
        `Saving ${accumulatedWinningNumberAnalyses.length} winning number analyses...`,
      );
      await this.winningNumberAnalysisRepository.createMany(
        accumulatedWinningNumberAnalyses,
      );
    }
  }

  private async initializeAlgorithms(
    drawnWinningNumbers: AnalysisWinningNumber[],
    estTimeIso: string,
  ): Promise<DomainAlgorithm[]> {
    this.logger.debug(`Initializing algorithms (STANDARD + PREMIUM).`);
    const cacheKey = 'algorithm:all';
    const cachedData = await this.redisService.get(cacheKey);
    let algorithms: DomainAlgorithm[];
    if (!cachedData) {
      algorithms = await this.algorithmRepository.findAll();
      await this.redisService.set(cacheKey, JSON.stringify(algorithms));
    } else {
      algorithms = JSON.parse(cachedData);
    }

    if (algorithms.length === 0 || drawnWinningNumbers.length < 2) {
      return algorithms;
    }

    const data: number[][] = drawnWinningNumbers.map(
      (winningNumber) => winningNumber.numbers,
    );

    const existingPredictions =
      await this.predictionRepository.findSystemPredictionKeys();
    const existingSet = new Set<string>();
    for (const p of existingPredictions) {
      existingSet.add(`${p.episode}:${p.algorithmType}`);
    }

    let algoIndex = 0;
    for (const algorithm of algorithms) {
      const episodes: { episode: number; i: number }[] = [];
      for (let i = 1; i < drawnWinningNumbers.length; i++) {
        const episode = drawnWinningNumbers[i].episode;
        const key = `${episode}:${algorithm.type}`;

        if (!existingSet.has(key)) {
          episodes.push({ episode, i });
        }
      }

      const basePercent = 15 + (algoIndex / algorithms.length) * 75;
      const algoWeight = 75 / algorithms.length;

      await this.systemStatusService.updateProgress(
        Math.round(basePercent),
        `알고리즘 분석 진행 중 (${algoIndex + 1}/${algorithms.length})`,
        estTimeIso,
      );

      if (episodes.length === 0) {
        algoIndex++;
        continue;
      }

      let pendingResults: DomainPrediction[] = [];
      let completedCount = 0;

      for (let i = 0; i < episodes.length; i += EXECUTION_CONCURRENCY) {
        const batch = episodes.slice(i, i + EXECUTION_CONCURRENCY);
        const batchResults = await Promise.all(
          batch.map(async ({ episode, i: historyIndex }) => {
            try {
              return await AlgorithmExecutor.execute(
                algorithm,
                episode,
                data.slice(0, historyIndex),
                undefined,
                undefined,
                undefined,
                this.ballStatusReader,
              );
            } catch (err) {
              this.logger.error(
                `[${algorithm.type}] Failed to execute episode ${episode}: ${err instanceof Error ? err.message : String(err)}`,
              );
              return null;
            }
          }),
        );

        for (const res of batchResults) {
          if (res) pendingResults.push(res);
        }
        completedCount += batch.length;

        if (
          pendingResults.length >= PREDICTION_SAVE_CHUNK_SIZE ||
          completedCount >= episodes.length
        ) {
          if (pendingResults.length > 0) {
            this.logger.debug(
              `[${algorithm.type}] Saving chunk of ${pendingResults.length} predictions (${completedCount}/${episodes.length})...`,
            );
            await this.predictionRepository.saveMany(pendingResults);
            pendingResults = [];
          }

          await this.redisService.set(
            RUNNING_LOCK_KEY,
            'true',
            LOCK_TTL_SECONDS,
          );

          const chunkPercent = Math.min(
            94,
            Math.round(
              basePercent + (completedCount / episodes.length) * algoWeight,
            ),
          );
          await this.systemStatusService.updateProgress(
            chunkPercent,
            `알고리즘 분석 진행 중 (${algoIndex + 1}/${algorithms.length} · ${completedCount}/${episodes.length}회차)`,
            estTimeIso,
          );
        }
      }

      algoIndex++;
    }

    return algorithms;
  }
}
