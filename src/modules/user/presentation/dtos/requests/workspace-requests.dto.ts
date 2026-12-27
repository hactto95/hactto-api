import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePortfolioItemDto {
  @IsArray()
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(45, { each: true })
  numbers: number[];

  @IsOptional()
  @IsInt()
  @Min(1)
  targetEpisode?: number;

  @IsOptional()
  @IsString()
  @IsIn(['GENERATE', 'ANALYZE', 'BACKTEST', 'SCAN', 'MANUAL'])
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  algorithmKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  memo?: string;

  @IsOptional()
  @IsBoolean()
  isPurchased?: boolean;

  @IsOptional()
  @IsBoolean()
  promoteCandidateIfExists?: boolean;
}

export class UpdatePortfolioItemDto {
  @IsOptional()
  @IsBoolean()
  isPurchased?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  memo?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class ReorderPortfolioItemEntryDto {
  @IsInt()
  @Min(1)
  id: number;

  @IsBoolean()
  isPurchased: boolean;

  @IsInt()
  @Min(0)
  sortOrder: number;
}

export class ReorderPortfolioItemsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ReorderPortfolioItemEntryDto)
  items: ReorderPortfolioItemEntryDto[];
}

export class BacktestSimulateDto {
  @IsArray()
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(45, { each: true })
  numbers: number[];
}

export class UpdateWeeklyBudgetDto {
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(1000000)
  weeklyBudget?: number | null;
}

export class EquipBadgeDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  achievementKey?: string | null;
}
