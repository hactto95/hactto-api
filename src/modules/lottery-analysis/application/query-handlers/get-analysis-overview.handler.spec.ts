import { GetAnalysisOverviewHandler } from './get-analysis-overview.handler';
import { IPredictionRepository } from '../../domain/ports/prediction.port';
import { IAlgorithmRepository } from '../../domain/ports/algorithm.port';
import { RedisService } from '../../../../helpers/redis/application/redis.service';

describe('GetAnalysisOverviewHandler', () => {
  let handler: GetAnalysisOverviewHandler;
  let predictionRepo: jest.Mocked<
    Pick<IPredictionRepository, 'findAllByAlgorithmAndReliabilityIsNotNull'>
  >;
  let algorithmRepo: jest.Mocked<Pick<IAlgorithmRepository, 'findAll'>>;
  let redisService: jest.Mocked<Pick<RedisService, 'get' | 'set'>>;

  beforeEach(() => {
    predictionRepo = {
      findAllByAlgorithmAndReliabilityIsNotNull: jest.fn(),
    };
    algorithmRepo = {
      findAll: jest.fn(),
    };
    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    handler = new GetAnalysisOverviewHandler(
      predictionRepo as unknown as IPredictionRepository,
      algorithmRepo as unknown as IAlgorithmRepository,
      redisService as unknown as RedisService,
    );
  });

  it('computes overview metrics (average, recentAverage, momentum, stdDev, best, worst, highScoreRate, sparkline)', async () => {
    algorithmRepo.findAll.mockResolvedValue([
      { type: 'MIN_COUNT', tier: 'STANDARD' } as never,
    ]);
    predictionRepo.findAllByAlgorithmAndReliabilityIsNotNull.mockResolvedValue([
      { episode: 100, analysis: { getReliability: () => 40 } },
      { episode: 100, analysis: { getReliability: () => 60 } },
      { episode: 101, analysis: { getReliability: () => 70 } },
    ] as never);

    const result = await handler.execute();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      algorithm: 'MIN_COUNT',
      tier: 'STANDARD',
      average: 60,
      recentAverage: 60,
      momentum: 0,
      stdDev: 10,
      bestScore: 70,
      worstScore: 50,
      sampleCount: 3,
      episodeCount: 2,
      highScoreRate: 66.67,
      sparkline: [
        { episode: 100, score: 50 },
        { episode: 101, score: 70 },
      ],
    });
    expect(redisService.set).toHaveBeenCalledTimes(1);
  });

  it('includes ULTRA_PREMIUM algorithms with tier metadata even when sampleCount is 0', async () => {
    algorithmRepo.findAll.mockResolvedValue([
      {
        type: 'ANOMALY_REGIME_ULTRA_PREMIUM',
        tier: 'ULTRA_PREMIUM',
      } as never,
    ]);
    predictionRepo.findAllByAlgorithmAndReliabilityIsNotNull.mockResolvedValue(
      [],
    );

    const result = await handler.execute();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      algorithm: 'ANOMALY_REGIME_ULTRA_PREMIUM',
      tier: 'ULTRA_PREMIUM',
      sampleCount: 0,
      episodeCount: 0,
      average: 0,
    });
  });

  it('returns cached overview when present in Redis', async () => {
    const cached = [{ algorithm: 'MIN_COUNT', average: 55 }];
    redisService.get.mockResolvedValue(JSON.stringify(cached));

    const result = await handler.execute();

    expect(result).toEqual(cached);
    expect(algorithmRepo.findAll).not.toHaveBeenCalled();
  });
});
