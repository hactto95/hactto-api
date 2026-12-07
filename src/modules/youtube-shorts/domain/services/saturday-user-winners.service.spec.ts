import { getShortAlgorithmName } from '../../../lottery-analysis/domain/constants/algorithm-display-names';
import {
  formatCreatedAtKstLabel,
  maskNicknameStrict,
  SaturdayUserWinnersService,
  UserPredictionCandidateInput,
} from './saturday-user-winners.service';

describe('SaturdayUserWinnersService', () => {
  const service = new SaturdayUserWinnersService();

  describe('maskNicknameStrict', () => {
    it('masks all valid nicknames to first character + ***님', () => {
      expect(maskNicknameStrict('행운아', 1842)).toBe('행***님');
      expect(maskNicknameStrict('김', 1842)).toBe('김***님');
      expect(maskNicknameStrict('로또부자95', 1842)).toBe('로***님');
    });

    it('falls back to 조합 #{id} when nickname is null, blank, or blocked', () => {
      expect(maskNicknameStrict(null, 1842)).toBe('조합 #1842');
      expect(maskNicknameStrict('   ', 99)).toBe('조합 #99');
      expect(maskNicknameStrict('나쁜닉', 512, () => true)).toBe('조합 #512');
    });
  });

  describe('getShortAlgorithmName & formatCreatedAtKstLabel', () => {
    it('maps algorithm types to concise Korean labels', () => {
      expect(getShortAlgorithmName('BAYESIAN_PREMIUM')).toBe('베이지안');
      expect(getShortAlgorithmName('RECENT_MAX_COUNT_WEIGHTS')).toBe(
        '최근 핫볼',
      );
      expect(getShortAlgorithmName('UNKNOWN_CUSTOM')).toBe('AI 조합');
    });

    it('formats KST weekday + HH:MM creation timestamp', () => {
      // 2026-12-04T05:22:00Z => 2026-12-04 14:22 KST (Friday)
      expect(formatCreatedAtKstLabel(new Date('2026-12-04T05:22:00Z'))).toBe(
        '금 14:22 생성',
      );
    });
  });

  describe('buildPayload', () => {
    const winningNumbers = [3, 11, 19, 25, 34, 42];
    const bonusNumber = 7;

    it('returns WINNERS mode with ranked, deduplicated featured entries and full counts', () => {
      const candidates: UserPredictionCandidateInput[] = [
        {
          id: 101,
          userId: 'u1',
          numbers: [3, 11, 19, 25, 34, 7], // 2nd place
          sourceType: 'ALGORITHM',
          algorithmType: 'BAYESIAN_PREMIUM',
          tier: 'PREMIUM',
          createdAt: new Date('2026-12-04T05:22:00Z'),
        },
        {
          id: 102,
          userId: 'u2',
          numbers: [3, 11, 19, 25, 1, 2], // 4th place
          sourceType: 'PERSONAL',
          tier: 'PERSONAL',
          createdAt: new Date('2026-12-05T01:10:00Z'),
        },
        {
          id: 103,
          userId: 'u3',
          numbers: [3, 11, 19, 25, 1, 2], // duplicate combo (counts in totals, deduplicated in featured)
          sourceType: 'ALGORITHM',
          algorithmType: 'SUM_BALANCE',
          tier: 'STANDARD',
          createdAt: new Date('2026-12-05T02:00:00Z'),
        },
        {
          id: 104,
          userId: 'u4',
          numbers: [3, 11, 19, 4, 5, 6], // 5th place
          sourceType: 'ALGORITHM',
          algorithmType: 'PAIR_FREQUENCY',
          tier: 'STANDARD',
          createdAt: new Date('2026-12-05T03:00:00Z'),
        },
      ];

      const payload = service.buildPayload({
        episode: 1200,
        winningNumbers,
        bonusNumber,
        prevWinningNumbers: [3, 8, 15, 22, 30, 40],
        candidates,
        nicknameByUserId: new Map([
          ['u1', '행운아'],
          ['u2', null],
          ['u3', '로또킹'],
          ['u4', '당첨맨'],
        ]),
      });

      expect(payload.mode).toBe('WINNERS');
      expect(payload.totalGeneratedGames).toBe(4);
      expect(payload.totalWinners).toBe(4);
      expect(payload.bestRank).toBe(2);
      expect(payload.rankCounts).toEqual({
        rank1: 0,
        rank2: 1,
        rank3: 0,
        rank4: 2,
        rank5: 1,
      });
      expect(payload.featuredEntries).toHaveLength(3);
      expect(payload.featuredEntries[0]).toMatchObject({
        displayName: '행***님',
        createdAtLabel: '금 14:22 생성',
        rank: 2,
        shortLabel: '베이지안',
        tier: 'PREMIUM',
      });
      // For duplicate 4th place combo, STANDARD wins priority over PERSONAL
      expect(payload.featuredEntries[1]).toMatchObject({
        displayName: '로***님',
        rank: 4,
        shortLabel: '총합 균형',
        tier: 'STANDARD',
      });
    });

    it('switches to NEAR_MISS mode when 0 winners exist and computes objective drawProfile', () => {
      const candidates: UserPredictionCandidateInput[] = [
        {
          id: 201,
          userId: 'u1',
          numbers: [3, 11, 1, 2, 5, 6], // 2 matches (3, 11)
          sourceType: 'PERSONAL',
          tier: 'PERSONAL',
          createdAt: new Date('2026-12-05T04:00:00Z'),
        },
        {
          id: 202,
          userId: 'u2',
          numbers: [3, 1, 2, 5, 6, 8], // 1 match (3)
          sourceType: 'ALGORITHM',
          algorithmType: 'MCMC_PREMIUM',
          tier: 'PREMIUM',
          createdAt: new Date('2026-12-05T05:00:00Z'),
        },
      ];

      const payload = service.buildPayload({
        episode: 1200,
        winningNumbers: [3, 4, 11, 19, 25, 42], // missing 30s, 1 consecutive pair (3-4)
        bonusNumber: 7,
        prevWinningNumbers: [3, 11, 20, 31, 35, 44],
        candidates,
        nicknameByUserId: new Map([['u1', '아차유저']]),
      });

      expect(payload.mode).toBe('NEAR_MISS');
      expect(payload.totalWinners).toBe(0);
      expect(payload.nearMissCount).toBe(1);
      expect(payload.featuredEntries).toHaveLength(1);
      expect(payload.featuredEntries[0].displayName).toBe('아***님');
      expect(payload.featuredEntries[0].shortLabel).toBe('직접 조합');
      expect(payload.drawProfile.missingDecades).toEqual(['30번대']);
      expect(payload.drawProfile.consecutivePairs).toBe(1);
      expect(payload.drawProfile.carryOverCount).toBe(2);
    });

    it('handles zero candidates safely without throwing', () => {
      const payload = service.buildPayload({
        episode: 1200,
        winningNumbers,
        bonusNumber,
        candidates: [],
        nicknameByUserId: new Map(),
      });

      expect(payload.mode).toBe('NEAR_MISS');
      expect(payload.totalGeneratedGames).toBe(0);
      expect(payload.featuredEntries).toEqual([]);
    });
  });
});
