import { HonValuationService, addBillingCycles } from './hon-valuation.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    hon: {
      findUnique: jest.fn(),
    },
    paymentProjection: {
      findMany: jest.fn(),
    },
  },
}));

describe('HonValuationService', () => {
  let service: HonValuationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HonValuationService();
  });

  describe('calculatePaidHonValuation (FIFO consumption / newest-first matching)', () => {
    it('isolates exhausted past payments and values only the active remaining HON proportionally', async () => {
      // User bought 200 HON (5,000원) long ago, spent all 200, then bought 30 HON (1,000원) and spent 15 -> paidBalance = 15
      (prisma.hon.findUnique as jest.Mock).mockResolvedValue({
        userId: 'u1',
        paidBalance: 15,
        freeBalance: 50,
      });
      (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
        {
          paymentId: 'pay-new',
          amount: 1000,
          refundedAmount: 0,
          productType: 'HON_30',
          createdAt: new Date('2026-12-15T00:00:00Z'),
        },
        {
          paymentId: 'pay-old',
          amount: 5000,
          refundedAmount: 0,
          productType: 'HON_200',
          createdAt: new Date('2026-10-01T00:00:00Z'),
        },
      ]);

      const result = await service.calculatePaidHonValuation('u1', false);

      expect(result.paidBalance).toBe(15);
      expect(result.matchedHon).toBe(15);
      expect(result.valuationWon).toBe(500); // floor(1000 * 15 / 30)
      expect(result.activeLots).toHaveLength(1);
      expect(result.activeLots[0].paymentId).toBe('pay-new');
      expect(result.activeLots[0].usedHonInLot).toBe(15);
    });

    it('aggregates across multiple recent HON packs when paidBalance spans multiple purchases', async () => {
      (prisma.hon.findUnique as jest.Mock).mockResolvedValue({
        userId: 'u2',
        paidBalance: 250,
        freeBalance: 0,
      });
      (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
        {
          paymentId: 'pay-2',
          amount: 5000,
          refundedAmount: 0,
          productType: 'HON_200',
          createdAt: new Date('2026-12-10T00:00:00Z'),
        },
        {
          paymentId: 'pay-1',
          amount: 3000,
          refundedAmount: 0,
          productType: 'HON_100',
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
      ]);

      const result = await service.calculatePaidHonValuation('u2', false);

      // 200 HON -> 5,000원 + 50/100 HON -> 1,500원 = 6,500원
      expect(result.matchedHon).toBe(250);
      expect(result.valuationWon).toBe(6500);
      expect(result.activeLots).toHaveLength(2);
    });
  });

  describe('computeSubscriptionBillingSchedule', () => {
    const base = new Date('2026-12-16T00:00:00.000Z');

    it('computes partial discount when discountWon < 12,000 for MONTHLY', () => {
      const schedule = service.computeSubscriptionBillingSchedule(
        'MONTHLY',
        5000,
        base,
      );

      expect(schedule.originalAmount).toBe(12000);
      expect(schedule.discountApplied).toBe(5000);
      expect(schedule.immediatePayAmount).toBe(7000);
      expect(schedule.freeCycles).toBe(0);
      expect(schedule.freeUntil).toBeNull();
      expect(schedule.nextDiscountedPaymentAt).toBeNull();
      expect(schedule.remainingCreditWon).toBe(0);
      expect(schedule.regularBillingStartsAt).toEqual(
        addBillingCycles(base, 'MONTHLY', 1),
      );
    });

    it('computes multi-month free + discounted payment + regular billing when discountWon = 27,000 for MONTHLY', () => {
      const schedule = service.computeSubscriptionBillingSchedule(
        'MONTHLY',
        27000,
        base,
      );

      expect(schedule.immediatePayAmount).toBe(0);
      expect(schedule.freeCycles).toBe(2);
      expect(schedule.remainingCreditWon).toBe(3000);
      expect(schedule.freeUntil).toEqual(addBillingCycles(base, 'MONTHLY', 2));
      expect(schedule.nextDiscountedPaymentAt).toEqual(
        addBillingCycles(base, 'MONTHLY', 2),
      );
      expect(schedule.nextDiscountedAmount).toBe(9000);
      expect(schedule.regularBillingStartsAt).toEqual(
        addBillingCycles(base, 'MONTHLY', 3),
      );
    });

    it('computes exact multiple of monthly price (24,000원 -> 2 months free, no partial next bill)', () => {
      const schedule = service.computeSubscriptionBillingSchedule(
        'MONTHLY',
        24000,
        base,
      );

      expect(schedule.immediatePayAmount).toBe(0);
      expect(schedule.freeCycles).toBe(2);
      expect(schedule.remainingCreditWon).toBe(0);
      expect(schedule.nextDiscountedPaymentAt).toBeNull();
      expect(schedule.nextDiscountedAmount).toBeNull();
      expect(schedule.regularBillingStartsAt).toEqual(
        addBillingCycles(base, 'MONTHLY', 2),
      );
    });

    it('clamps end-of-month rollover cleanly (Jan 31 + 1 month -> Feb 28)', () => {
      const jan31 = new Date(2027, 0, 31, 0, 0, 0);
      const next = addBillingCycles(jan31, 'MONTHLY', 1);
      expect(next.getFullYear()).toBe(2027);
      expect(next.getMonth()).toBe(1);
      expect(next.getDate()).toBe(28);
    });
  });
});
