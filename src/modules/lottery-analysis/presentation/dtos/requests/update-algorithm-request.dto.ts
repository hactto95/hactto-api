import { IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { AlgorithmTier } from '../../../domain/constants/algorithm-metadata';

export class UpdateAlgorithmRequestDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsNumber()
  @IsOptional()
  complexity?: number;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @IsIn(['STANDARD', 'PREMIUM'])
  tier?: AlgorithmTier;
}
