import { BadRequestException } from '@nestjs/common';
import {
  EVENT_PAYMENT_KEY_PREFIX,
  MAX_EVENT_FREE_HON_PER_USER,
  PaymentService,
} from './payment.service';
import { IPaymentRepository } from '../domain/ports/payment.port';
import { HonService } from './hon.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    adminSiteSetting: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue(undefined),
    },
    inquiry: {
      findFirst: jest.fn(),
    },
    subscription: {
      findFirst: jest.fn(),
    },
    paymentProjection: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('PaymentService (Event Mode & Auto Revocation)', () => {
  let paymentService: PaymentService;
  let paymentRepository: jest.Mocked<IPaymentRepository>;
  let honService: jest.Mocked<HonService>;
  const originalPaymentMode = process.env.PAYMENT_MODE;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PAYMENT_MODE = 'EVENT';

    paymentRepository = {
      saveEvent: jest.fn().mockResolvedValue(undefined),
      getEvents: jest.fn(),
      saveProjection: jest.fn().mockResolvedValue(undefined),
      getProjectionById: jest.fn(),
      getProjectionByOrderId: jest.fn(),
    } as unknown as jest.Mocked<IPaymentRepository>;

    honService = {
      chargeHon: jest.fn().mockResolvedValue(undefined),
      startSubscription: jest.fn().mockResolvedValue(undefined),
      getHon: jest.fn().mockResolvedValue({ freeBalance: 0, paidBalance: 0 }),
    } as unknown as jest.Mocked<HonService>;

    paymentService = new PaymentService(paymentRepository, honService);
  });

  afterAll(() => {
    process.env.PAYMENT_MODE = originalPaymentMode;
  });

  it('enforces per-user event HON cap in readyPayment', async () => {
    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.paymentProjection.findMany as jest.Mock).mockResolvedValue([
      { amount: 5000 }, // 200 HON
      { amount: 5000 }, // 200 HON
      { amount: 5000 }, // 200 HON -> total 600 HON
    ]);

    await expect(
      paymentService.readyPayment('user-1', 1000, 'order-cap', '30 HON'),
    ).rejects.toThrow(BadRequestException);
    expect(MAX_EVENT_FREE_HON_PER_USER).toBe(600);
  });

  it('approves event payment with event-free- prefix and credits HON identically to live mode', async () => {
    paymentRepository.getProjectionByOrderId.mockResolvedValue({
      paymentId: 'pay-1',
      userId: 'user-1',
      amount: 3000,
      orderId: 'order-1',
      orderName: '100 HON',
      status: 'READY',
    } as never);
    paymentRepository.getEvents.mockResolvedValue([
      {
        paymentId: 'pay-1',
        version: 1,
        eventType: 'PaymentRequested',
        payload: {
          userId: 'user-1',
          amount: 3000,
          orderId: 'order-1',
          orderName: '100 HON',
        },
        createdAt: new Date(),
      },
    ]);

    const aggregate = await paymentService.confirmPayment(
      'order-1',
      'custom-key',
      3000,
    );

    const projection = aggregate.toProjection();
    expect(projection.status).toBe('PAID');
    expect(projection.paymentKey?.startsWith(EVENT_PAYMENT_KEY_PREFIX)).toBe(
      true,
    );
    expect(honService.chargeHon).toHaveBeenCalledWith('pay-1', 'user-1', 100);
  });

  it('revokes event subscriptions and clamps paidBalance at 0 while preserving freeBalance', async () => {
    const tx = {
      subscription: {
        findMany: jest.fn().mockResolvedValue([
          {
            userId: 'user-sub',
            billingKey: 'event-free-sub-1',
            status: 'ACTIVE',
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      paymentProjection: {
        findMany: jest.fn().mockResolvedValue([
          {
            paymentId: 'pay-ev-1',
            userId: 'user-hon',
            amount: 5000, // 200 HON granted
            paymentKey: 'event-free-1',
            status: 'PAID',
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      hon: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'user-hon',
          freeBalance: 40,
          paidBalance: 120, // user already spent 80 of 200 HON -> clamp to 0
        }),
        update: jest.fn().mockResolvedValue(undefined),
      },
      honEvent: {
        create: jest.fn().mockResolvedValue(undefined),
      },
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };

    (prisma.$transaction as jest.Mock).mockImplementation(
      async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
    );

    const result = await paymentService.revokeEventPayments();

    expect(result).toEqual({
      revokedSubscriptions: 1,
      revokedUsers: 2,
      revokedHonTotal: 120,
      revokedPayments: 1,
    });

    expect(tx.hon.update).toHaveBeenCalledWith({
      where: { userId: 'user-hon' },
      data: { paidBalance: 0 },
    });
    expect(tx.honEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-hon',
          type: 'EVENT_GRANT_REVOKED',
          freeAmount: 0,
          paidAmount: -120,
          balance: 40, // freeBalance preserved!
        }),
      }),
    );
    expect(tx.paymentProjection.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CANCELLED',
          failReason: 'EVENT_GRANT_REVOKED',
        }),
      }),
    );
    expect(tx.notification.createMany).toHaveBeenCalledTimes(1);
  });

  it('persists LIVE mode and automatically triggers revokeEventPayments on toggle', async () => {
    const revokeSpy = jest
      .spyOn(paymentService, 'revokeEventPayments')
      .mockResolvedValue({
        revokedSubscriptions: 2,
        revokedUsers: 3,
        revokedHonTotal: 300,
        revokedPayments: 4,
      });

    const config = await paymentService.setPaymentMode('LIVE');

    expect(revokeSpy).toHaveBeenCalledTimes(1);
    expect(config.mode).toBe('LIVE');
    expect(config.lastRevokeResult).toEqual({
      revokedSubscriptions: 2,
      revokedUsers: 3,
      revokedHonTotal: 300,
      revokedPayments: 4,
    });
    expect(paymentService.isEventMode()).toBe(false);
    expect(prisma.adminSiteSetting.upsert).toHaveBeenCalledTimes(1);
  });

  it('blocks HON single purchase during CANCELLED subscription before endsAt (lower-model guard)', async () => {
    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({
      userId: 'user-1',
      plan: 'MONTHLY',
      status: 'CANCELLED',
      endsAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      paymentService.readyPayment(
        'user-1',
        1000,
        'order-hon-blocked',
        '30 HON',
        'HON_30',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks duplicate MONTHLY subscription while ACTIVE MONTHLY is active', async () => {
    (prisma.inquiry.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.subscription.findFirst as jest.Mock).mockResolvedValue({
      userId: 'user-1',
      plan: 'MONTHLY',
      status: 'ACTIVE',
      endsAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      paymentService.readyPayment(
        'user-1',
        12000,
        'order-dup-monthly',
        '월간 무제한 구독',
        'SUB_MONTHLY',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects confirmPayment if paidBalance dropped below convertedPaidHon after readyPayment', async () => {
    paymentRepository.getProjectionByOrderId.mockResolvedValue({
      paymentId: 'pay-race',
      userId: 'user-1',
      amount: 7000,
      productType: 'SUB_MONTHLY',
      originalAmount: 12000,
      discountAmount: 5000,
      convertedPaidHon: 200,
      orderId: 'order-race',
      orderName: '월간 무제한 구독',
      status: 'READY',
    } as never);
    honService.getHon.mockResolvedValue({
      userId: 'user-1',
      freeBalance: 50,
      paidBalance: 100, // User spent 100 HON in another tab before confirm
    });

    await expect(
      paymentService.confirmPayment('order-race', 'key-1', 7000),
    ).rejects.toThrow(BadRequestException);
    expect(honService.startSubscription).not.toHaveBeenCalled();
  });
});
