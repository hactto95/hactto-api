import { UnauthorizedException } from '@nestjs/common';
import { GuestTrialService } from './guest-trial.service';

describe('GuestTrialService', () => {
  let store: Map<string, string>;
  let mockRedis: { get: jest.Mock; set: jest.Mock; del: jest.Mock };
  let service: GuestTrialService;

  beforeEach(() => {
    store = new Map<string, string>();
    mockRedis = {
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      set: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
      }),
      del: jest.fn(async (key: string) => {
        store.delete(key);
      }),
    };
    service = new GuestTrialService(mockRedis as any);
  });

  it('allows repeated guest trial usage and re-issuance without 1-time limit', async () => {
    const issued = await service.issueToken('127.0.0.1', 'generate');
    expect(issued.alreadyUsed).toBe(false);
    expect(issued.token).toBeTruthy();

    await expect(
      service.consumeTokenOrThrow(issued.token!, 'generate'),
    ).resolves.toBeUndefined();

    // Repeated reuse must succeed
    await expect(
      service.consumeTokenOrThrow(issued.token!, 'generate'),
    ).resolves.toBeUndefined();

    // Direct call without token must also succeed
    await expect(
      service.consumeTokenOrThrow(undefined, 'generate'),
    ).resolves.toBeUndefined();

    // Re-issuance for same IP & feature must still succeed
    const second = await service.issueToken('127.0.0.1', 'generate');
    expect(second.alreadyUsed).toBe(false);
    expect(second.token).toBeTruthy();
  });

  it('rejects token when feature mismatches', async () => {
    const issued = await service.issueToken('10.0.0.2', 'analyze');
    await expect(
      service.consumeTokenOrThrow(issued.token!, 'generate'),
    ).rejects.toThrow(UnauthorizedException);
  });
});
