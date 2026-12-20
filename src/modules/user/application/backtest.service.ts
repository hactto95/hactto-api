import { BadRequestException, Injectable } from '@nestjs/common';
import { prisma } from '../../../libs/prisma';
import {
  BacktestSimulationResult,
  HistoricalDraw,
  normalizeLottoNumbers,
  simulateBacktest,
} from '../domain/workspace-calculator';
import {
  AchievementService,
  UnlockedAchievementEventDto,
} from './achievement.service';

export interface BacktestResponseDto extends BacktestSimulationResult {
  newlyUnlockedAchievements: UnlockedAchievementEventDto[];
}

const CACHE_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class BacktestService {
  private cachedDraws: HistoricalDraw[] | null = null;
  private cachedAt = 0;

  constructor(private readonly achievementService: AchievementService) {}

  invalidateCache(): void {
    this.cachedDraws = null;
    this.cachedAt = 0;
  }

  private async loadHistoricalDraws(): Promise<HistoricalDraw[]> {
    const now = Date.now();
    if (this.cachedDraws && now - this.cachedAt < CACHE_TTL_MS) {
      return this.cachedDraws;
    }

    const rows = await prisma.winningNumber.findMany({
      where: { isDrawn: true },
      orderBy: { episode: 'desc' },
      select: {
        episode: true,
        drawDate: true,
        lt1WnNo: true,
        lt2WnNo: true,
        lt3WnNo: true,
        lt4WnNo: true,
        lt5WnNo: true,
        lt6WnNo: true,
        ltBnsWnNo: true,
        rank1WinAmount: true,
        rank2WinAmount: true,
        rank3WinAmount: true,
        rank4WinAmount: true,
        rank5WinAmount: true,
      },
    });

    const draws: HistoricalDraw[] = rows.map((r) => ({
      episode: r.episode,
      drawDate: r.drawDate,
      numbers: [
        r.lt1WnNo,
        r.lt2WnNo,
        r.lt3WnNo,
        r.lt4WnNo,
        r.lt5WnNo,
        r.lt6WnNo,
      ].sort((a, b) => a - b),
      bonus: r.ltBnsWnNo,
      rank1WinAmount:
        r.rank1WinAmount !== null ? Number(r.rank1WinAmount) : null,
      rank2WinAmount:
        r.rank2WinAmount !== null ? Number(r.rank2WinAmount) : null,
      rank3WinAmount:
        r.rank3WinAmount !== null ? Number(r.rank3WinAmount) : null,
      rank4WinAmount:
        r.rank4WinAmount !== null ? Number(r.rank4WinAmount) : null,
      rank5WinAmount:
        r.rank5WinAmount !== null ? Number(r.rank5WinAmount) : null,
    }));

    this.cachedDraws = draws;
    this.cachedAt = now;
    return draws;
  }

  async simulate(
    numbers: number[],
    userId?: string,
  ): Promise<BacktestResponseDto> {
    let normalized: number[];
    try {
      normalized = normalizeLottoNumbers(numbers);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const draws = await this.loadHistoricalDraws();
    const result = simulateBacktest(normalized, draws);

    const newlyUnlockedAchievements: UnlockedAchievementEventDto[] = [];
    if (userId) {
      const checks: Array<Promise<UnlockedAchievementEventDto | null>> = [];
      if (result.totalPrize >= 100_000) {
        checks.push(
          this.achievementService.incrementProgress(
            userId,
            'BACKTEST_BIG_WIN',
            1,
          ),
        );
      }
      if (result.bestRank !== null && result.bestRank <= 3) {
        checks.push(
          this.achievementService.incrementProgress(
            userId,
            'BACKTEST_HIGH_RANK',
            1,
          ),
        );
      }
      const unlocked = await Promise.all(checks);
      for (const item of unlocked) {
        if (item) newlyUnlockedAchievements.push(item);
      }
    }

    return {
      ...result,
      newlyUnlockedAchievements,
    };
  }
}
