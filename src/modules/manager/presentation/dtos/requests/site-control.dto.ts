import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateMaintenanceDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  endsAt?: string | null;
}

export class RateLimitOverrideDto {
  @IsString()
  pathPrefix: string;

  @IsNumber()
  @Min(5)
  @Max(3600)
  windowSec: number;

  @IsNumber()
  @Min(5)
  @Max(100000)
  maxRequests: number;
}

export class UpdateRateLimitDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(3600)
  windowSec?: number;

  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(100000)
  maxRequests?: number;

  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(100000)
  adminMaxRequests?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RateLimitOverrideDto)
  routeOverrides?: RateLimitOverrideDto[];
}

export class CreateBlockedIpDto {
  @IsString()
  ip: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(8760)
  durationHours?: number | null;
}
