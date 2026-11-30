import { RedisService } from './redis.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
  },
}));

describe('RedisService - resolveAdminActorLabel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('formats nickname and userId when logged-in user exists in DB', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      nickname: '소완',
    });

    const label = await RedisService.resolveAdminActorLabel({
      userId: 'user-uuid-123',
      userAgent: 'Mozilla/5.0',
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-uuid-123' },
      select: { nickname: true },
    });
    expect(label).toBe('소완 (user-uuid-123)');
  });

  it('falls back to raw userId when user is not found or DB query throws', async () => {
    (prisma.user.findUnique as jest.Mock).mockRejectedValue(
      new Error('DB error'),
    );

    const label = await RedisService.resolveAdminActorLabel({
      userId: 'user-uuid-456',
    });

    expect(label).toBe('user-uuid-456');
  });

  it('formats as 비로그인 (Manager App) when userId is absent and User-Agent is HacttoManager/CFNetwork', async () => {
    const label = await RedisService.resolveAdminActorLabel({
      userAgent: 'HacttoManager/1 CFNetwork/1496.0.7 Darwin/23.5.0',
    });

    expect(label).toBe('비로그인 (Manager App)');
  });

  it('formats as 비로그인 (Web Browser) when userId is absent and User-Agent is a browser', async () => {
    const label = await RedisService.resolveAdminActorLabel({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0',
    });

    expect(label).toBe('비로그인 (Web Browser)');
  });

  it('formats as 비로그인 when neither userId nor recognizable User-Agent is present', async () => {
    const label = await RedisService.resolveAdminActorLabel({});
    expect(label).toBe('비로그인');
  });
});
