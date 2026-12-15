import {
  Inject,
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  IPaymentRepository,
  PAYMENT_REPOSITORY_TOKEN,
} from '../domain/ports/payment.port';
import { PaymentAggregate } from '../domain/aggregates/payment.aggregate';
import { HonService } from './hon.service';
import {
  EVENT_PAYMENT_KEY_PREFIX,
  HON_PACK_AMOUNTS,
  HonValuationService,
  PRODUCT_CATALOG,
  PaymentProductType,
  SubscriptionBillingSchedule,
  getHonPackCount,
  inferProductType,
} from './hon-valuation.service';
import { randomUUID } from 'crypto';
import { prisma } from '../../../libs/prisma';

export { EVENT_PAYMENT_KEY_PREFIX, HON_PACK_AMOUNTS };
export const MAX_EVENT_FREE_HON_PER_USER = 600;
export const SETTING_PAYMENT_MODE = 'payment_mode';

export type PaymentMode = 'EVENT' | 'LIVE';

export interface RevokeEventPaymentsResult {
  revokedSubscriptions: number;
  revokedUsers: number;
  revokedHonTotal: number;
  revokedPayments: number;
}

export interface PaymentModeConfig {
  mode: PaymentMode;
  updatedAt: string | null;
  lastRevokeResult: RevokeEventPaymentsResult | null;
}

export interface SubscriptionPurchaseGuards {
  hasActiveRefund: boolean;
  canBuyHon: boolean;
  canBuyMonthly: boolean;
  canBuyYearly: boolean;
  blockedReasons: {
    hon?: string;
    monthly?: string;
    yearly?: string;
  };
}

export interface SubscriptionPreviewResponse {
  paymentMode: PaymentMode;
  paidHon: number;
  matchedHon: number;
  honDiscountWon: number;
  guards: SubscriptionPurchaseGuards;
  monthly: SubscriptionBillingSchedule;
  yearly: SubscriptionBillingSchedule;
}

@Injectable()
export class PaymentService implements OnModuleInit {
  private readonly logger = new Logger(PaymentService.name);
  private readonly honValuationService: HonValuationService;
  private static readonly MODE_CACHE_TTL_MS = 5_000;
  private cachedMode: PaymentMode =
    (process.env.PAYMENT_MODE || 'EVENT').toUpperCase() === 'LIVE'
      ? 'LIVE'
      : 'EVENT';
  private cachedModeAt = 0;

  constructor(
    @Inject(PAYMENT_REPOSITORY_TOKEN)
    private readonly paymentRepository: IPaymentRepository,
    private readonly honService: HonService,
    @Optional() honValuationService?: HonValuationService,
  ) {
    this.honValuationService = honValuationService ?? new HonValuationService();
  }

  async onModuleInit(): Promise<void> {
    const config = await this.getPaymentModeConfig();
    if (config.mode === 'LIVE') {
      try {
        const result = await this.revokeEventPayments();
        if (result.revokedPayments > 0 || result.revokedSubscriptions > 0) {
          this.logger.log(
            `[PG Live Transition] Auto-revoked event grants: ${JSON.stringify(result)}`,
          );
        }
      } catch (err) {
        this.logger.error(
          '[PG Live Transition] Failed to auto-revoke event grants on startup',
          err,
        );
      }
    }
  }

  private getEnvDefaultMode(): PaymentMode {
    return (process.env.PAYMENT_MODE || 'EVENT').toUpperCase() === 'LIVE'
      ? 'LIVE'
      : 'EVENT';
  }

  async getPaymentModeConfig(): Promise<PaymentModeConfig> {
    try {
      const row = await prisma.adminSiteSetting.findUnique({
        where: { key: SETTING_PAYMENT_MODE },
      });
      if (row && row.value && typeof row.value === 'object') {
        const val = row.value as Partial<PaymentModeConfig>;
        const mode: PaymentMode = val.mode === 'LIVE' ? 'LIVE' : 'EVENT';
        this.cachedMode = mode;
        this.cachedModeAt = Date.now();
        return {
          mode,
          updatedAt: val.updatedAt ?? row.updatedAt.toISOString(),
          lastRevokeResult: val.lastRevokeResult ?? null,
        };
      }
    } catch {
      // Fallback to env default if table/DB unavailable
    }

    const fallback = this.getEnvDefaultMode();
    this.cachedMode = fallback;
    this.cachedModeAt = Date.now();
    return {
      mode: fallback,
      updatedAt: null,
      lastRevokeResult: null,
    };
  }

  async setPaymentMode(mode: PaymentMode): Promise<PaymentModeConfig> {
    const normalized: PaymentMode = mode === 'LIVE' ? 'LIVE' : 'EVENT';
    let lastRevokeResult: RevokeEventPaymentsResult | null = null;

    if (normalized === 'LIVE') {
      lastRevokeResult = await this.revokeEventPayments();
      this.logger.log(
        `[Admin Toggle] Switched PAYMENT_MODE -> LIVE. Auto-revoked: ${JSON.stringify(lastRevokeResult)}`,
      );
    } else {
      const existing = await this.getPaymentModeConfig();
      lastRevokeResult = existing.lastRevokeResult;
      this.logger.log('[Admin Toggle] Switched PAYMENT_MODE -> EVENT.');
    }

    const updatedAt = new Date().toISOString();
    const payload: PaymentModeConfig = {
      mode: normalized,
      updatedAt,
      lastRevokeResult,
    };

    await prisma.adminSiteSetting.upsert({
      where: { key: SETTING_PAYMENT_MODE },
      create: {
        key: SETTING_PAYMENT_MODE,
        value: payload as unknown as object,
      },
      update: {
        value: payload as unknown as object,
      },
    });

    this.cachedMode = normalized;
    this.cachedModeAt = Date.now();

    return payload;
  }

  /**
   * 현재 결제 모드: DB(AdminSiteSetting) 우선, 미설정 시 환경변수(PAYMENT_MODE) 폴백
   */
  isEventMode(): boolean {
    return this.cachedMode !== 'LIVE';
  }

  async isEventModeAsync(): Promise<boolean> {
    if (
      this.cachedModeAt > 0 &&
      Date.now() - this.cachedModeAt < PaymentService.MODE_CACHE_TTL_MS
    ) {
      return this.cachedMode !== 'LIVE';
    }
    const config = await this.getPaymentModeConfig();
    return config.mode !== 'LIVE';
  }

  isTestMode(): boolean {
    return false;
  }

  /**
   * 구매 가능 여부 및 하위 모델/중복 플랜 차단 사유 계산 (API & UI 단일 진실 원천)
   */
  async evaluatePurchaseGuards(
    userId: string,
  ): Promise<SubscriptionPurchaseGuards> {
    const activeRefundInquiry = await prisma.inquiry.findFirst({
      where: {
        userId,
        type: 'REFUND',
        OR: [{ status: 'PENDING' }, { refundStatus: 'PROPOSED' }],
      },
    });

    if (activeRefundInquiry) {
      const reason =
        '진행 중인 환불 문의 또는 승인 대기 중인 환불 건이 있어 추가 결제가 불가능합니다.';
      return {
        hasActiveRefund: true,
        canBuyHon: false,
        canBuyMonthly: false,
        canBuyYearly: false,
        blockedReasons: {
          hon: reason,
          monthly: reason,
          yearly: reason,
        },
      };
    }

    const subscription = await prisma.subscription.findFirst({
      where: {
        userId,
        OR: [
          { status: 'ACTIVE' },
          { status: 'CANCELLED', endsAt: { gt: new Date() } },
        ],
      },
      orderBy: { endsAt: 'desc' },
    });

    if (!subscription) {
      return {
        hasActiveRefund: false,
        canBuyHon: true,
        canBuyMonthly: true,
        canBuyYearly: true,
        blockedReasons: {},
      };
    }

    if (subscription.status === 'CANCELLED') {
      const subReason =
        '해지 예약된 구독권의 유효기간 만료 후 새 구독권을 구매할 수 있습니다.';
      const honReason =
        '구독권 유효기간 만료 전에는 하위 모델(HON 단건 충전) 결제가 불가능합니다.';
      return {
        hasActiveRefund: false,
        canBuyHon: false,
        canBuyMonthly: false,
        canBuyYearly: false,
        blockedReasons: {
          hon: honReason,
          monthly: subReason,
          yearly: subReason,
        },
      };
    }

    // ACTIVE subscription hierarchy: UNLIMITED > YEARLY > MONTHLY > HON
    if (subscription.plan === 'UNLIMITED') {
      const reason = '무제한 구독 중에는 추가 결제가 불가능합니다.';
      return {
        hasActiveRefund: false,
        canBuyHon: false,
        canBuyMonthly: false,
        canBuyYearly: false,
        blockedReasons: {
          hon: '구독 중에는 HON 추가 결제가 불가능합니다.',
          monthly: reason,
          yearly: reason,
        },
      };
    }

    if (subscription.plan === 'YEARLY') {
      return {
        hasActiveRefund: false,
        canBuyHon: false,
        canBuyMonthly: false,
        canBuyYearly: false,
        blockedReasons: {
          hon: '구독 중에는 HON 추가 결제가 불가능합니다.',
          monthly: '연간 구독 중에는 월간 구독 결제가 불가능합니다.',
          yearly: '이미 연간 구독을 이용 중입니다.',
        },
      };
    }

    // ACTIVE MONTHLY: block HON (lower) and MONTHLY (duplicate); allow YEARLY upgrade
    return {
      hasActiveRefund: false,
      canBuyHon: false,
      canBuyMonthly: false,
      canBuyYearly: true,
      blockedReasons: {
        hon: '구독 중에는 HON 추가 결제가 불가능합니다.',
        monthly: '이미 월간 구독을 이용 중입니다.',
      },
    };
  }

  /**
   * 구독 할인 견적 및 3단계 과금 스케줄 미리보기 (GET /payments/subscription-preview)
   */
  async getSubscriptionPreview(
    userId: string,
  ): Promise<SubscriptionPreviewResponse> {
    const isEvent = await this.isEventModeAsync();
    const [guards, valuation] = await Promise.all([
      this.evaluatePurchaseGuards(userId),
      this.honValuationService.calculatePaidHonValuation(userId, isEvent),
    ]);

    const now = new Date();
    const monthly = this.honValuationService.computeSubscriptionBillingSchedule(
      'MONTHLY',
      valuation.valuationWon,
      now,
    );
    const yearly = this.honValuationService.computeSubscriptionBillingSchedule(
      'YEARLY',
      valuation.valuationWon,
      now,
    );

    return {
      paymentMode: isEvent ? 'EVENT' : 'LIVE',
      paidHon: valuation.paidBalance,
      matchedHon: valuation.matchedHon,
      honDiscountWon: valuation.valuationWon,
      guards,
      monthly,
      yearly,
    };
  }

  /**
   * 1. 결제 준비 단계 (Command: Request Payment)
   */
  async readyPayment(
    userId: string,
    amount: number,
    orderId: string,
    orderName: string,
    productType?: string,
  ): Promise<PaymentAggregate> {
    const resolvedProductType: PaymentProductType | null = inferProductType(
      productType,
      amount,
    );
    if (!resolvedProductType) {
      throw new BadRequestException('유효하지 않은 결제 상품입니다.');
    }

    const catalogItem = PRODUCT_CATALOG[resolvedProductType];
    const isHonPurchase = !catalogItem.isSubscription;

    const guards = await this.evaluatePurchaseGuards(userId);
    if (isHonPurchase && !guards.canBuyHon) {
      throw new BadRequestException(
        guards.blockedReasons.hon || 'HON 추가 결제가 불가능합니다.',
      );
    }
    if (resolvedProductType === 'SUB_MONTHLY' && !guards.canBuyMonthly) {
      throw new BadRequestException(
        guards.blockedReasons.monthly || '월간 구독 결제가 불가능합니다.',
      );
    }
    if (resolvedProductType === 'SUB_YEARLY' && !guards.canBuyYearly) {
      throw new BadRequestException(
        guards.blockedReasons.yearly || '연간 구독 결제가 불가능합니다.',
      );
    }

    const isEvent = await this.isEventModeAsync();

    // 이벤트 체험 모드에서는 계정당 무료 HON 충전 상한 적용 (어뷰징 방지)
    if (isEvent && isHonPurchase) {
      const priorEventPayments = await prisma.paymentProjection.findMany({
        where: {
          userId,
          status: 'PAID',
          paymentKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
        },
        select: { amount: true, productType: true },
      });

      const grantedSoFar = priorEventPayments.reduce(
        (sum, p) => sum + getHonPackCount(p.productType, p.amount),
        0,
      );
      const requestedHon = catalogItem.hon;

      if (grantedSoFar + requestedHon > MAX_EVENT_FREE_HON_PER_USER) {
        throw new BadRequestException(
          `이벤트 기간 무료 체험 HON은 계정당 최대 ${MAX_EVENT_FREE_HON_PER_USER} HON까지 충전할 수 있습니다. (현재 이벤트 충전 누적: ${grantedSoFar} HON)`,
        );
      }
    }

    let originalAmount = catalogItem.amount;
    let discountAmount = 0;
    let convertedPaidHon = 0;

    if (isHonPurchase) {
      if (amount !== catalogItem.amount) {
        throw new BadRequestException(
          '결제 금액이 상품 정가와 일치하지 않습니다.',
        );
      }
    } else {
      const plan = catalogItem.plan!;
      const valuation =
        await this.honValuationService.calculatePaidHonValuation(
          userId,
          isEvent,
        );
      const schedule =
        this.honValuationService.computeSubscriptionBillingSchedule(
          plan,
          valuation.valuationWon,
        );

      if (amount !== schedule.immediatePayAmount) {
        throw new BadRequestException(
          `유료 HON 할인이 반영된 결제 금액(${schedule.immediatePayAmount.toLocaleString()}원)과 요청 금액(${amount.toLocaleString()}원)이 일치하지 않습니다. 화면을 새로고침 후 다시 시도해 주세요.`,
        );
      }

      originalAmount = schedule.originalAmount;
      discountAmount = schedule.discountApplied;
      convertedPaidHon = valuation.matchedHon;
    }

    const paymentId = randomUUID();

    // Aggregate 생성 (내부적으로 version 1의 PaymentRequested 이벤트 발행)
    const aggregate = PaymentAggregate.create(
      paymentId,
      userId,
      amount,
      orderId,
      orderName,
      {
        productType: resolvedProductType,
        originalAmount,
        discountAmount,
        convertedPaidHon,
      },
    );

    // 이벤트 저장 및 프로젝션 캐싱
    await this.save(aggregate);

    return aggregate;
  }

  /**
   * 2. 결제 승인 확인 단계 (Command: Confirm Payment)
   * - 이벤트 모드: 외부 PG 호출 없이 실제 결제와 동일한 PREMIUM 권한/HON 지급 흐름 실행
   * - 모든 이벤트 결제 키는 `event-free-` 접두사로 격리되어 정식 PG 전환 시 자동 회수 가능
   */
  async confirmPayment(
    orderId: string,
    paymentKey: string,
    amount: number,
  ): Promise<PaymentAggregate> {
    const projection =
      await this.paymentRepository.getProjectionByOrderId(orderId);
    if (!projection) {
      throw new NotFoundException(
        `Payment projection not found for orderId: ${orderId}`,
      );
    }

    if (projection.amount !== amount) {
      throw new BadRequestException('결제 금액이 일치하지 않습니다.');
    }

    // 유료 HON 할인 전환 결제인 경우, ready~confirm 사이 다른 탭에서 HON을 소진하지 않았는지 재검증
    const requiredConvertedHon = Math.max(0, projection.convertedPaidHon ?? 0);
    if (requiredConvertedHon > 0) {
      const currentHon = await this.honService.getHon(projection.userId);
      const currentPaid = currentHon?.paidBalance ?? 0;
      if (currentPaid < requiredConvertedHon) {
        throw new BadRequestException(
          `결제 진행 중 보유 유료 HON이 변동되어 결제를 완료할 수 없습니다. (필요: ${requiredConvertedHon} HON, 현재: ${currentPaid} HON) 다시 시도해 주세요.`,
        );
      }
    }

    const events = await this.paymentRepository.getEvents(projection.paymentId);
    const aggregate = PaymentAggregate.rebuild(events);

    const isEvent = await this.isEventModeAsync();
    const normalizedKey = isEvent
      ? paymentKey && paymentKey.startsWith(EVENT_PAYMENT_KEY_PREFIX)
        ? paymentKey
        : `${EVENT_PAYMENT_KEY_PREFIX}${randomUUID()}`
      : paymentKey;

    aggregate.approve(normalizedKey, new Date());
    await this.save(aggregate);

    // 실제 결제 활성화 시와 완전히 동일한 HON 충전 및 구독 권한 지급
    const userId = projection.userId;
    const paymentId = projection.paymentId;
    const resolvedProductType = inferProductType(
      projection.productType,
      projection.amount,
    );

    if (
      resolvedProductType &&
      !PRODUCT_CATALOG[resolvedProductType].isSubscription
    ) {
      await this.honService.chargeHon(
        paymentId,
        userId,
        PRODUCT_CATALOG[resolvedProductType].hon,
      );
    } else if (
      resolvedProductType === 'SUB_MONTHLY' ||
      resolvedProductType === 'SUB_YEARLY'
    ) {
      const plan = resolvedProductType === 'SUB_MONTHLY' ? 'MONTHLY' : 'YEARLY';
      const discountAmount = Math.max(0, projection.discountAmount ?? 0);
      const convertedPaidHon = Math.max(0, projection.convertedPaidHon ?? 0);
      const schedule =
        this.honValuationService.computeSubscriptionBillingSchedule(
          plan,
          discountAmount,
        );

      await this.honService.startSubscription(
        paymentId,
        userId,
        plan,
        normalizedKey,
        {
          endsAt: schedule.endsAt,
          nextPaymentAt: schedule.nextPaymentAt,
          creditBalance: schedule.remainingCreditWon,
          freeUntil: schedule.freeUntil,
          convertedPaidHon,
        },
      );
    }

    return aggregate;
  }

  /**
   * 3. 결제 취소 / 부분 환불 (Command: Cancel Payment)
   */
  async cancelPayment(
    paymentId: string,
    reason: string,
    amount?: number,
  ): Promise<PaymentAggregate> {
    const events = await this.paymentRepository.getEvents(paymentId);
    if (events.length === 0) {
      throw new NotFoundException(
        `Payment events not found for ID: ${paymentId}`,
      );
    }

    const aggregate = PaymentAggregate.rebuild(events);
    this.logger.log(
      `Cancelling payment ${paymentId} (reason: ${reason || 'N/A'}, amount: ${amount ?? 'full'})`,
    );

    aggregate.cancel(new Date(), amount, reason);
    await this.save(aggregate);

    return aggregate;
  }

  /**
   * 결제 실패 처리 (Command: Fail Payment)
   */
  async failPayment(
    orderId: string,
    failReason: string,
  ): Promise<PaymentAggregate> {
    const projection =
      await this.paymentRepository.getProjectionByOrderId(orderId);
    if (!projection) {
      throw new NotFoundException(
        `Payment projection not found for orderId: ${orderId}`,
      );
    }

    const events = await this.paymentRepository.getEvents(projection.paymentId);
    const aggregate = PaymentAggregate.rebuild(events);

    aggregate.fail(failReason);
    await this.save(aggregate);

    return aggregate;
  }

  /**
   * 4. 결제 프로젝션 단건 조회
   */
  async getPayment(paymentId: string): Promise<PaymentAggregate> {
    const events = await this.paymentRepository.getEvents(paymentId);
    if (events.length === 0) {
      throw new NotFoundException(`Payment not found with ID: ${paymentId}`);
    }
    return PaymentAggregate.rebuild(events);
  }

  /**
   * 5. 정식 PG 전환 / 이벤트 종료 시 이벤트 체험 지급분 멱등 일괄 회수
   * - `billingKey`가 `event-free-`인 구독을 즉시 EXPIRED 처리
   * - `paymentKey`가 `event-free-`인 PAID HON 결제를 집계해 `paidBalance`에서 0 하한 클램핑 차감 (`freeBalance` 보존)
   * - 회수 완료된 PaymentProjection은 `CANCELLED` + `EVENT_GRANT_REVOKED`로 마킹해 중복 실행 방지
   * - 영향받은 사용자에게 인앱 알림 자동 발송
   */
  async revokeEventPayments(): Promise<RevokeEventPaymentsResult> {
    const now = new Date();

    return prisma.$transaction(async (tx) => {
      const eventSubscriptions = await tx.subscription.findMany({
        where: {
          billingKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
          status: { in: ['ACTIVE', 'CANCELLED'] },
        },
      });

      const eventPayments = await tx.paymentProjection.findMany({
        where: {
          paymentKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
          status: 'PAID',
        },
      });

      if (eventSubscriptions.length === 0 && eventPayments.length === 0) {
        return {
          revokedSubscriptions: 0,
          revokedUsers: 0,
          revokedHonTotal: 0,
          revokedPayments: 0,
        };
      }

      if (eventSubscriptions.length > 0) {
        await tx.subscription.updateMany({
          where: {
            userId: { in: eventSubscriptions.map((s) => s.userId) },
            billingKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
          },
          data: {
            status: 'EXPIRED',
            endsAt: now,
            creditBalance: 0,
            freeUntil: null,
          },
        });
      }

      const honGrantByUser = new Map<string, number>();
      for (const payment of eventPayments) {
        const granted = HON_PACK_AMOUNTS[payment.amount] ?? 0;
        if (granted > 0) {
          honGrantByUser.set(
            payment.userId,
            (honGrantByUser.get(payment.userId) ?? 0) + granted,
          );
        }
      }

      let revokedHonTotal = 0;
      const affectedUserIds = new Set<string>(
        eventSubscriptions.map((s) => s.userId),
      );

      for (const [userId, grantedHon] of honGrantByUser.entries()) {
        affectedUserIds.add(userId);
        const hon = await tx.hon.findUnique({ where: { userId } });
        if (!hon) continue;

        const nextPaidBalance = Math.max(0, hon.paidBalance - grantedHon);
        const actualDeducted = hon.paidBalance - nextPaidBalance;

        if (actualDeducted > 0) {
          revokedHonTotal += actualDeducted;
          await tx.hon.update({
            where: { userId },
            data: { paidBalance: nextPaidBalance },
          });

          await tx.honEvent.create({
            data: {
              userId,
              type: 'EVENT_GRANT_REVOKED',
              amount: -actualDeducted,
              freeAmount: 0,
              paidAmount: -actualDeducted,
              balance: hon.freeBalance + nextPaidBalance,
              description: '이벤트 종료에 따른 무료 체험 HON 회수',
            },
          });
        }
      }

      if (eventPayments.length > 0) {
        await tx.paymentProjection.updateMany({
          where: {
            paymentId: { in: eventPayments.map((p) => p.paymentId) },
          },
          data: {
            status: 'CANCELLED',
            cancelledAt: now,
            failReason: 'EVENT_GRANT_REVOKED',
          },
        });
      }

      if (affectedUserIds.size > 0) {
        await tx.notification.createMany({
          data: Array.from(affectedUserIds).map((userId) => ({
            userId,
            title: '무료 체험 이벤트 종료 안내',
            content:
              '정식 결제 서비스 전환 및 이벤트 종료에 따라, 이벤트 기간 중 지급된 체험 HON과 구독권이 회수되었습니다.',
          })),
        });
      }

      return {
        revokedSubscriptions: eventSubscriptions.length,
        revokedUsers: affectedUserIds.size,
        revokedHonTotal,
        revokedPayments: eventPayments.length,
      };
    });
  }

  /**
   * Aggregate 도메인 객체의 이벤트를 데이터베이스에 반영
   */
  private async save(aggregate: PaymentAggregate): Promise<void> {
    const events = aggregate.getUncommittedEvents();

    for (const event of events) {
      await this.paymentRepository.saveEvent(event);
    }

    const projection = aggregate.toProjection();
    await this.paymentRepository.saveProjection(projection);

    aggregate.clearUncommittedEvents();
  }
}
