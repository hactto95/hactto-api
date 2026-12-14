import { ApiProperty } from '@nestjs/swagger';

export class SparklinePointDto {
  @ApiProperty({ example: 1140 })
  episode: number;

  @ApiProperty({ example: 62.45 })
  score: number;
}

export class AlgorithmOverviewResponseDto {
  @ApiProperty({ example: 'MIN_COUNT' })
  algorithm: string;

  @ApiProperty({ example: 'STANDARD' })
  tier: string;

  @ApiProperty({ example: 58.42 })
  average: number;

  @ApiProperty({ example: 61.15 })
  recentAverage: number;

  @ApiProperty({ example: 2.73 })
  momentum: number;

  @ApiProperty({ example: 6.84 })
  stdDev: number;

  @ApiProperty({ example: 74.2 })
  bestScore: number;

  @ApiProperty({ example: 41.3 })
  worstScore: number;

  @ApiProperty({ example: 1240 })
  sampleCount: number;

  @ApiProperty({ example: 85 })
  episodeCount: number;

  @ApiProperty({ example: 64.52 })
  highScoreRate: number;

  @ApiProperty({ type: [SparklinePointDto] })
  sparkline: SparklinePointDto[];
}
