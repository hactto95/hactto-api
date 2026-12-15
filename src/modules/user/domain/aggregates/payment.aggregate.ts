import {
  PaymentEventRecord,
  PaymentProjectionData,
} from '../ports/payment.port';

export interface PaymentCreateMetadata {
  productType?: string | null;
  originalAmount?: number | null;
  discountAmount?: number;
  convertedPaidHon?: number;
}

export class PaymentAggregate {
  private paymentId: string;
  private userId: string;
  private amount: number;
  private productType?: string | null;
  private originalAmount?: number | null;
  private discountAmount: number = 0;
  private convertedPaidHon: number = 0;
  private refundedAmount: number = 0;
  private orderId: string;
  private orderName: string;
  private status: string; // READY, PAID, PARTIAL_REFUNDED, CANCELLED, FAILED
  private paymentKey?: string | null;
  private failReason?: string | null;
  private approvedAt?: Date | null;
  private cancelledAt?: Date | null;
  private version: number = 0;

  private uncommittedEvents: PaymentEventRecord[] = [];

  private constructor() {}

  // 신규 결제 초기화 (READY 상태 생성)
  public static create(
    paymentId: string,
    userId: string,
    amount: number,
    orderId: string,
    orderName: string,
    metadata?: PaymentCreateMetadata,
  ): PaymentAggregate {
    const aggregate = new PaymentAggregate();
    aggregate.apply(
      {
        paymentId,
        version: 1,
        eventType: 'PaymentRequested',
        payload: {
          userId,
          amount,
          orderId,
          orderName,
          productType: metadata?.productType ?? null,
          originalAmount: metadata?.originalAmount ?? null,
          discountAmount: metadata?.discountAmount ?? 0,
          convertedPaidHon: metadata?.convertedPaidHon ?? 0,
        },
      },
      true,
    );
    return aggregate;
  }

  // 기존 이벤트 로그를 재수행(Replay)하여 Aggregate 상태 복원
  public static rebuild(events: PaymentEventRecord[]): PaymentAggregate {
    const aggregate = new PaymentAggregate();
    for (const event of events) {
      aggregate.apply(event, false);
    }
    return aggregate;
  }

  // 결제 완료/승인 처리
  public approve(paymentKey: string, approvedAt: Date): void {
    if (this.status !== 'READY') {
      throw new Error(
        `Invalid state transition. Cannot approve from ${this.status}`,
      );
    }
    this.apply(
      {
        paymentId: this.paymentId,
        version: this.version + 1,
        eventType: 'PaymentApproved',
        payload: { paymentKey, approvedAt },
      },
      true,
    );
  }

  // 결제 실패 처리
  public fail(failReason: string): void {
    if (this.status !== 'READY') {
      throw new Error(
        `Invalid state transition. Cannot fail from ${this.status}`,
      );
    }
    this.apply(
      {
        paymentId: this.paymentId,
        version: this.version + 1,
        eventType: 'PaymentFailed',
        payload: { failReason },
      },
      true,
    );
  }

  // 결제 취소/부분환불 처리
  public cancel(
    cancelledAt: Date,
    cancelAmount?: number,
    reason?: string,
  ): void {
    if (this.status !== 'PAID' && this.status !== 'PARTIAL_REFUNDED') {
      throw new Error(
        `Invalid state transition. Cannot cancel from ${this.status}`,
      );
    }
    const remaining = Math.max(0, this.amount - this.refundedAmount);
    const resolvedCancelAmount =
      cancelAmount !== undefined
        ? Math.min(remaining, Math.max(0, cancelAmount))
        : remaining;

    this.apply(
      {
        paymentId: this.paymentId,
        version: this.version + 1,
        eventType: 'PaymentCancelled',
        payload: {
          cancelledAt,
          cancelAmount: resolvedCancelAmount,
          reason: reason ?? null,
        },
      },
      true,
    );
  }

  public getUncommittedEvents(): PaymentEventRecord[] {
    return this.uncommittedEvents;
  }

  public clearUncommittedEvents(): void {
    this.uncommittedEvents = [];
  }

  public toProjection(): PaymentProjectionData {
    return {
      paymentId: this.paymentId,
      userId: this.userId,
      amount: this.amount,
      productType: this.productType ?? null,
      originalAmount: this.originalAmount ?? null,
      discountAmount: this.discountAmount,
      convertedPaidHon: this.convertedPaidHon,
      refundedAmount: this.refundedAmount,
      orderId: this.orderId,
      orderName: this.orderName,
      status: this.status,
      paymentKey: this.paymentKey,
      failReason: this.failReason,
      approvedAt: this.approvedAt,
      cancelledAt: this.cancelledAt,
    };
  }

  public getVersion(): number {
    return this.version;
  }

  public getPaymentId(): string {
    return this.paymentId;
  }

  // 내부 상태 전이 메서드
  private apply(event: PaymentEventRecord, isNew: boolean): void {
    switch (event.eventType) {
      case 'PaymentRequested':
        this.paymentId = event.paymentId;
        this.userId = event.payload.userId;
        this.amount = event.payload.amount;
        this.productType = event.payload.productType ?? null;
        this.originalAmount = event.payload.originalAmount ?? null;
        this.discountAmount = event.payload.discountAmount ?? 0;
        this.convertedPaidHon = event.payload.convertedPaidHon ?? 0;
        this.refundedAmount = 0;
        this.orderId = event.payload.orderId;
        this.orderName = event.payload.orderName;
        this.status = 'READY';
        break;
      case 'PaymentApproved':
        this.status = 'PAID';
        this.paymentKey = event.payload.paymentKey;
        this.approvedAt = new Date(event.payload.approvedAt);
        break;
      case 'PaymentFailed':
        this.status = 'FAILED';
        this.failReason = event.payload.failReason;
        break;
      case 'PaymentCancelled': {
        const cancelledChunk =
          typeof event.payload.cancelAmount === 'number'
            ? event.payload.cancelAmount
            : Math.max(0, this.amount - this.refundedAmount);
        this.refundedAmount = Math.min(
          this.amount,
          this.refundedAmount + cancelledChunk,
        );
        this.status =
          this.refundedAmount < this.amount ? 'PARTIAL_REFUNDED' : 'CANCELLED';
        this.cancelledAt = new Date(event.payload.cancelledAt);
        break;
      }
    }
    this.version = event.version;
    if (isNew) {
      this.uncommittedEvents.push(event);
    }
  }
}
