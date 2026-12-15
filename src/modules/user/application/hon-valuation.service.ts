import { Injectable } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';

export const EVENT_PAYMENT_KEY_PREFIX = 'event-free-';

export type PaymentProductType =
  'HON_30' | 'HON_100' | 'HON_200' | 'SUB_MONTHLY' | 'SUB_YEARLY';

export const HON_PACK_AMOUNTS: Record<number, number> = {
  1000: 30,
  3000: 100,
  5000: 200,
};

export const PRODUCT_CATALOG: Record<
  PaymentProductType,
  {
    amount: number;
    hon: number;
    isSubscription: boolean;
    plan?: 'MONTHLY' | 'YEARLY';
  }
> = {
  HON_30: { amount: 1000, hon: 30, isSubscription: false },
  HON_100: { amount: 3000, hon: 100, isSubscription: false },
  HON_200: { amount: 5000, hon: 200, isSubscription: false },
  SUB_MONTHLY: {
    amount: 12000,
    hon: 0,
    isSubscription: true,
    plan: 'MONTHLY',
  },
  SUB_YEARLY: {
    amount: 100000,
    hon: 0,
    isSubscription: true,
    plan: 'YEARLY',
  },
};

export function inferProductType(
  productType?: string | null,
  amount?: number,
): PaymentProductType | null {
  if (productType && productType in PRODUCT_CATALOG) {
    return productType as PaymentProductType;
  }
  if (amount === 1000) return 'HON_30';
  if (amount === 3000) return 'HON_100';
  if (amount === 5000) return 'HON_200';
  if (amount === 12000) return 'SUB_MONTHLY';
  if (amount === 100000) return 'SUB_YEARLY';
  return null;
}

export function isSubscriptionProduct(
  productType?: string | null,
  amount?: number,
): boolean {
  const inferred = inferProductType(productType, amount);
  return inferred ? PRODUCT_CATALOG[inferred].isSubscription : false;
}

export function getHonPackCount(
  productType?: string | null,
  amount?: number,
): number {
  const inferred = inferProductType(productType, amount);
  return inferred ? PRODUCT_CATALOG[inferred].hon : 0;
}

export function addBillingCycles(
  baseDate: Date,
  plan: 'MONTHLY' | 'YEARLY',
  cycles: number,
): Date {
  const result = new Date(baseDate.getTime());
  if (cycles <= 0) return result;

  if (plan === 'MONTHLY') {
    const targetMonthIndex = result.getMonth() + cycles;
    const targetYear = result.getFullYear() + Math.floor(targetMonthIndex / 12);
    const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
    const originalDay = result.getDate();
    const lastDayOfTargetMonth = new Date(
      targetYear,
      targetMonth + 1,
      0,
    ).getDate();
    result.setFullYear(
      targetYear,
      targetMonth,
      Math.min(originalDay, lastDayOfTargetMonth),
    );
  } else {
    const targetYear = result.getFullYear() + cycles;
    const originalMonth = result.getMonth();
    const originalDay = result.getDate();
    const lastDayOfTargetMonth = new Date(
      targetYear,
      originalMonth + 1,
      0,
    ).getDate();
    result.setFullYear(
      targetYear,
      originalMonth,
      Math.min(originalDay, lastDayOfTargetMonth),
    );
  }

  return result;
}

export interface ActiveHonLot {
  paymentId: string;
  amount: number;
  refundedAmount: number;
  refundableLimit: number;
  packHon: number;
  remainingHonInLot: number;
  usedHonInLot: number;
  proportionalWon: number;
  createdAt: Date;
}

export interface PaidHonValuation {
  paidBalance: number;
  matchedHon: number;
  valuationWon: number;
  activeLots: ActiveHonLot[];
}

export interface SubscriptionBillingSchedule {
  plan: 'MONTHLY' | 'YEARLY';
  originalAmount: number;
  discountApplied: number;
  immediatePayAmount: number;
  freeCycles: number;
  freeUntil: Date | null;
  nextDiscountedPaymentAt: Date | null;
  nextDiscountedAmount: number | null;
  regularBillingStartsAt: Date;
  remainingCreditWon: number;
  endsAt: Date;
  nextPaymentAt: Date;
}

@Injectable()
export class HonValuationService {
  /**
   * FIFO 소진 모델(= 최신 결제건부터 잔여 paidBalance 역매칭)로
   * 현재 보유 중인 유료 HON의 실제 결제 원가(원)와 활성 충전 로트를 계산합니다.
   */
  async calculatePaidHonValuation(
    userId: string,
    includeEventPayments: boolean,
  ): Promise<PaidHonValuation> {
    const hon = await prisma.hon.findUnique({ where: { userId } });
    const paidBalance = Math.max(0, hon?.paidBalance ?? 0);

    if (paidBalance === 0) {
      return {
        paidBalance: 0,
        matchedHon: 0,
        valuationWon: 0,
        activeLots: [],
      };
    }

    const payments = await prisma.paymentProjection.findMany({
      where: {
        userId,
        status: { in: ['PAID', 'PARTIAL_REFUNDED'] },
        ...(includeEventPayments
          ? {}
          : {
              NOT: {
                paymentKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
              },
            }),
      },
      orderBy: { createdAt: 'desc' },
    });

    let remainingToMatch = paidBalance;
    let matchedHon = 0;
    let valuationWon = 0;
    const activeLots: ActiveHonLot[] = [];

    for (const p of payments) {
      if (remainingToMatch <= 0) break;

      const packHon = getHonPackCount(p.productType, p.amount);
      if (packHon <= 0) continue;

      const refundedAmount = p.refundedAmount ?? 0;
      const refundableLimit = Math.max(0, p.amount - refundedAmount);
      if (refundableLimit <= 0) continue;

      const takeHon = Math.min(remainingToMatch, packHon);
      const proportionalWon = Math.floor((refundableLimit * takeHon) / packHon);

      activeLots.push({
        paymentId: p.paymentId,
        amount: p.amount,
        refundedAmount,
        refundableLimit,
        packHon,
        remainingHonInLot: takeHon,
        usedHonInLot: packHon - takeHon,
        proportionalWon,
        createdAt: p.createdAt,
      });

      remainingToMatch -= takeHon;
      matchedHon += takeHon;
      valuationWon += proportionalWon;
    }

    return {
      paidBalance,
      matchedHon,
      valuationWon,
      activeLots,
    };
  }

  /**
   * 유료 HON 환산 할인액(discountWon)에 따른 월간/연간 구독 과금 스케줄을 계산합니다.
   * - discountWon < originalAmount: 즉시 할인가 결제, 1주기 후부터 정상 과금
   * - discountWon >= originalAmount: N주기 무료(0원 결제) -> (잔여 크레딧 있으면) 할인가 결제 -> 이후 정상 과금
   */
  computeSubscriptionBillingSchedule(
    plan: 'MONTHLY' | 'YEARLY',
    discountWon: number,
    baseDate: Date = new Date(),
  ): SubscriptionBillingSchedule {
    const originalAmount = plan === 'MONTHLY' ? 12000 : 100000;
    const normalizedDiscount = Math.max(0, Math.floor(discountWon));

    if (normalizedDiscount === 0) {
      const firstRenewal = addBillingCycles(baseDate, plan, 1);
      return {
        plan,
        originalAmount,
        discountApplied: 0,
        immediatePayAmount: originalAmount,
        freeCycles: 0,
        freeUntil: null,
        nextDiscountedPaymentAt: null,
        nextDiscountedAmount: null,
        regularBillingStartsAt: firstRenewal,
        remainingCreditWon: 0,
        endsAt: firstRenewal,
        nextPaymentAt: firstRenewal,
      };
    }

    if (normalizedDiscount < originalAmount) {
      const firstRenewal = addBillingCycles(baseDate, plan, 1);
      return {
        plan,
        originalAmount,
        discountApplied: normalizedDiscount,
        immediatePayAmount: originalAmount - normalizedDiscount,
        freeCycles: 0,
        freeUntil: null,
        nextDiscountedPaymentAt: null,
        nextDiscountedAmount: null,
        regularBillingStartsAt: firstRenewal,
        remainingCreditWon: 0,
        endsAt: firstRenewal,
        nextPaymentAt: firstRenewal,
      };
    }

    const freeCycles = Math.floor(normalizedDiscount / originalAmount);
    const remainingCreditWon = normalizedDiscount % originalAmount;
    const freeUntil = addBillingCycles(baseDate, plan, freeCycles);

    if (remainingCreditWon > 0) {
      const regularBillingStartsAt = addBillingCycles(
        baseDate,
        plan,
        freeCycles + 1,
      );
      return {
        plan,
        originalAmount,
        discountApplied: normalizedDiscount,
        immediatePayAmount: 0,
        freeCycles,
        freeUntil,
        nextDiscountedPaymentAt: freeUntil,
        nextDiscountedAmount: originalAmount - remainingCreditWon,
        regularBillingStartsAt,
        remainingCreditWon,
        endsAt: freeUntil,
        nextPaymentAt: freeUntil,
      };
    }

    return {
      plan,
      originalAmount,
      discountApplied: normalizedDiscount,
      immediatePayAmount: 0,
      freeCycles,
      freeUntil,
      nextDiscountedPaymentAt: null,
      nextDiscountedAmount: null,
      regularBillingStartsAt: freeUntil,
      remainingCreditWon: 0,
      endsAt: freeUntil,
      nextPaymentAt: freeUntil,
    };
  }
}
