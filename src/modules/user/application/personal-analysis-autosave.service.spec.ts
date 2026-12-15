import { ConflictException } from '@nestjs/common';
import {
  NORMAL_PERSONAL_ANALYSIS_HON,
  PersonalAnalysisAutoSaveService,
} from './personal-analysis-autosave.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
    personalPrediction: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    personalAnalysis: {
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('PersonalAnalysisAutoSaveService', () => {
  let service: PersonalAnalysisAutoSaveService;
  let commandBus: { execute: jest.Mock };
  let honService: {
    isEffectiveSubscriber: jest.Mock;
    assertNoActiveRefundInquiry: jest.Mock;
    ensureSufficientHon: jest.Mock;
    deductHon: jest.Mock;
  };
  let redisService: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
  };

  const mockDomainAnalysis = {
    id: 0,
    sum: 135,
    cnt0s: 1,
    cnt10s: 2,
    cnt20s: 1,
    cnt30s: 1,
    cnt40s: 1,
    sumLastDigits: 25,
    lastDigit0: '[]',
    lastDigit1: '[11]',
    lastDigit2: '[2,42]',
    lastDigit3: '[]',
    lastDigit4: '[34]',
    lastDigit5: '[15]',
    lastDigit6: '[]',
    lastDigit7: '[27]',
    lastDigit8: '[]',
    lastDigit9: '[]',
    even: 3,
    odd: 3,
    hot: 2,
    warm: 2,
    cold: 2,
    low: 3,
    high: 3,
    ac: 8,
    consecutive: [],
    pair: [],
    prime: 2,
    composite: 4,
    mul3: 2,
    win1: 0,
    win2: 0,
    win3: 0,
    win4: 1,
    win5: 10,
    isPremium: false,
    premiumGeometry: null,
    premiumInsight: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    commandBus = { execute: jest.fn().mockResolvedValue(mockDomainAnalysis) };
    honService = {
      assertNoActiveRefundInquiry: jest.fn().mockResolvedValue(undefined),
      isEffectiveSubscriber: jest.fn().mockResolvedValue(false),
      ensureSufficientHon: jest.fn().mockResolvedValue(undefined),
      deductHon: jest.fn().mockResolvedValue(NORMAL_PERSONAL_ANALYSIS_HON),
    };
    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    service = new PersonalAnalysisAutoSaveService(
      commandBus as any,
      honService as any,
      redisService as any,
    );

    (prisma.winningNumber.findFirst as jest.Mock).mockResolvedValue({
      episode: 1217,
    });
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn) =>
      fn({
        winningNumber: { upsert: prisma.winningNumber.upsert },
        personalPrediction: { create: prisma.personalPrediction.create },
      }),
    );
  });

  it('auto-saves new normal analysis, deducts 5 HON, and invalidates archive caches', async () => {
    (prisma.personalPrediction.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.personalPrediction.create as jest.Mock).mockResolvedValue({
      id: 99,
    });

    const result = await service.analyzeAndSaveNormal(
      'user-1',
      [42, 2, 15, 11, 34, 27],
    );

    expect(result.id).toBe(99);
    expect(result.episode).toBe(1218);
    expect(result.numbers).toEqual([2, 11, 15, 27, 34, 42]);
    expect(result.chargedHon).toBe(5);
    expect(prisma.winningNumber.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { episode: 1218 } }),
    );
    expect(honService.deductHon).toHaveBeenCalledWith(
      'user-1',
      5,
      '로또 번호 분석',
    );
    expect(redisService.del).toHaveBeenCalledWith('user:user-1:archive');
    expect(redisService.del).toHaveBeenCalledWith(
      'user:user-1:personal-predictions:history',
    );
  });

  it('rejects duplicate combination in current episode with 409 and 0 HON deducted', async () => {
    (prisma.personalPrediction.findFirst as jest.Mock).mockResolvedValue({
      id: 55,
      episode: 1218,
      personalAnalysis: { isPremium: false },
    });

    await expect(
      service.analyzeAndSaveNormal('user-1', [2, 11, 15, 27, 34, 42]),
    ).rejects.toThrow(ConflictException);

    expect(honService.deductHon).not.toHaveBeenCalled();
    expect(prisma.personalPrediction.create).not.toHaveBeenCalled();
  });

  it('compensates (deletes saved record) if HON deduction fails after save', async () => {
    (prisma.personalPrediction.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.personalPrediction.create as jest.Mock).mockResolvedValue({
      id: 101,
    });
    (prisma.personalPrediction.delete as jest.Mock).mockResolvedValue({
      id: 101,
    });
    honService.deductHon.mockRejectedValue(new Error('INSUFFICIENT_HON'));

    await expect(
      service.analyzeAndSaveNormal('user-1', [2, 11, 15, 27, 34, 42]),
    ).rejects.toThrow('INSUFFICIENT_HON');

    expect(prisma.personalPrediction.delete).toHaveBeenCalledWith({
      where: { id: 101 },
    });
  });

  it('upgrades existing normal personal analysis in-place for premium mode', async () => {
    const res = await service.persistPremiumResult({
      userId: 'user-1',
      episode: 1218,
      sortedNumbers: [2, 11, 15, 27, 34, 42],
      personalAnalysis: mockDomainAnalysis as any,
      geometry: { pattern: 'diagonal' },
      insight: { score: 88 },
      existingId: 55,
    });

    expect(res).toEqual({ id: 55, upgraded: true });
    expect(prisma.personalAnalysis.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 55 },
        data: expect.objectContaining({
          isPremium: true,
          upgradedAt: expect.any(Date),
        }),
      }),
    );
    expect(redisService.del).toHaveBeenCalledWith('user:user-1:archive');
  });
});
