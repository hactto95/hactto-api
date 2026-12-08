import { EventPublisher } from '@nestjs/cqrs';
import { AnalyzeHandler } from './analyze.handler';
import { AnalyzeCommand } from '../commands/analyze.command';
import { AlgorithmExecutor } from '../../domain/services/algorithm-executor';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';
import { AnalysisWinningNumber } from '../../domain/aggregates/winning-number.entity';
import { DomainPrediction } from '../../domain/aggregates/prediction.entity';

describe('AnalyzeHandler', () => {
  const createMocks = () => {
    const predictionRepository = {
      findSystemPredictionKeys: jest.fn().mockResolvedValue([]),
      saveMany: jest.fn().mockResolvedValue(undefined),
      findWithoutAnalysisReliability: jest.fn().mockResolvedValue([]),
    };
    const winningNumberReader = {
      findWithoutAnalysis: jest.fn().mockResolvedValue([]),
      findAll: jest
        .fn()
        .mockResolvedValue([
          new AnalysisWinningNumber(1, [1, 2, 3, 4, 5, 6, 7], true),
          new AnalysisWinningNumber(2, [8, 9, 10, 11, 12, 13, 14], true),
          new AnalysisWinningNumber(3, [15, 16, 17, 18, 19, 20, 21], true),
          new AnalysisWinningNumber(4, [0, 0, 0, 0, 0, 0, 0], false),
        ]),
      findByEpisode: jest.fn().mockResolvedValue(null),
    };
    const algorithmRepository = {
      findAll: jest
        .fn()
        .mockResolvedValue([
          new DomainAlgorithm('MOST_FREQUENCY', 1, 'STANDARD'),
          new DomainAlgorithm('ENSEMBLE_PREMIUM', 3, 'PREMIUM'),
        ]),
    };
    const ballStatusReader = {
      getBallTemperatures: jest.fn().mockResolvedValue([]),
    };
    const analysisRepository = {
      insert: jest.fn().mockResolvedValue({ id: 1 }),
    };
    const winningNumberAnalysisRepository = {
      createMany: jest.fn().mockResolvedValue(undefined),
    };
    const publisher = {
      mergeObjectContext: jest.fn((obj) => obj),
    } as unknown as EventPublisher;
    const systemStatusService = {
      setAnalysisStatus: jest.fn().mockResolvedValue(undefined),
      updateProgress: jest.fn().mockResolvedValue(undefined),
    };
    const redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const handler = new AnalyzeHandler(
      predictionRepository as any,
      winningNumberReader as any,
      algorithmRepository as any,
      ballStatusReader as any,
      analysisRepository as any,
      winningNumberAnalysisRepository as any,
      publisher,
      systemStatusService as any,
      redisService as any,
    );

    return {
      handler,
      predictionRepository,
      winningNumberReader,
      algorithmRepository,
      systemStatusService,
      redisService,
    };
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('generates predictions for both STANDARD and PREMIUM algorithms across all drawn episodes and invalidates overview cache', async () => {
    const { handler, predictionRepository, redisService, systemStatusService } =
      createMocks();

    const executeSpy = jest
      .spyOn(AlgorithmExecutor, 'execute')
      .mockImplementation(
        async (algo, episode) =>
          new DomainPrediction(
            algo,
            episode,
            [25, 20, 18, 15, 12, 10],
            [1, 2, 3, 4, 5, 6],
          ),
      );

    await handler.execute(new AnalyzeCommand());

    // Drawn episodes are 1, 2, 3 (episode 4 is undrawn placeholder -> excluded)
    // Predictions start from index 1 -> episodes 2 and 3 for BOTH STANDARD & PREMIUM = 4 calls
    expect(executeSpy).toHaveBeenCalledTimes(4);
    expect(executeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'MOST_FREQUENCY' }),
      2,
      [[1, 2, 3, 4, 5, 6, 7]],
      undefined,
      undefined,
      undefined,
      expect.anything(),
    );
    expect(executeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'ENSEMBLE_PREMIUM' }),
      3,
      [
        [1, 2, 3, 4, 5, 6, 7],
        [8, 9, 10, 11, 12, 13, 14],
      ],
      undefined,
      undefined,
      undefined,
      expect.anything(),
    );

    expect(predictionRepository.saveMany).toHaveBeenCalledTimes(2);
    expect(redisService.del).toHaveBeenCalledWith('algorithm:all:overview:v1');
    expect(redisService.del).toHaveBeenCalledWith(
      'system:status:analysis-running',
    );
    expect(systemStatusService.setAnalysisStatus).toHaveBeenLastCalledWith(
      false,
    );
  });

  it('skips already-generated system prediction keys', async () => {
    const { handler, predictionRepository } = createMocks();
    predictionRepository.findSystemPredictionKeys.mockResolvedValue([
      { episode: 2, algorithmType: 'MOST_FREQUENCY' },
      { episode: 3, algorithmType: 'MOST_FREQUENCY' },
      { episode: 2, algorithmType: 'ENSEMBLE_PREMIUM' },
    ]);

    const executeSpy = jest
      .spyOn(AlgorithmExecutor, 'execute')
      .mockImplementation(
        async (algo, episode) =>
          new DomainPrediction(
            algo,
            episode,
            [25, 20, 18, 15, 12, 10],
            [1, 2, 3, 4, 5, 6],
          ),
      );

    await handler.execute(new AnalyzeCommand());

    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(executeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'ENSEMBLE_PREMIUM' }),
      3,
      expect.any(Array),
      undefined,
      undefined,
      undefined,
      expect.anything(),
    );
  });
});
