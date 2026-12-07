import { BadRequestException } from '@nestjs/common';
import {
  extractGameEFromRecommendedGames,
  FridayPremiumShortsService,
  injectMorningShortsLink,
} from './friday-premium-shorts.service';
import { HistoricalDrawRow } from './evening-shorts-data.service';

describe('FridayPremiumShortsService', () => {
  const service = new FridayPremiumShortsService();

  const sampleDraws: HistoricalDrawRow[] = [
    { episode: 1201, numbers: [3, 11, 19, 25, 34, 42], bonus: 7 },
    { episode: 1202, numbers: [3, 11, 19, 28, 36, 44], bonus: 25 },
    { episode: 1203, numbers: [5, 14, 22, 29, 37, 45], bonus: 11 },
    { episode: 1204, numbers: [2, 11, 19, 25, 34, 40], bonus: 3 },
  ];

  it('extracts Game E cleanly and rejects missing recommendedGames', () => {
    expect(() => extractGameEFromRecommendedGames(null)).toThrow(
      BadRequestException,
    );

    const gamesJson = JSON.stringify([
      {
        label: '게임 A',
        numbers: [1, 2, 3, 4, 5, 6],
        sourceName: 'Std',
        tier: 'STANDARD',
      },
      {
        label: '게임 E',
        numbers: [3, 11, 19, 25, 34, 42],
        sourceName: 'MCMC 프리미엄',
        tier: 'PREMIUM',
      },
    ]);
    const gameE = extractGameEFromRecommendedGames(gamesJson);
    expect(gameE.label).toBe('게임 E');
    expect(gameE.tier).toBe('PREMIUM');
    expect(gameE.numbers).toEqual([3, 11, 19, 25, 34, 42]);
  });

  it('computes real 7x7 slip geometry, co-occurrence insight, and historical sim without HON side effects', () => {
    const result = service.analyzeGameE({
      episode: 1205,
      sourceJobId: 'fri-am-job-1',
      morningVideoId: 'vid-am-007',
      gameE: {
        label: '게임 E',
        numbers: [3, 11, 19, 25, 34, 42],
        sourceName: 'MCMC 프리미엄',
        tier: 'PREMIUM',
      },
      drawRows: sampleDraws,
    });

    expect(result.morningShortsUrl).toBe(
      'https://youtube.com/shorts/vid-am-007',
    );
    expect(result.mode).toBe('FRIDAY_GAME_E');
    expect(result.geometry.points).toHaveLength(6);
    expect(result.geometry.centroid).toBeDefined();
    expect(result.geometry.paths?.sequential).toHaveLength(5);
    expect(result.geometry.paths?.hull.length).toBeGreaterThanOrEqual(3);
    expect(result.geometry.patternScore).toBeGreaterThanOrEqual(0);
    expect(result.cooccurrence.connectivityScore).toBeGreaterThanOrEqual(0);
    expect(result.historicalSim.win1).toBe(1); // matches episode 1201
    expect(result.historicalSim.win4).toBe(1); // matches 1204 (4 numbers: 11, 19, 25, 34)
    expect(result.historicalSim.win5).toBe(1); // matches 1202 (3 numbers: 3, 11, 19)
    expect(result.stats.sum).toBe(134);
  });

  it('profiles actual 1st-place winning numbers for Sunday 20:00 excluding the target episode from prior sim', () => {
    const result = service.analyzeWinningNumbers({
      episode: 1201,
      winningNumbers: [3, 11, 19, 25, 34, 42],
      bonusNumber: 7,
      drawRows: sampleDraws,
    });

    expect(result.mode).toBe('SUNDAY_WINNING');
    expect(result.bonusNumber).toBe(7);
    expect(['정석 균형형', '부분 편중형', '희귀 이례형']).toContain(
      result.profileClassification,
    );
    expect(result.historicalSim.totalEpisodesTested).toBe(3); // excludes 1201 itself
    expect(result.historicalSim.win1).toBe(0);
    expect(result.geometry.centroid).toBeDefined();
    expect(result.geometry.paths?.sequential).toHaveLength(5);
  });

  it('injects 07:00 Shorts URL idempotently into description', () => {
    const base = '게임 E PREMIUM 심층 분석입니다.';
    const once = injectMorningShortsLink(base, 'abc123');
    expect(once).toContain('https://youtube.com/shorts/abc123');
    expect(once.endsWith(base)).toBe(true);

    const twice = injectMorningShortsLink(once, 'abc123');
    expect(twice).toBe(once);

    expect(injectMorningShortsLink(base, null)).toBe(base);
  });
});
