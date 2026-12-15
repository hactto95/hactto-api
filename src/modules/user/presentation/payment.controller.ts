import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { PaymentService } from '../application/payment.service';
import { HonService } from '../application/hon.service';
import { RequestParser } from '../../../common/utils/request-parser';
import {
  ReadyPaymentRequestDto,
  ConfirmPaymentRequestDto,
  CancelPaymentRequestDto,
  FailPaymentRequestDto,
} from './dtos/requests/payment-requests.dto';
import {
  ReadyPaymentResponseDto,
  ConfirmPaymentResponseDto,
  CancelPaymentResponseDto,
  PaymentResponseDto,
  FailPaymentResponseDto,
} from './dtos/responses/payment-responses.dto';

@Controller('payments')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly honService: HonService,
    private readonly requestParser: RequestParser,
  ) {}

  @Get('mode')
  async getMode(): Promise<{ mode: 'EVENT' | 'LIVE' }> {
    const config = await this.paymentService.getPaymentModeConfig();
    return { mode: config.mode };
  }

  @Get('subscription-preview')
  async getSubscriptionPreview() {
    const userId = this.requestParser.getUserId();
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }
    return this.paymentService.getSubscriptionPreview(userId);
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<PaymentResponseDto> {
    const aggregate = await this.paymentService.getPayment(id);
    return plainToInstance(PaymentResponseDto, aggregate.toProjection(), {
      excludeExtraneousValues: true,
    });
  }

  @Post('ready')
  async ready(
    @Body() dto: ReadyPaymentRequestDto,
  ): Promise<ReadyPaymentResponseDto> {
    const userId = this.requestParser.getUserId() || dto.userId;
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }
    const aggregate =
      dto.productType !== undefined
        ? await this.paymentService.readyPayment(
            userId,
            dto.amount,
            dto.orderId,
            dto.orderName,
            dto.productType,
          )
        : await this.paymentService.readyPayment(
            userId,
            dto.amount,
            dto.orderId,
            dto.orderName,
          );
    return plainToInstance(ReadyPaymentResponseDto, aggregate.toProjection(), {
      excludeExtraneousValues: true,
    });
  }

  @Post('confirm')
  async confirm(
    @Body() dto: ConfirmPaymentRequestDto,
  ): Promise<ConfirmPaymentResponseDto> {
    const aggregate = await this.paymentService.confirmPayment(
      dto.orderId,
      dto.paymentKey,
      dto.amount,
    );
    const projection = aggregate.toProjection();
    const isTest = this.paymentService.isTestMode();
    return plainToInstance(
      ConfirmPaymentResponseDto,
      { ...projection, isTest },
      {
        excludeExtraneousValues: true,
      },
    );
  }

  @Post('fail')
  async fail(
    @Body() dto: FailPaymentRequestDto,
  ): Promise<FailPaymentResponseDto> {
    const aggregate = await this.paymentService.failPayment(
      dto.orderId,
      dto.failReason,
    );
    return plainToInstance(FailPaymentResponseDto, aggregate.toProjection(), {
      excludeExtraneousValues: true,
    });
  }

  @Post('subscription/cancel')
  async cancelSubscription(
    @Body('userId') userId?: string,
  ): Promise<{ success: boolean }> {
    const resolvedUserId = this.requestParser.getUserId() || userId;
    if (!resolvedUserId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }
    await this.honService.cancelSubscription(resolvedUserId);
    return { success: true };
  }

  @Post(':id/cancel')
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelPaymentRequestDto,
  ): Promise<CancelPaymentResponseDto> {
    const aggregate = await this.paymentService.cancelPayment(id, dto.reason);
    return plainToInstance(CancelPaymentResponseDto, aggregate.toProjection(), {
      excludeExtraneousValues: true,
    });
  }
}
