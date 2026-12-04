import { RedisService } from './redis.service';

describe('RedisService.validateMasterKey OTP Rate Limit', () => {
  let service: RedisService;
  let store: Map<string, string>;
  let mockRedis: any;

  beforeEach(() => {
    store = new Map();
    mockRedis = {
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      set: jest.fn(async (key: string, val: string) => {
        store.set(key, val);
        return 'OK';
      }),
      del: jest.fn(async (key: string) => {
        store.delete(key);
        return 1;
      }),
      incr: jest.fn(async (key: string) => {
        const next = Number(store.get(key) || '0') + 1;
        store.set(key, String(next));
        return next;
      }),
      expire: jest.fn(async () => 1),
    };

    service = Object.create(RedisService.prototype);
    (service as any).redisClient = mockRedis;
  });

  it('locks out an IP after 5 consecutive invalid OTP attempts when enforceRateLimit is true', async () => {
    for (let i = 0; i < 5; i++) {
      const ok = await service.validateMasterKey('000000', {
        ip: '9.9.9.9',
        enforceRateLimit: true,
      });
      expect(ok).toBe(false);
    }

    expect(mockRedis.expire).toHaveBeenCalledWith(
      'manager:otp:fail:9.9.9.9',
      900,
    );
    expect(store.get('manager:otp:fail:9.9.9.9')).toBe('5');

    // 6th attempt is rejected immediately without even incrementing again
    const locked = await service.validateMasterKey('123456', {
      ip: '9.9.9.9',
      enforceRateLimit: true,
    });
    expect(locked).toBe(false);
    expect(mockRedis.incr).toHaveBeenCalledTimes(5);
  });

  it('does not record OTP failures on background guard checks (enforceRateLimit omitted)', async () => {
    for (let i = 0; i < 6; i++) {
      const ok = await service.validateMasterKey('000000', { ip: '8.8.8.8' });
      expect(ok).toBe(false);
    }
    expect(mockRedis.incr).not.toHaveBeenCalled();
  });
});
