import { ChatModerationFilterService } from './chat-moderation-filter.service';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    chatLoungeConfig: {
      findUnique: jest.fn(),
    },
  },
}));

describe('ChatModerationFilterService', () => {
  let service: ChatModerationFilterService;
  let loungeRedis: jest.Mocked<
    Pick<
      LoungeRedisService,
      | 'getBannedKeywordsCache'
      | 'setBannedKeywordsCache'
      | 'deleteBannedKeywordsCache'
    >
  >;

  beforeEach(() => {
    jest.clearAllMocks();
    loungeRedis = {
      getBannedKeywordsCache: jest.fn().mockResolvedValue(null),
      setBannedKeywordsCache: jest.fn().mockResolvedValue(undefined),
      deleteBannedKeywordsCache: jest.fn().mockResolvedValue(undefined),
    };
    (prisma.chatLoungeConfig.findUnique as jest.Mock).mockResolvedValue({
      bannedKeywordsJson: [],
    });
    service = new ChatModerationFilterService(
      loungeRedis as unknown as LoungeRedisService,
    );
  });

  describe('normalizeText', () => {
    it('strips zero-width characters and collapses whitespace and separators', () => {
      expect(service.normalizeText('카\u200B 톡')).toBe('카톡');
      expect(service.normalizeText('o.p.e.n.k.a.k.a.o')).toBe('openkakao');
      expect(service.normalizeText('010.1234.5678')).toBe('01012345678');
    });
  });

  describe('validateContent', () => {
    it('allows normal lotto discussion messages including number hashtags', async () => {
      const result =
        await service.validateContent('#7 #14 이월수 좋아보이네요');
      expect(result).toEqual({ ok: true });
    });

    it('rejects empty or whitespace-only content', async () => {
      const emptyResult = await service.validateContent('   ');
      expect(emptyResult.ok).toBe(false);
      expect(emptyResult.reason).toBeDefined();
    });

    it('rejects content exceeding 500 characters', async () => {
      const longResult = await service.validateContent('가'.repeat(501));
      expect(longResult.ok).toBe(false);
      expect(longResult.reason).toBeDefined();
    });

    it.each([
      ['obfuscated KakaoTalk', '카 톡으로 연락주세요'],
      ['zero-width KakaoTalk', '카\u200B톡 문의'],
      ['dotted open.kakao', 'o.p.e.n.k.a.k.a.o.com/o/test'],
      ['phone number with hyphens', '문의는 010-1234-5678 로 주세요'],
      ['phone number with dots', '010.1234.5678 연락바람'],
      ['telegram short link', '무료 공유방 t.me/abc 들어오세요'],
      ['illegal tipster guarantee', '이번주 1등 보장 유료픽 있습니다'],
    ])('blocks %s', async (_label, message) => {
      const result = await service.validateContent(message);
      expect(result.ok).toBe(false);
      expect(result.reason).toBeDefined();
    });

    it('blocks custom dynamic banned keywords from ChatLoungeConfig and caches them', async () => {
      (prisma.chatLoungeConfig.findUnique as jest.Mock).mockResolvedValue({
        bannedKeywordsJson: ['사설토토', '무료리딩'],
      });

      const result = await service.validateContent('사.설.토.토 추천합니다');
      expect(result.ok).toBe(false);
      expect(result.reason).toBeDefined();
      expect(loungeRedis.setBannedKeywordsCache).toHaveBeenCalledWith([
        '사설토토',
        '무료리딩',
      ]);
    });

    it('uses cached banned keywords without hitting prisma when cache hits', async () => {
      loungeRedis.getBannedKeywordsCache.mockResolvedValue(['금칙어테스트']);

      const result = await service.validateContent('금칙어 테스트 중');
      expect(result.ok).toBe(false);
      expect(prisma.chatLoungeConfig.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('invalidateCache', () => {
    it('deletes the banned keywords cache in Redis', async () => {
      await service.invalidateCache();
      expect(loungeRedis.deleteBannedKeywordsCache).toHaveBeenCalledTimes(1);
    });
  });
});
