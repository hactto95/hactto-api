import { BadRequestException } from '@nestjs/common';
import { RefundService } from './refund.service';
import { HonValuationService } from './hon-valuation.service';
import { PaymentService } from './payment.service';
import { HonService } from './hon.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    inquiry: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    paymentProjection: {
      findMany: jest.fn(),
    },
    prediction: {
      findMany: jest.fn(),
    },
    personalPrediction: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('RefundService (Audit Fixes & Discounted Subscription Refunds)', () => {
  let refundService: RefundService;
  let honValuationService: jest.Mocked<HonValuationService>;
  let paymentService: jest.Mocked<PaymentService>;
  let honService: jest.Mocked<HonService>;

  beforeEach(() => {
    jest.clearAllMocks();
    honValuationService = {
      calculatePaidHonValuation: jest.fn(),
      computeSubscriptionBillingSchedule: jest.fn(),
    } as unknown as jest.Mocked<HonValuationService>;
    paymentService = {
      cancelPayment: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<PaymentService>;
    honService = {} as jest.Mocked<HonService>;

    refundService = new RefundService(
      honValuationService,
      paymentService,
      honService,
    );
  });

  it('always filters out event-free- payments in calculateRefundQuote (fixes confirmRefund leak)', async () => {
    (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([]);

    await expect(
      refundService.calculateRefundQuote('user-1', new Date()),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.paymentProjection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          NOT: { paymentKey: { startsWith: 'event-free-' } },
        }),
      }),
    );
  });

  it('never deducts HON or confirms refund when calculated refund is 0 won', async () => {
    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue({
      id: 10,
      userId: 'user-1',
      type: 'REFUND',
      refundStatus: 'PROPOSED',
      paymentId: 'pay-1',
      createdAt: new Date(),
      answer: 'proposed',
      user: { hon: { paidBalance: 10, freeBalance: 50 } },
    });
    (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
      {
        paymentId: 'pay-1',
        amount: 1000,
        refundedAmount: 0,
        productType: 'HON_30',
        createdAt: new Date(),
      },
    ]);
    honValuationService.calculatePaidHonValuation.mockResolvedValue({
      paidBalance: 10,
      matchedHon: 10,
      valuationWon: 333,
      activeLots: [
        {
          paymentId: 'pay-1',
          amount: 1000,
          refundedAmount: 0,
          refundableLimit: 1000,
          packHon: 30,
          remainingHonInLot: 10,
          usedHonInLot: 20, // 1000 * 0.9 - 20 * 50 = -100 -> 0원
          proportionalWon: 333,
          createdAt: new Date(),
        },
      ],
    });

    await expect(refundService.confirmRefund(10, 'user-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(paymentService.cancelPayment).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refunds discounted subscription by cancelling cash portion and restoring unused converted paid HON', async () => {
    const paymentDate = new Date('2026-12-14T00:00:00Z');
    const inquiryDate = new Date('2026-12-16T00:00:00Z'); // within 7 days

    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue({
      id: 20,
      userId: 'user-sub',
      type: 'REFUND',
      refundStatus: 'PROPOSED',
      paymentId: 'pay-sub-disc',
      createdAt: inquiryDate,
      answer: 'proposed',
      user: { hon: { paidBalance: 0, freeBalance: 50 } },
    });
    // Discounted monthly subscription: 7,000원 cash + 5,000원 (200 HON) discount
    (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
      {
        paymentId: 'pay-sub-disc',
        amount: 7000,
        refundedAmount: 0,
        productType: 'SUB_MONTHLY',
        originalAmount: 12000,
        discountAmount: 5000,
        convertedPaidHon: 200,
        createdAt: paymentDate,
      },
    ]);
    (prisma.prediction.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalPrediction.findMany as jest.Mock).mockResolvedValue([]);

    const tx = {
      subscription: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      hon: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'user-sub',
          freeBalance: 50,
          paidBalance: 0,
        }),
        upsert: jest.fn().mockResolvedValue(undefined),
      },
      honEvent: {
        create: jest.fn().mockResolvedValue(undefined),
      },
      inquiry: {
        update: jest.fn().mockResolvedValue({
          id: 20,
          refundStatus: 'CONFIRMED',
        }),
      },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(
      async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
    );

    const updated = await refundService.confirmRefund(20, 'user-sub');

    expect(updated.refundStatus).toBe('CONFIRMED');
    // 7 days unused -> 100% of 12,000 (7,000 cash cancelled + 200 paid HON restored)
    expect(paymentService.cancelPayment).toHaveBeenCalledWith(
      'pay-sub-disc',
      expect.any(String),
      7000,
    );
    expect(tx.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'EXPIRED',
          creditBalance: 0,
          freeUntil: null,
        }),
      }),
    );
    expect(tx.hon.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { paidBalance: 200 },
      }),
    );
    expect(tx.honEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'SUBSCRIPTION_REFUND_HON_RESTORE',
          paidAmount: 200,
        }),
      }),
    );
  });

  it('marks 0-won discounted subscription as CANCELLED on refund so paid HON cannot be restored twice', async () => {
    const paymentDate = new Date('2026-12-15T00:00:00Z');
    const inquiryDate = new Date('2026-12-16T00:00:00Z');

    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue({
      id: 21,
      userId: 'user-zero',
      type: 'REFUND',
      refundStatus: 'PROPOSED',
      paymentId: 'pay-sub-zero',
      createdAt: inquiryDate,
      answer: 'proposed',
      user: { hon: { paidBalance: 0, freeBalance: 50 } },
    });
    (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
      {
        paymentId: 'pay-sub-zero',
        amount: 0,
        refundedAmount: 0,
        productType: 'SUB_MONTHLY',
        originalAmount: 12000,
        discountAmount: 15000,
        convertedPaidHon: 600,
        createdAt: paymentDate,
      },
    ]);
    (prisma.prediction.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalPrediction.findMany as jest.Mock).mockResolvedValue([]);

    const tx = {
      subscription: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      hon: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'user-zero',
          freeBalance: 50,
          paidBalance: 0,
        }),
        upsert: jest.fn().mockResolvedValue(undefined),
      },
      honEvent: {
        create: jest.fn().mockResolvedValue(undefined),
      },
      inquiry: {
        update: jest.fn().mockResolvedValue({
          id: 21,
          refundStatus: 'CONFIRMED',
        }),
      },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(
      async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
    );

    await refundService.confirmRefund(21, 'user-zero');

    expect(paymentService.cancelPayment).toHaveBeenCalledWith(
      'pay-sub-zero',
      expect.any(String),
      0,
    );
    expect(tx.hon.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { paidBalance: 600 },
      }),
    );
  });
});
