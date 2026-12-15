import { BoardController } from './board.controller';
import { prisma } from '../../../libs/prisma';
import { BoardCategory } from '../../../generated/prisma/client';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    post: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      groupBy: jest.fn(),
    },
    $executeRaw: jest.fn(),
  },
}));

describe('BoardController - View Count & Sorting', () => {
  let controller: BoardController;
  let mockRequestParser: {
    getUserId: jest.Mock;
    getIpOrThrow: jest.Mock;
    getHeaders: jest.Mock;
    getMasterKey: jest.Mock;
  };
  let mockLottoOcrService: {
    analyzeLottoImage: jest.Mock;
  };
  let mockRedisService: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
    setNx: jest.Mock;
    validateMasterKey: jest.Mock;
  };
  let mockPostArchiveLinkService: {
    resolveNewArchiveSnapshots: jest.Mock;
    buildUpdateDiff: jest.Mock;
    enrichWithMatchResults: jest.Mock;
  };

  const samplePost = {
    id: 42,
    userId: 'author-user-id',
    category: BoardCategory.FREE,
    title: 'Sample Post',
    content: 'Hello world',
    viewCount: 10,
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-11-30T00:00:00Z'),
    user: { id: 'author-user-id', nickname: 'Author', avatarUrl: null },
    _count: { likes: 2, comments: 1 },
    attachments: [],
    comments: [],
    likes: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockRequestParser = {
      getUserId: jest.fn().mockReturnValue(undefined),
      getIpOrThrow: jest.fn().mockReturnValue('203.0.113.55'),
      getHeaders: jest.fn().mockReturnValue({
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      }),
      getMasterKey: jest.fn().mockReturnValue(undefined),
    };

    mockLottoOcrService = {
      analyzeLottoImage: jest.fn(),
    };

    mockRedisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
      setNx: jest.fn().mockResolvedValue(true),
      validateMasterKey: jest.fn().mockResolvedValue(false),
    };

    mockPostArchiveLinkService = {
      resolveNewArchiveSnapshots: jest.fn().mockResolvedValue([]),
      buildUpdateDiff: jest
        .fn()
        .mockResolvedValue({ deleteIds: [], createSnapshots: [] }),
      enrichWithMatchResults: jest.fn().mockResolvedValue([]),
    };

    controller = new BoardController(
      mockRequestParser as any,
      mockLottoOcrService as any,
      mockRedisService as any,
      mockPostArchiveLinkService as any,
    );
  });

  describe('getPost view count increment', () => {
    it('increments viewCount via $executeRaw and returns viewCount + 1 on first view by a logged-in non-author user', async () => {
      mockRequestParser.getUserId.mockReturnValue('viewer-user-99');
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });
      mockRedisService.setNx.mockResolvedValue(true);

      const res = await controller.getPost('42');

      expect(mockRedisService.setNx).toHaveBeenCalledWith(
        'board:post:view:42:user:viewer-user-99',
        '1',
        86400,
      );
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(res.data.viewCount).toBe(11);
    });

    it('increments viewCount using client IP key when viewer is an anonymous guest', async () => {
      mockRequestParser.getUserId.mockReturnValue(undefined);
      mockRequestParser.getIpOrThrow.mockReturnValue('198.51.100.7');
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });
      mockRedisService.setNx.mockResolvedValue(true);

      const res = await controller.getPost('42');

      expect(mockRedisService.setNx).toHaveBeenCalledWith(
        'board:post:view:42:ip:198.51.100.7',
        '1',
        86400,
      );
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(res.data.viewCount).toBe(11);
    });

    it('does NOT increment viewCount when Redis setNx returns false (duplicate view within 24h)', async () => {
      mockRequestParser.getUserId.mockReturnValue('viewer-user-99');
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });
      mockRedisService.setNx.mockResolvedValue(false);

      const res = await controller.getPost('42');

      expect(mockRedisService.setNx).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(res.data.viewCount).toBe(10);
    });

    it('does NOT call setNx or increment viewCount when viewer is the post author', async () => {
      mockRequestParser.getUserId.mockReturnValue('author-user-id');
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });

      const res = await controller.getPost('42');

      expect(mockRedisService.setNx).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(res.data.viewCount).toBe(10);
    });

    it('does NOT increment viewCount when request has prefetch headers or bot User-Agent', async () => {
      mockRequestParser.getUserId.mockReturnValue(undefined);
      mockRequestParser.getHeaders.mockReturnValue({
        purpose: 'prefetch',
        'user-agent': 'Mozilla/5.0',
      });
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });

      const res1 = await controller.getPost('42');
      expect(mockRedisService.setNx).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(res1.data.viewCount).toBe(10);

      mockRequestParser.getHeaders.mockReturnValue({
        'user-agent': 'kakaotalk-scrap/1.0',
      });
      const res2 = await controller.getPost('42');
      expect(mockRedisService.setNx).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(res2.data.viewCount).toBe(10);
    });

    it('fails safe and returns post normally even if Redis throws an error', async () => {
      mockRequestParser.getUserId.mockReturnValue('viewer-user-99');
      (prisma.post.findUnique as jest.Mock).mockResolvedValue({
        ...samplePost,
      });
      mockRedisService.setNx.mockRejectedValue(
        new Error('Redis connection down'),
      );

      const res = await controller.getPost('42');

      expect(res.success).toBe(true);
      expect(res.data.id).toBe(42);
      expect(res.data.viewCount).toBe(10);
    });
  });

  describe('getPosts sorting by views', () => {
    it('orders by [{ viewCount: "desc" }, { createdAt: "desc" }] when sort is "views"', async () => {
      (prisma.post.findMany as jest.Mock).mockResolvedValue([samplePost]);
      (prisma.post.count as jest.Mock).mockResolvedValue(1);

      await controller.getPosts(BoardCategory.FREE, 'views' as any);

      expect(prisma.post.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ viewCount: 'desc' }, { createdAt: 'desc' }],
        }),
      );
    });
  });

  describe('analyzeLotto and verificationType separation', () => {
    it('returns verificationType ONLINE_OCR from analyzeLotto when not duplicated', async () => {
      mockLottoOcrService.analyzeLottoImage.mockResolvedValue({
        episode: 1150,
        rank: 5,
        lottoIdentifier: 'online:1150:abc123',
        verificationType: 'ONLINE_OCR',
      });
      (prisma.post.findUnique as jest.Mock).mockResolvedValue(null);

      const res = await controller.analyzeLotto(
        'https://hactto.com/hactto/v1/attachments/online.png',
      );

      expect(res.success).toBe(true);
      expect(res.data).toEqual({
        episode: 1150,
        rank: 5,
        lottoIdentifier: 'online:1150:abc123',
        verificationType: 'ONLINE_OCR',
      });
    });
  });

  describe('getPosts filtering & archivePreview', () => {
    it('omits category filter when category is ALL, applies isAi when aiOnly is true, and parses archivePreview', async () => {
      (prisma.post.findMany as jest.Mock).mockResolvedValue([
        {
          ...samplePost,
          id: 101,
          isAi: true,
          archiveLinks: [{ episode: 1254, numbers: '3,11,19,27,34,42' }],
        },
      ]);
      (prisma.post.count as jest.Mock).mockResolvedValue(1);

      const res = await controller.getPosts(
        'ALL' as any,
        'latest',
        undefined,
        undefined,
        undefined,
        undefined,
        '1',
        '15',
        'true',
      );

      expect(prisma.post.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isDeleted: false,
            isBlocked: false,
            isAi: true,
          }),
          include: expect.objectContaining({
            archiveLinks: {
              take: 1,
              orderBy: { id: 'asc' },
              select: { episode: true, numbers: true },
            },
          }),
        }),
      );
      const findManyArg = (prisma.post.findMany as jest.Mock).mock.calls[0][0];
      expect(findManyArg.where.category).toBeUndefined();
      expect(res.data[0].archivePreview).toEqual({
        episode: 1254,
        numbers: [3, 11, 19, 27, 34, 42],
      });
    });

    it('returns archivePreview as null when post has no archiveLinks', async () => {
      (prisma.post.findMany as jest.Mock).mockResolvedValue([
        { ...samplePost, archiveLinks: [] },
      ]);
      (prisma.post.count as jest.Mock).mockResolvedValue(1);

      const res = await controller.getPosts(BoardCategory.FREE, 'latest');

      expect(res.data[0].archivePreview).toBeNull();
    });
  });

  describe('getHighlights', () => {
    it('returns cached highlights from Redis on cache hit', async () => {
      const cached = {
        hotPosts: [{ id: 1, title: 'Hot' }],
        latestAiPosts: [{ id: 2, title: 'AI' }],
        recentWinnings: [{ id: 3, title: 'Win', lottoRank: 3 }],
        categoryCounts: { ALL: 10, FREE: 4, KNOWHOW: 4, WINNING: 2 },
      };
      mockRedisService.get.mockResolvedValue(JSON.stringify(cached));

      const res = await controller.getHighlights();

      expect(res).toEqual({ success: true, data: cached });
      expect(prisma.post.findMany).not.toHaveBeenCalled();
    });

    it('queries Prisma and caches result in Redis for 60s on cache miss', async () => {
      mockRedisService.get.mockResolvedValue(null);
      (prisma.post.findMany as jest.Mock)
        .mockResolvedValueOnce([{ ...samplePost, id: 10 }])
        .mockResolvedValueOnce([{ ...samplePost, id: 11, isAi: true }])
        .mockResolvedValueOnce([
          {
            ...samplePost,
            id: 12,
            category: BoardCategory.WINNING,
            lottoRank: 4,
          },
        ]);
      (prisma.post.groupBy as jest.Mock).mockResolvedValue([
        { category: BoardCategory.FREE, _count: { _all: 5 } },
        { category: BoardCategory.KNOWHOW, _count: { _all: 7 } },
        { category: BoardCategory.WINNING, _count: { _all: 3 } },
      ]);

      const res = await controller.getHighlights();

      expect(res.success).toBe(true);
      expect(res.data.categoryCounts).toEqual({
        ALL: 15,
        FREE: 5,
        KNOWHOW: 7,
        WINNING: 3,
      });
      expect(mockRedisService.set).toHaveBeenCalledWith(
        'board:highlights:v1',
        expect.any(String),
        60,
      );
    });
  });
});
