import { Injectable, Logger, Optional } from '@nestjs/common';
import { prisma } from '../../../../libs/prisma';
import { RedisService } from '../../../../helpers/redis/application/redis.service';

export type WeatherBucketKey = 'ALL' | 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW';
export type SeasonBucketKey = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';

export interface BallFrequencyStat {
  ball: number;
  count: number;
  rate: number; // % of episodes in this bucket containing this ball
}

export interface WeatherPatternBucket {
  key: string;
  label: string;
  sampleCount: number;
  topNumbers: BallFrequencyStat[];
  coldNumbers: BallFrequencyStat[];
  avgSum: number;
  avgOddCount: number;
  avgLowCount: number; // 1~22
  decadeDistribution: Array<{
    range: string;
    avgCount: number;
    pct: number;
  }>;
}

export interface WeatherPatternsResponse {
  totalWeatherEpisodes: number;
  latestWeather: {
    episode: number;
    drawDate: string;
    condition: 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW';
    avgTemp: number;
    precipitation: number;
  } | null;
  byCondition: Record<WeatherBucketKey, WeatherPatternBucket>;
  bySeason: Record<SeasonBucketKey, WeatherPatternBucket>;
}

const CACHE_KEY = 'hactto:analysis:weather-patterns';
const CACHE_TTL_SEC = 86_400; // 24 hours

const CONDITION_LABELS: Record<WeatherBucketKey, string> = {
  ALL: '전체 추첨일',
  CLEAR: '맑음',
  CLOUDY: '흐림 · 구름',
  RAIN: '비',
  SNOW: '눈',
};

const SEASON_LABELS: Record<SeasonBucketKey, string> = {
  SPRING: '봄 (3~5월)',
  SUMMER: '여름 (6~8월)',
  AUTUMN: '가을 (9~11월)',
  WINTER: '겨울 (12~2월)',
};

function resolveSeason(drawDate: string): SeasonBucketKey {
  const month = parseInt(drawDate.slice(5, 7), 10);
  if (month >= 3 && month <= 5) return 'SPRING';
  if (month >= 6 && month <= 8) return 'SUMMER';
  if (month >= 9 && month <= 11) return 'AUTUMN';
  return 'WINTER';
}

function buildBucket(
  key: string,
  label: string,
  draws: number[][],
): WeatherPatternBucket {
  const sampleCount = draws.length;
  const freq = new Array<number>(46).fill(0);
  let sumTotal = 0;
  let oddTotal = 0;
  let lowTotal = 0;
  const decades = [0, 0, 0, 0, 0]; // 1~9, 10~19, 20~29, 30~39, 40~45

  for (const nums of draws) {
    for (const n of nums) {
      if (n < 1 || n > 45) continue;
      freq[n] += 1;
      sumTotal += n;
      if (n % 2 === 1) oddTotal += 1;
      if (n <= 22) lowTotal += 1;

      if (n <= 9) decades[0] += 1;
      else if (n <= 19) decades[1] += 1;
      else if (n <= 29) decades[2] += 1;
      else if (n <= 39) decades[3] += 1;
      else decades[4] += 1;
    }
  }

  const allBalls: BallFrequencyStat[] = [];
  for (let b = 1; b <= 45; b++) {
    const count = freq[b];
    const rate =
      sampleCount > 0 ? Math.round((count / sampleCount) * 1000) / 10 : 0;
    allBalls.push({ ball: b, count, rate });
  }

  const topNumbers = [...allBalls]
    .sort((a, b) => b.count - a.count || a.ball - b.ball)
    .slice(0, 6);

  const coldNumbers = [...allBalls]
    .sort((a, b) => a.count - b.count || a.ball - b.ball)
    .slice(0, 6);

  const totalBalls = sampleCount * 6;
  const ranges = ['1~9', '10~19', '20~29', '30~39', '40~45'];
  const decadeDistribution = ranges.map((range, idx) => ({
    range,
    avgCount:
      sampleCount > 0
        ? Math.round((decades[idx] / sampleCount) * 100) / 100
        : 0,
    pct:
      totalBalls > 0 ? Math.round((decades[idx] / totalBalls) * 1000) / 10 : 0,
  }));

  return {
    key,
    label,
    sampleCount,
    topNumbers,
    coldNumbers,
    avgSum:
      sampleCount > 0 ? Math.round((sumTotal / sampleCount) * 10) / 10 : 0,
    avgOddCount:
      sampleCount > 0 ? Math.round((oddTotal / sampleCount) * 100) / 100 : 0,
    avgLowCount:
      sampleCount > 0 ? Math.round((lowTotal / sampleCount) * 100) / 100 : 0,
    decadeDistribution,
  };
}

@Injectable()
export class WeatherPatternService {
  private readonly logger = new Logger(WeatherPatternService.name);

  constructor(@Optional() private readonly redisService?: RedisService) {}

  async invalidateCache(): Promise<void> {
    if (!this.redisService) return;
    try {
      await this.redisService.getClient().del(CACHE_KEY);
      this.logger.log('Invalidated weather patterns Redis cache.');
    } catch {
      // ignore
    }
  }

  async getWeatherPatterns(): Promise<WeatherPatternsResponse> {
    if (this.redisService) {
      try {
        const cached = await this.redisService.getClient().get(CACHE_KEY);
        if (cached) {
          return JSON.parse(cached) as WeatherPatternsResponse;
        }
      } catch {
        // Fallback to DB
      }
    }

    const rows = await prisma.episodeWeather.findMany({
      where: {
        winningNumber: { isDrawn: true },
      },
      include: {
        winningNumber: {
          select: {
            lt1WnNo: true,
            lt2WnNo: true,
            lt3WnNo: true,
            lt4WnNo: true,
            lt5WnNo: true,
            lt6WnNo: true,
          },
        },
      },
      orderBy: { episode: 'desc' },
    });

    const conditionMap: Record<WeatherBucketKey, number[][]> = {
      ALL: [],
      CLEAR: [],
      CLOUDY: [],
      RAIN: [],
      SNOW: [],
    };
    const seasonMap: Record<SeasonBucketKey, number[][]> = {
      SPRING: [],
      SUMMER: [],
      AUTUMN: [],
      WINTER: [],
    };

    for (const row of rows) {
      const wn = row.winningNumber;
      const nums = [
        wn.lt1WnNo,
        wn.lt2WnNo,
        wn.lt3WnNo,
        wn.lt4WnNo,
        wn.lt5WnNo,
        wn.lt6WnNo,
      ];
      conditionMap.ALL.push(nums);
      if (row.condition in conditionMap) {
        conditionMap[row.condition as WeatherBucketKey].push(nums);
      }
      const season = resolveSeason(row.drawDate);
      seasonMap[season].push(nums);
    }

    const latest = rows[0] ?? null;

    const response: WeatherPatternsResponse = {
      totalWeatherEpisodes: rows.length,
      latestWeather: latest
        ? {
            episode: latest.episode,
            drawDate: latest.drawDate,
            condition: latest.condition,
            avgTemp: latest.avgTemp,
            precipitation: latest.precipitation,
          }
        : null,
      byCondition: {
        ALL: buildBucket('ALL', CONDITION_LABELS.ALL, conditionMap.ALL),
        CLEAR: buildBucket('CLEAR', CONDITION_LABELS.CLEAR, conditionMap.CLEAR),
        CLOUDY: buildBucket(
          'CLOUDY',
          CONDITION_LABELS.CLOUDY,
          conditionMap.CLOUDY,
        ),
        RAIN: buildBucket('RAIN', CONDITION_LABELS.RAIN, conditionMap.RAIN),
        SNOW: buildBucket('SNOW', CONDITION_LABELS.SNOW, conditionMap.SNOW),
      },
      bySeason: {
        SPRING: buildBucket('SPRING', SEASON_LABELS.SPRING, seasonMap.SPRING),
        SUMMER: buildBucket('SUMMER', SEASON_LABELS.SUMMER, seasonMap.SUMMER),
        AUTUMN: buildBucket('AUTUMN', SEASON_LABELS.AUTUMN, seasonMap.AUTUMN),
        WINTER: buildBucket('WINTER', SEASON_LABELS.WINTER, seasonMap.WINTER),
      },
    };

    if (this.redisService && rows.length > 0) {
      try {
        await this.redisService
          .getClient()
          .set(CACHE_KEY, JSON.stringify(response), 'EX', CACHE_TTL_SEC);
      } catch {
        // ignore Redis write failure
      }
    }

    return response;
  }
}
