import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InquiryType } from '../../../generated/prisma/client';
import { prisma } from '../../../libs/prisma';
import {
  EVENT_PAYMENT_KEY_PREFIX,
  HonValuationService,
  isSubscriptionProduct,
} from './hon-valuation.service';
import { PaymentService } from './payment.service';
import { HonService } from './hon.service';

export interface RefundQuote {
  isSubscription: boolean;
  latestPaymentId: string;
  productType: string | null;
  orderName: string;
  paymentCreatedAt: Date;
  cashPaid: number;
  originalAmount: number | null;
  convertedDiscountWon: number;
  convertedPaidHon: number;
  baseAmount: number;
  daysSincePayment: number | null;
  isWithin7Days: boolean;
  penaltyAmount: number;
  predictionCount: number;
  predictionUsedWon: number;
  personalAnalysisCount: number;
  personalAnalysisUsedWon: number;
  chargedHon: number;
  usedHon: number;
  cashRefundAmount: number;
  restoredPaidHon: number;
  usedValue: number;
  remainingHonToDeduct: number;
  formulaSummary: string;
  activeLots: Array<{
    paymentId: string;
    amount: number;
    refundedAmount: number;
    refundableLimit: number;
    createdAt: Date;
  }>;
}

export interface AdminRefundPreview {
  refundable: boolean;
  noRefundReason?: string;
  eventPaymentCount?: number;
  refundType?: 'SUBSCRIPTION' | 'HON';
  paymentId?: string;
  productType?: string | null;
  orderName?: string;
  createdAt?: Date;
  amount?: number;
  originalAmount?: number | null;
  discountAmount?: number;
  convertedPaidHon?: number;
  baseAmount?: number;
  daysSincePayment?: number | null;
  isWithin7Days?: boolean;
  penaltyAmount?: number;
  usedValue?: number;
  predictionCount?: number;
  predictionUsedWon?: number;
  personalAnalysisCount?: number;
  personalAnalysisUsedWon?: number;
  chargedHon?: number;
  usedHon?: number;
  currentFreeHon: number;
  currentPaidHon: number;
  currentBalance: number;
  calculatedRefundAmount: number;
  restoredPaidHon: number;
  formulaSummary?: string;
  activeLots?: Array<{
    paymentId: string;
    amount: number;
    refundedAmount: number;
    refundableLimit: number;
    createdAt: Date;
  }>;
}

@Injectable()
export class RefundService {
  constructor(
    private readonly honValuationService: HonValuationService,
    private readonly paymentService: PaymentService,
    private readonly honService: HonService,
  ) {}

  /**
   * 제안(proposeRefund)과 실행(confirmRefund) 양쪽에서 공유하는 단일 환불 견적 계산기.
   * - 항상 EVENT_PAYMENT_KEY_PREFIX(event-free-) 결제를 제외합니다.
   * - productType 기반으로 구독 여부를 판별합니다(레거시 금액 폴백 포함).
   * - HON 환불 시 과거 전액 소진 결제가 아닌 현재 paidBalance 활성 로트만 산정합니다.
   * - 할인 적용 구독 환불 시: 추가 결제 현금(C)은 PG 취소, 미사용 전환 크레딧 잔여분은 유료 HON 복구로 분배합니다.
   */
  async calculateRefundQuote(
    userId: string,
    inquiryCreatedAt: Date,
  ): Promise<RefundQuote> {
    const payments = await prisma.paymentProjection.findMany({
      where: {
        userId,
        status: { in: ['PAID', 'PARTIAL_REFUNDED'] },
        NOT: { paymentKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (payments.length === 0) {
      throw new BadRequestException(
        '환불 가능한 결제 내역이 존재하지 않습니다.',
      );
    }

    const latestPayment = payments[0];
    const isSubscription = isSubscriptionProduct(
      latestPayment.productType,
      latestPayment.amount,
    );

    if (isSubscription) {
      const paymentDate = latestPayment.createdAt;
      const daysSincePayment = Math.floor(
        (inquiryCreatedAt.getTime() - paymentDate.getTime()) /
          (1000 * 60 * 60 * 24),
      );
      const isWithin7Days = daysSincePayment <= 7;

      const predictions = await prisma.prediction.findMany({
        where: {
          userId,
          createdAt: { gte: paymentDate },
        },
        include: { algorithm: true },
      });
      const personalPredictions = await prisma.personalPrediction.findMany({
        where: {
          userId,
          createdAt: { gte: paymentDate },
        },
      });

      let predictionUsedWon = 0;
      for (const pred of predictions) {
        const listPriceHon = (pred as { listPriceHon?: number | null })
          .listPriceHon;
        const unitHon =
          listPriceHon && listPriceHon > 0
            ? listPriceHon
            : pred.algorithm?.complexity || 0;
        predictionUsedWon += unitHon * 50;
      }
      const personalAnalysisUsedWon = personalPredictions.length * 250;
      const usedValue = predictionUsedWon + personalAnalysisUsedWon;

      const cashPaid = Math.max(
        0,
        latestPayment.amount - (latestPayment.refundedAmount ?? 0),
      );
      const convertedDiscountWon = Math.max(
        0,
        latestPayment.discountAmount ?? 0,
      );
      const convertedPaidHon = Math.max(0, latestPayment.convertedPaidHon ?? 0);
      const baseAmount = cashPaid + convertedDiscountWon;
      const isFullRefund = isWithin7Days && usedValue === 0;
      const penaltyAmount = isFullRefund ? 0 : Math.floor(baseAmount * 0.1);

      const totalEntitlement = isFullRefund
        ? baseAmount
        : Math.max(0, baseAmount - penaltyAmount - usedValue);

      // 현금 결제분(C) 우선 PG 환불, 초과분(전환된 유료 HON 크레딧분)은 유료 HON 복구로 처리
      const cashRefundAmount = Math.min(totalEntitlement, cashPaid);
      const remainingCreditEntitlement = Math.max(
        0,
        totalEntitlement - cashRefundAmount,
      );

      let restoredPaidHon = 0;
      if (
        remainingCreditEntitlement > 0 &&
        convertedPaidHon > 0 &&
        convertedDiscountWon > 0
      ) {
        restoredPaidHon = Math.min(
          convertedPaidHon,
          Math.floor(
            (convertedPaidHon * remainingCreditEntitlement) /
              convertedDiscountWon,
          ),
        );
      }

      const formulaSummary = isFullRefund
        ? `기준 ${baseAmount.toLocaleString()}원 × 100% (7일 이내 미사용 전액 환불) = ${totalEntitlement.toLocaleString()}원`
        : `기준 ${baseAmount.toLocaleString()}원 - 위약금 ${penaltyAmount.toLocaleString()}원(10%) - 사용분 ${usedValue.toLocaleString()}원 = ${totalEntitlement.toLocaleString()}원`;

      return {
        isSubscription: true,
        latestPaymentId: latestPayment.paymentId,
        productType: latestPayment.productType ?? null,
        orderName: latestPayment.orderName,
        paymentCreatedAt: latestPayment.createdAt,
        cashPaid,
        originalAmount: latestPayment.originalAmount ?? null,
        convertedDiscountWon,
        convertedPaidHon,
        baseAmount,
        daysSincePayment,
        isWithin7Days,
        penaltyAmount,
        predictionCount: predictions.length,
        predictionUsedWon,
        personalAnalysisCount: personalPredictions.length,
        personalAnalysisUsedWon,
        chargedHon: 0,
        usedHon: 0,
        cashRefundAmount,
        restoredPaidHon,
        usedValue,
        remainingHonToDeduct: 0,
        formulaSummary,
        activeLots: [
          {
            paymentId: latestPayment.paymentId,
            amount: latestPayment.amount,
            refundedAmount: latestPayment.refundedAmount ?? 0,
            refundableLimit: cashPaid,
            createdAt: latestPayment.createdAt,
          },
        ],
      };
    }

    // HON 단건 충전 환불: 현재 paidBalance에 대응하는 활성 로트(FIFO)만 대상으로 산정
    const valuation = await this.honValuationService.calculatePaidHonValuation(
      userId,
      false,
    );

    if (valuation.matchedHon <= 0 || valuation.activeLots.length === 0) {
      return {
        isSubscription: false,
        latestPaymentId: latestPayment.paymentId,
        productType: latestPayment.productType ?? null,
        orderName: latestPayment.orderName,
        paymentCreatedAt: latestPayment.createdAt,
        cashPaid: 0,
        originalAmount: latestPayment.originalAmount ?? null,
        convertedDiscountWon: 0,
        convertedPaidHon: 0,
        baseAmount: 0,
        daysSincePayment: null,
        isWithin7Days: false,
        penaltyAmount: 0,
        predictionCount: 0,
        predictionUsedWon: 0,
        personalAnalysisCount: 0,
        personalAnalysisUsedWon: 0,
        chargedHon: 0,
        usedHon: 0,
        cashRefundAmount: 0,
        restoredPaidHon: 0,
        usedValue: 0,
        remainingHonToDeduct: 0,
        formulaSummary: '잔여 유료 HON이 없어 환불 가능 금액이 0원입니다.',
        activeLots: [],
      };
    }

    const activeTotalPaid = valuation.activeLots.reduce(
      (sum, lot) => sum + lot.refundableLimit,
      0,
    );
    const activeTotalChargedHon = valuation.activeLots.reduce(
      (sum, lot) => sum + lot.packHon,
      0,
    );
    const activeUsedHon = valuation.activeLots.reduce(
      (sum, lot) => sum + lot.usedHonInLot,
      0,
    );
    const penaltyAmount = activeTotalPaid - Math.floor(activeTotalPaid * 0.9);
    const usedValue = activeUsedHon * 50;

    const cashRefundAmount = Math.max(
      0,
      Math.floor(activeTotalPaid * 0.9 - usedValue),
    );
    const formulaSummary = `활성 충전 ${activeTotalPaid.toLocaleString()}원 - 위약금 ${penaltyAmount.toLocaleString()}원(10%) - 사용 ${activeUsedHon} HON(${usedValue.toLocaleString()}원) = ${cashRefundAmount.toLocaleString()}원`;

    return {
      isSubscription: false,
      latestPaymentId: valuation.activeLots[0].paymentId,
      productType: latestPayment.productType ?? null,
      orderName: latestPayment.orderName,
      paymentCreatedAt: valuation.activeLots[0].createdAt,
      cashPaid: activeTotalPaid,
      originalAmount: latestPayment.originalAmount ?? null,
      convertedDiscountWon: 0,
      convertedPaidHon: 0,
      baseAmount: activeTotalPaid,
      daysSincePayment: null,
      isWithin7Days: false,
      penaltyAmount,
      predictionCount: 0,
      predictionUsedWon: 0,
      personalAnalysisCount: 0,
      personalAnalysisUsedWon: 0,
      chargedHon: activeTotalChargedHon,
      usedHon: activeUsedHon,
      cashRefundAmount,
      restoredPaidHon: 0,
      usedValue,
      remainingHonToDeduct: cashRefundAmount > 0 ? valuation.matchedHon : 0,
      formulaSummary,
      activeLots: valuation.activeLots.map((lot) => ({
        paymentId: lot.paymentId,
        amount: lot.amount,
        refundedAmount: lot.refundedAmount,
        refundableLimit: lot.refundableLimit,
        createdAt: lot.createdAt,
      })),
    };
  }

  /**
   * 관리자 1:1 환불 문의 목록용 상세 산정 내역 미리보기
   */
  async getAdminRefundPreview(
    userId: string,
    inquiryCreatedAt: Date,
  ): Promise<AdminRefundPreview> {
    const hon = await prisma.hon.findUnique({ where: { userId } });
    const currentFreeHon = hon?.freeBalance ?? 0;
    const currentPaidHon = hon?.paidBalance ?? 0;
    const currentBalance = currentFreeHon + currentPaidHon;

    try {
      const quote = await this.calculateRefundQuote(userId, inquiryCreatedAt);
      return {
        refundable: quote.cashRefundAmount > 0 || quote.restoredPaidHon > 0,
        refundType: quote.isSubscription ? 'SUBSCRIPTION' : 'HON',
        paymentId: quote.latestPaymentId,
        productType: quote.productType,
        orderName: quote.orderName,
        createdAt: quote.paymentCreatedAt,
        amount: quote.cashPaid,
        originalAmount: quote.originalAmount,
        discountAmount: quote.convertedDiscountWon,
        convertedPaidHon: quote.convertedPaidHon,
        baseAmount: quote.baseAmount,
        daysSincePayment: quote.daysSincePayment,
        isWithin7Days: quote.isWithin7Days,
        penaltyAmount: quote.penaltyAmount,
        usedValue: quote.usedValue,
        predictionCount: quote.predictionCount,
        predictionUsedWon: quote.predictionUsedWon,
        personalAnalysisCount: quote.personalAnalysisCount,
        personalAnalysisUsedWon: quote.personalAnalysisUsedWon,
        chargedHon: quote.chargedHon,
        usedHon: quote.usedHon,
        currentFreeHon,
        currentPaidHon,
        currentBalance,
        calculatedRefundAmount: quote.cashRefundAmount,
        restoredPaidHon: quote.restoredPaidHon,
        formulaSummary: quote.formulaSummary,
        activeLots: quote.activeLots,
      };
    } catch {
      const eventPaymentCount = await prisma.paymentProjection.count({
        where: {
          userId,
          status: 'PAID',
          paymentKey: { startsWith: EVENT_PAYMENT_KEY_PREFIX },
        },
      });
      return {
        refundable: false,
        eventPaymentCount,
        noRefundReason:
          eventPaymentCount > 0
            ? `실제 유료 결제 내역이 없습니다. (무료 체험 이벤트 결제 ${eventPaymentCount}건은 환불 대상 제외)`
            : '환불 가능한 실제 유료 결제 내역이 존재하지 않습니다.',
        currentFreeHon,
        currentPaidHon,
        currentBalance,
        calculatedRefundAmount: 0,
        restoredPaidHon: 0,
      };
    }
  }

  /**
   * 관리자 환불 제안 (PROPOSED)
   */
  async proposeRefund(inquiryId: number) {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: { user: { include: { hon: true } } },
    });
    if (!inquiry) {
      throw new NotFoundException('문의 내역을 찾을 수 없습니다.');
    }
    if (inquiry.type !== InquiryType.REFUND) {
      throw new BadRequestException('환불 문의가 아닙니다.');
    }

    const quote = await this.calculateRefundQuote(
      inquiry.userId,
      inquiry.createdAt,
    );

    let answer = '';
    if (quote.isSubscription) {
      const restoreSuffix =
        quote.restoredPaidHon > 0
          ? ` 및 전환 유료 HON ${quote.restoredPaidHon.toLocaleString()} HON 복구`
          : '';
      answer = `환불 예정 금액은 ${quote.cashRefundAmount.toLocaleString()}원${restoreSuffix}입니다. 환불하시겠습니까?\n(정기구독 환불: 위약금 및 서비스 사용 금액 ${quote.usedValue.toLocaleString()}원 공제 반영)`;
    } else {
      answer = `환불 예정 금액은 ${quote.cashRefundAmount.toLocaleString()}원입니다. 환불하시겠습니까?\n(이벤트로 지급된 무료 HON은 제외되고 보유 유료 HON 기준으로 계산되며, 문의 이후 추가로 사용된 HON이 있다면 환불 금액은 달라질 수 있습니다.)`;
    }

    if (quote.cashRefundAmount <= 0 && quote.restoredPaidHon <= 0) {
      answer +=
        '\n※ 산정 결과 환불 가능한 금액이 0원이므로 최종 환불 수락이 불가합니다.';
    }

    const updatedInquiry = await prisma.inquiry.update({
      where: { id: inquiryId },
      data: {
        answer,
        refundStatus: 'PROPOSED',
        paymentId: quote.latestPaymentId,
      },
    });

    return updatedInquiry;
  }

  /**
   * 사용자 환불 최종 수락 및 실행 (CONFIRMED)
   */
  async confirmRefund(inquiryId: number, userId: string) {
    const inquiry = await prisma.inquiry.findFirst({
      where: { id: inquiryId, userId },
      include: { user: { include: { hon: true } } },
    });
    if (!inquiry) {
      throw new NotFoundException('문의 내역을 찾을 수 없습니다.');
    }
    if (inquiry.type !== InquiryType.REFUND) {
      throw new BadRequestException('환불 문의가 아닙니다.');
    }
    if (inquiry.refundStatus !== 'PROPOSED') {
      throw new BadRequestException('최종 승인 대기 상태가 아닙니다.');
    }
    if (!inquiry.paymentId) {
      throw new BadRequestException('연동된 결제 내역이 없습니다.');
    }

    const quote = await this.calculateRefundQuote(userId, inquiry.createdAt);

    // 0원 환불 시 유료 HON 회수 및 구독 만료 원천 차단
    if (quote.cashRefundAmount <= 0 && quote.restoredPaidHon <= 0) {
      throw new BadRequestException(
        '산정된 환불 가능 금액이 0원이므로 환불을 진행할 수 없습니다.',
      );
    }

    const cancelReason = quote.isSubscription
      ? `사용자 구독 환불 최종 수락 (현금 환불: ${quote.cashRefundAmount}원, HON 복구: ${quote.restoredPaidHon} HON)`
      : `사용자 환불 최종 수락 (총 환불 금액: ${quote.cashRefundAmount}원)`;

    // 1. 결제 취소(부분/전액) 실행 — 0원 할인 구독 환불(HON 복구만 있는 경우)도 반드시 CANCELLED 처리하여 중복 복구 차단
    if (quote.isSubscription) {
      if (quote.cashRefundAmount > 0 || quote.restoredPaidHon > 0) {
        await this.paymentService.cancelPayment(
          quote.latestPaymentId,
          cancelReason,
          quote.cashRefundAmount,
        );
      }
    } else {
      let pendingRefundAmount = quote.cashRefundAmount;
      for (const lot of quote.activeLots) {
        if (pendingRefundAmount <= 0) break;
        const cancelAmount = Math.min(pendingRefundAmount, lot.refundableLimit);
        if (cancelAmount > 0) {
          await this.paymentService.cancelPayment(
            lot.paymentId,
            cancelReason,
            cancelAmount,
          );
          pendingRefundAmount -= cancelAmount;
        }
      }
    }

    // 2. 자산 회수/복구, 구독 만료 및 문의 상태 확정을 단일 트랜잭션으로 원자적 처리
    const now = new Date();
    const updatedInquiry = await prisma.$transaction(async (tx) => {
      if (quote.isSubscription) {
        await tx.subscription.updateMany({
          where: { userId },
          data: {
            status: 'EXPIRED',
            endsAt: now,
            creditBalance: 0,
            freeUntil: null,
          },
        });

        if (quote.restoredPaidHon > 0) {
          const currentHon = await tx.hon.findUnique({ where: { userId } });
          const nextFree = currentHon?.freeBalance ?? 0;
          const nextPaid =
            (currentHon?.paidBalance ?? 0) + quote.restoredPaidHon;

          await tx.hon.upsert({
            where: { userId },
            update: { paidBalance: nextPaid },
            create: {
              userId,
              freeBalance: nextFree,
              paidBalance: nextPaid,
            },
          });

          await tx.honEvent.create({
            data: {
              userId,
              type: 'SUBSCRIPTION_REFUND_HON_RESTORE',
              amount: quote.restoredPaidHon,
              freeAmount: 0,
              paidAmount: quote.restoredPaidHon,
              balance: nextFree + nextPaid,
              description: '구독 환불에 따른 전환 유료 HON 미사용분 복구',
            },
          });
        }
      } else if (quote.remainingHonToDeduct > 0) {
        const currentHon = await tx.hon.findUnique({ where: { userId } });
        const currentFree = currentHon?.freeBalance ?? 0;
        const currentPaid = currentHon?.paidBalance ?? 0;
        const actualDeduct = Math.min(currentPaid, quote.remainingHonToDeduct);

        if (actualDeduct > 0) {
          const nextPaid = currentPaid - actualDeduct;
          await tx.hon.update({
            where: { userId },
            data: { paidBalance: nextPaid },
          });

          await tx.honEvent.create({
            data: {
              userId,
              type: 'DEDUCT',
              amount: -actualDeduct,
              freeAmount: 0,
              paidAmount: -actualDeduct,
              balance: currentFree + nextPaid,
              description: '환불 처리로 인한 회수',
            },
          });
        }
      }

      const restoreText =
        quote.restoredPaidHon > 0
          ? ` (전환 유료 HON ${quote.restoredPaidHon.toLocaleString()} HON 복구)`
          : '';

      return tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          refundStatus: 'CONFIRMED',
          status: 'ANSWERED',
          answeredAt: now,
          answer:
            (inquiry.answer ?? '') +
            `\n\n[환불 완료]\n${now.toLocaleString()}에 ${quote.cashRefundAmount.toLocaleString()}원${restoreText} 환불 처리가 성공적으로 완료되었습니다.`,
        },
      });
    });

    // Keep HonService referenced cleanly if future hooks are added
    void this.honService;

    return updatedInquiry;
  }
}
