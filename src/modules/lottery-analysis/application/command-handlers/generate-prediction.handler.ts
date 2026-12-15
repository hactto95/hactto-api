import { CommandHandler, EventPublisher, ICommandHandler } from '@nestjs/cqrs';
import { GeneratePredictionCommand } from '../commands/generate-prediction.command';
import { BadRequestException, Inject } from '@nestjs/common';
import { HonService } from '../../../user/application/hon.service';
import {
  PREDICTION_REPOSITORY_TOKEN,
  IPredictionRepository,
} from '../../domain/ports/prediction.port';
import {
  WINNING_NUMBER_READER_TOKEN,
  WinningNumberReader,
} from '../../domain/ports/winning-number-reader.port';
import {
  BALL_STATUS_READER_TOKEN,
  BallStatusReader,
} from '../../domain/ports/ball-status-reader.port';
import { DomainPrediction } from '../../domain/aggregates/prediction.entity';
import { DomainAnalysis } from '../../domain/aggregates/analysis.entity';
import { AnalysisWinningNumber } from '../../domain/aggregates/winning-number.entity';
import { AlgorithmExecutor } from '../../domain/services/algorithm-executor';
import { PredictionGeneratedEvent } from '../../domain/events/prediction-generated.event';
import {
  ALGORITHM_REPOSITORY_TOKEN,
  IAlgorithmRepository,
} from '../../domain/ports/algorithm.port';
import { PremiumAccessPolicy } from '../services/premium-access.policy';
import { RedisService } from '../../../../helpers/redis/application/redis.service';

@CommandHandler(GeneratePredictionCommand)
export class GeneratePredictionHandler implements ICommandHandler<GeneratePredictionCommand> {
  constructor(
    @Inject(PREDICTION_REPOSITORY_TOKEN)
    private readonly predictionRepository: IPredictionRepository,
    @Inject(WINNING_NUMBER_READER_TOKEN)
    private readonly winningNumberReader: WinningNumberReader,
    @Inject(BALL_STATUS_READER_TOKEN)
    private readonly ballStatusReader: BallStatusReader,
    @Inject(ALGORITHM_REPOSITORY_TOKEN)
    private readonly algorithmTypeRepository: IAlgorithmRepository,
    private readonly publisher: EventPublisher,
    private readonly honService: HonService,
    private readonly premiumAccessPolicy: PremiumAccessPolicy,
    private readonly redisService: RedisService,
  ) {}

  async execute(command: GeneratePredictionCommand): Promise<DomainPrediction> {
    if (command.isTrial) {
      const winningNumbers: AnalysisWinningNumber[] =
        await this.winningNumberReader.findAll({ orderByEpisode: 'asc' });
      const drawnWinningNumbers = winningNumbers.filter(
        (wn) =>
          wn.isDrawn !== false &&
          wn.numbers.slice(0, 6).every((n) => n >= 1 && n <= 45),
      );
      const latestWinningNumber: AnalysisWinningNumber | null =
        await this.winningNumberReader.findLatestWithWinningNumber();
      if (!latestWinningNumber) {
        throw new Error('Not exists any winning number');
      }
      const algorithmType = await this.algorithmTypeRepository.findByType(
        command.type,
      );
      if (algorithmType.isAnyPremium()) {
        throw new BadRequestException(
          '1회 무료 체험에서는 스탠다드 알고리즘만 이용할 수 있습니다.',
        );
      }

      const executed = await AlgorithmExecutor.execute(
        algorithmType,
        latestWinningNumber.episode + 1,
        drawnWinningNumbers.map((winningNumber) => winningNumber.numbers),
        'guest-trial',
        command.weights,
        command.oddCount,
      );
      const temperatures = await this.ballStatusReader.getBallTemperatures(
        executed.getNumberArray(),
        executed.episode,
      );
      executed.analysis = DomainAnalysis.create(
        executed.getNumberArray(),
        temperatures,
      );
      (executed.analysis as any).temperatures = temperatures;
      executed.chargedHon = 0;
      executed.listPriceHon = 0;
      return executed;
    }

    if (!command.userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    const lockKey = `prediction:lock:${command.userId}`;
    const existingLock = await this.redisService.get(lockKey);
    if (existingLock) {
      throw new BadRequestException(
        '이전 번호 생성 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.',
      );
    }
    await this.redisService.set(lockKey, '1', 15);

    try {
      const winningNumbers: AnalysisWinningNumber[] =
        await this.winningNumberReader.findAll({ orderByEpisode: 'asc' });
      const drawnWinningNumbers = winningNumbers.filter(
        (wn) =>
          wn.isDrawn !== false &&
          wn.numbers.slice(0, 6).every((n) => n >= 1 && n <= 45),
      );
      const latestWinningNumber: AnalysisWinningNumber | null =
        await this.winningNumberReader.findLatestWithWinningNumber();
      if (!latestWinningNumber) {
        throw new Error('Not exists any winning number');
      }
      const latestEpisode: number = latestWinningNumber.episode;
      const algorithmType = await this.algorithmTypeRepository.findByType(
        command.type,
      );

      // 1. Refund inquiry lock & policy/balance pre-check BEFORE executing algorithm
      await this.honService.assertNoActiveRefundInquiry(command.userId);
      const decision = await this.premiumAccessPolicy.evaluate(
        command.userId,
        algorithmType,
      );
      if (decision.chargeMode === 'HON' && decision.requiredHon > 0) {
        await this.honService.ensureSufficientHon(
          command.userId,
          decision.requiredHon,
        );
      }

      // 2. Pure execution (if this throws, 0 HON is deducted)
      const executed = await AlgorithmExecutor.execute(
        algorithmType,
        latestEpisode + 1,
        drawnWinningNumbers.map((winningNumber) => winningNumber.numbers),
        command.userId,
        command.weights,
        command.oddCount,
      );

      const temperatures = await this.ballStatusReader.getBallTemperatures(
        executed.getNumberArray(),
        executed.episode,
      );
      executed.analysis = DomainAnalysis.create(
        executed.getNumberArray(),
        temperatures,
      );
      (executed.analysis as any).temperatures = temperatures;

      // 3. Deduct HON only after pure calculation succeeds
      let chargedHon = 0;
      if (decision.chargeMode === 'HON' && decision.requiredHon > 0) {
        chargedHon = await this.honService.deductHon(
          command.userId,
          decision.requiredHon,
          `로또 예측 생성(${algorithmType.name || command.type})`,
        );
      }
      executed.chargedHon = chargedHon;
      executed.listPriceHon = algorithmType.complexity;

      // 4. Persist prediction
      const created = await this.predictionRepository.create(executed);
      if (created.analysis) {
        (created.analysis as any).temperatures = temperatures;
      }
      created.insight = executed.insight;
      created.chargedHon = chargedHon;
      created.listPriceHon = algorithmType.complexity;

      await this.redisService.del(`user:${command.userId}:predictions:history`);
      await this.redisService.del(`user:${command.userId}:archive`);

      const prediction = this.publisher.mergeObjectContext(created);

      prediction.apply(
        new PredictionGeneratedEvent(
          prediction.id as number,
          prediction.algorithm.type,
          prediction.episode,
          prediction.userId,
          prediction.getNumberArray(),
        ),
      );
      prediction.commit();

      return prediction;
    } finally {
      await this.redisService.del(lockKey);
    }
  }
}
