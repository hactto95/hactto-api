import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class AnalyzePersonalPredictionRequestDto {
  @ApiProperty({
    description: '분석할 6개 번호 배열',
    type: [Number],
    required: true,
  })
  @IsArray()
  @IsNumber({}, { each: true })
  prediction: number[];

  @ApiProperty({
    description: '불러오기 출처 기반 자동 별칭 (선택)',
    required: false,
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  alias?: string;
}
