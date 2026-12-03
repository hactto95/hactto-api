import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
} from 'class-validator';

export class SavePersonalPredictionRequestDto {
  @ApiProperty({ description: '예측 회차' })
  @IsNumber()
  episode: number;

  @ApiProperty({ description: '예측 번호 6개', type: [Number] })
  @IsArray()
  @IsNumber({}, { each: true })
  prediction: number[];

  @ApiPropertyOptional({ description: 'PREMIUM 분석 여부' })
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;

  @ApiPropertyOptional({ description: 'PREMIUM 7x7 용지 기하학 분석 데이터' })
  @IsOptional()
  @IsObject()
  geometry?: Record<string, any>;

  @ApiPropertyOptional({ description: 'PREMIUM 정량 수학 지표 데이터' })
  @IsOptional()
  @IsObject()
  insight?: Record<string, any>;
}
