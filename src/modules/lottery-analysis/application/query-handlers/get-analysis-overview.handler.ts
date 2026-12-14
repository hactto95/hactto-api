import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetAnalysisOverviewQuery } from '../queries/get-analysis-overview.query';
import {
  IPredictionRepository,
  PREDICTION_REPOSITORY_TOKEN,
} from '../../domain/ports/prediction.port';
import {
  ALGORITHM_REPOSITORY_TOKEN,
  IAlgorithmRepository,
} from '../../domain/ports/algorithm.port';
import { RedisService } from '../../../../helpers/redis/application/redis.service';

export interface AlgorithmOverviewItem {
  algorithm: string;
  tier: string;
  average: number;
  recentAverage: number;
  momentum: number;
  stdDev: number;
  bestScore: number;
  worstScore: number;
  sampleCount: number;
  episodeCount: number;
  highScoreRate: number;
  sparkline: { episode: number; score: number }[];
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

@QueryHandler(GetAnalysisOverviewQuery)
export class GetAnalysisOverviewHandler implements IQueryHandler<GetAnalysisOverviewQuery> {
  private static readonly CACHE_KEY = 'algorithm:all:overview:v2';
  private static readonly CACHE_TTL_SECONDS = 1800;
  private static readonly RECENT_WINDOW = 10;
  private static readonly SPARKLINE_WINDOW = 12;
  private static readonly HIGH_SCORE_THRESHOLD = 50;

  constructor(
    @Inject(PREDICTION_REPOSITORY_TOKEN)
    private readonly predictionRepository: IPredictionRepository,
    @Inject(ALGORITHM_REPOSITORY_TOKEN)
    private readonly algorithmRepository: IAlgorithmRepository,
    private readonly redisService: RedisService,
  ) {}

  async execute(): Promise<AlgorithmOverviewItem[]> {
    const cached = await this.redisService.get(
      GetAnalysisOverviewHandler.CACHE_KEY,
    );
    if (cached) {
      return JSON.parse(cached) as AlgorithmOverviewItem[];
    }

    const algorithms = await this.algorithmRepository.findAll();

    const overview = await Promise.all(
      algorithms.map(async (algorithm): Promise<AlgorithmOverviewItem> => {
        const predictions =
          await this.predictionRepository.findAllByAlgorithmAndReliabilityIsNotNull(
            algorithm,
          );

        const episodeMap = new Map<number, number[]>();
        let sampleCount = 0;
        let highScoreCount = 0;

        for (const p of predictions) {
          if (!p.analysis) continue;
          const score = p.analysis.getReliability();
          if (typeof score !== 'number' || Number.isNaN(score) || score < 0) {
            continue;
          }
          sampleCount += 1;
          if (score >= GetAnalysisOverviewHandler.HIGH_SCORE_THRESHOLD) {
            highScoreCount += 1;
          }
          const bucket = episodeMap.get(p.episode);
          if (bucket) {
            bucket.push(score);
          } else {
            episodeMap.set(p.episode, [score]);
          }
        }

        const episodeAverages = Array.from(episodeMap.entries())
          .map(([episode, scores]) => ({
            episode,
            score: round2(scores.reduce((a, b) => a + b, 0) / scores.length),
          }))
          .sort((a, b) => a.episode - b.episode);

        const episodeCount = episodeAverages.length;
        if (episodeCount === 0) {
          return {
            algorithm: algorithm.type,
            tier: algorithm.tier ?? 'STANDARD',
            average: 0,
            recentAverage: 0,
            momentum: 0,
            stdDev: 0,
            bestScore: 0,
            worstScore: 0,
            sampleCount: 0,
            episodeCount: 0,
            highScoreRate: 0,
            sparkline: [],
          };
        }

        const scoresOnly = episodeAverages.map((e) => e.score);
        const mean = scoresOnly.reduce((a, b) => a + b, 0) / scoresOnly.length;

        const recentSlice = episodeAverages.slice(
          -GetAnalysisOverviewHandler.RECENT_WINDOW,
        );
        const recentMean =
          recentSlice.reduce((a, b) => a + b.score, 0) / recentSlice.length;

        const variance =
          scoresOnly.reduce((acc, s) => acc + (s - mean) ** 2, 0) /
          scoresOnly.length;
        const stdDev = Math.sqrt(variance);

        const bestScore = Math.max(...scoresOnly);
        const worstScore = Math.min(...scoresOnly);
        const highScoreRate =
          sampleCount > 0 ? (highScoreCount / sampleCount) * 100 : 0;

        return {
          algorithm: algorithm.type,
          tier: algorithm.tier ?? 'STANDARD',
          average: round2(mean),
          recentAverage: round2(recentMean),
          momentum: round2(recentMean - mean),
          stdDev: round2(stdDev),
          bestScore: round2(bestScore),
          worstScore: round2(worstScore),
          sampleCount,
          episodeCount,
          highScoreRate: round2(highScoreRate),
          sparkline: episodeAverages.slice(
            -GetAnalysisOverviewHandler.SPARKLINE_WINDOW,
          ),
        };
      }),
    );

    overview.sort((a, b) => b.average - a.average);

    await this.redisService.set(
      GetAnalysisOverviewHandler.CACHE_KEY,
      JSON.stringify(overview),
      GetAnalysisOverviewHandler.CACHE_TTL_SECONDS,
    );

    return overview;
  }
}
