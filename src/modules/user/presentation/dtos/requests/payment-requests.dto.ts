import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class ReadyPaymentRequestDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsNumber()
  amount: number;

  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsNotEmpty()
  orderName: string;

  @IsOptional()
  @IsString()
  productType?: string;
}

export class ConfirmPaymentRequestDto {
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsNotEmpty()
  paymentKey: string;

  @IsNumber()
  amount: number;
}

export class CancelPaymentRequestDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class FailPaymentRequestDto {
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsNotEmpty()
  failReason: string;
}
