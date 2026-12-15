import { GeneratePredictionHandler } from './generate-prediction.handler';
import { GeneratePredictionCommand } from '../commands/generate-prediction.command';
import { DomainAlgorithm } from '../../domain/aggregates/algorithm.entity';
import { AlgorithmExecutor } from '../../domain/services/algorithm-executor';

describe('GeneratePredictionHandler', () => {
  const mockPredictionRepo = { create: jest.fn() };
  const mockWinningReader = {
    findAll: jest.fn(),
    findLatestWithWinningNumber: jest.fn(),
  };
  const mockBallStatusReader = { getBallTemperatures: jest.fn() };
  const mockAlgoRepo = { findByType: jest.fn() };
  const mockPublisher = {
    mergeObjectContext: jest.fn((x) => ({
      ...x,
      apply: jest.fn(),
      commit: jest.fn(),
      getNumberArray: () => x.getNumberArray(),
    })),
  };
  const mockHonService = {
    assertNoActiveRefundInquiry: jest.fn(),
    ensureSufficientHon: jest.fn(),
    deductHon: jest.fn(),
    chargeHon: jest.fn(),
  };
  const mockPolicy = { evaluate: jest.fn() };
  const mockRedis = { get: jest.fn(), set: jest.fn(), del: jest.fn() };

  let handler: GeneratePredictionHandler;

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.resetAllMocks();
    mockPublisher.mergeObjectContext.mockImplementation((x) => {
      x.apply = jest.fn();
      x.commit = jest.fn();
      return x;
    });
    mockWinningReader.findAll.mockResolvedValue([
      { episode: 1, numbers: [1, 2, 3, 4, 5, 6, 7] },
    ]);
    mockWinningReader.findLatestWithWinningNumber.mockResolvedValue({
      episode: 1,
      numbers: [1, 2, 3, 4, 5, 6, 7],
    });
    mockBallStatusReader.getBallTemperatures.mockResolvedValue({});
    handler = new GeneratePredictionHandler(
      mockPredictionRepo as any,
      mockWinningReader as any,
      mockBallStatusReader as any,
      mockAlgoRepo as any,
      mockPublisher as any,
      mockHonService as any,
      mockPolicy as any,
      mockRedis as any,
    );
  });

  it('does NOT deduct HON if AlgorithmExecutor throws an error', async () => {
    mockAlgoRepo.findByType.mockResolvedValue(
      new DomainAlgorithm('MCMC_PREMIUM', 20, 'MCMC', 'desc', 'PREMIUM'),
    );
    mockPolicy.evaluate.mockResolvedValue({
      allowed: true,
      chargeMode: 'HON',
      requiredHon: 20,
    });
    jest
      .spyOn(AlgorithmExecutor, 'execute')
      .mockRejectedValueOnce(new Error('Sim failure'));

    await expect(
      handler.execute(new GeneratePredictionCommand('MCMC_PREMIUM', 'user-1')),
    ).rejects.toThrow('Sim failure');

    expect(mockHonService.deductHon).not.toHaveBeenCalled();
  });

  it('executes algorithm, charges 0 HON for FREE_TRIAL, and records listPriceHon snapshot', async () => {
    mockAlgoRepo.findByType.mockResolvedValue(
      new DomainAlgorithm('MCMC_PREMIUM', 20, 'MCMC', 'desc', 'PREMIUM'),
    );
    mockPolicy.evaluate.mockResolvedValue({
      allowed: true,
      chargeMode: 'FREE_TRIAL',
      requiredHon: 0,
    });
    mockPredictionRepo.create.mockImplementation(async (p) => {
      p.id = 99;
      return p;
    });

    const pred = await handler.execute(
      new GeneratePredictionCommand('MCMC_PREMIUM', 'user-1'),
    );

    expect(mockHonService.deductHon).not.toHaveBeenCalled();
    expect(pred.chargedHon).toBe(0);
    expect(pred.listPriceHon).toBe(20);
    expect(pred.insight).toBeDefined();
    expect(mockRedis.del).toHaveBeenCalledWith(
      'user:user-1:predictions:history',
    );
  });

  it('filters out undrawn [0,0,0,0,0,0] episodes so 0 never appears in RECENT_PAIR_FREQUENCY', async () => {
    mockWinningReader.findAll.mockResolvedValue([
      { episode: 1, isDrawn: true, numbers: [3, 11, 19, 27, 34, 42, 7] },
      { episode: 2, isDrawn: false, numbers: [0, 0, 0, 0, 0, 0, 0] },
    ]);
    mockAlgoRepo.findByType.mockResolvedValue(
      new DomainAlgorithm(
        'RECENT_PAIR_FREQUENCY',
        2,
        '최근 2수 페어',
        'desc',
        'STANDARD',
      ),
    );
    mockPolicy.evaluate.mockResolvedValue({
      allowed: true,
      chargeMode: 'SUBSCRIBER_EXEMPT',
      requiredHon: 0,
    });
    mockPredictionRepo.create.mockImplementation(async (p) => {
      p.id = 100;
      return p;
    });

    const pred = await handler.execute(
      new GeneratePredictionCommand('RECENT_PAIR_FREQUENCY', 'user-1'),
    );

    const nums = pred.getNumberArray();
    expect(nums).toHaveLength(6);
    expect(nums.every((n) => n >= 1 && n <= 45)).toBe(true);
  });
});
