import {
  IsEnum,
  IsInt,
  IsOptional,
  IsDateString,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum AdminHonEventType {
  RESET = 'RESET',
  ADD = 'ADD',
  SUBSCRIPTION = 'SUBSCRIPTION',
}

export class CreateAdminHonEventDto {
  @ApiProperty({
    enum: AdminHonEventType,
    description:
      '이벤트 타입 (RESET: 지정 개수로 초기화, ADD: 지정 개수만큼 추가, SUBSCRIPTION: 구독권 일수 부여/연장)',
  })
  @IsEnum(AdminHonEventType)
  type: AdminHonEventType;

  @ApiProperty({ description: '초기화/추가할 HON 개수 또는 구독권 부여 일수' })
  @IsInt()
  amount: number;

  @ApiProperty({ description: '이벤트 시작일시 (ISO 8601)' })
  @IsDateString()
  startsAt: string;

  @ApiPropertyOptional({
    description: '이벤트 종료일시 (ISO 8601). 값이 없으면 영구 이벤트',
  })
  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @ApiPropertyOptional({ description: '이벤트 활성화 여부', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
