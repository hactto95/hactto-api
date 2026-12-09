import {
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SiteControlGuard } from './site-control.guard';
import { AdminSiteControlService } from '../../modules/manager/application/admin-site-control.service';

function createMockContext(
  path: string,
  ip = '1.2.3.4',
  query: Record<string, unknown> = {},
) {
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ path, ip, query, headers: {} }),
    }),
  } as any;
}

describe('SiteControlGuard', () => {
  const originalEnv = process.env.ADMIN_EMERGENCY_BYPASS;

  afterEach(() => {
    process.env.ADMIN_EMERGENCY_BYPASS = originalEnv;
  });

  it('bypasses all checks when ADMIN_EMERGENCY_BYPASS=true', async () => {
    process.env.ADMIN_EMERGENCY_BYPASS = 'true';
    const mockService = {
      getSnapshot: jest.fn(),
      checkRateLimit: jest.fn(),
    } as unknown as AdminSiteControlService;

    const guard = new SiteControlGuard(mockService);
    await expect(
      guard.canActivate(createMockContext('/hactto/v1/prediction')),
    ).resolves.toBe(true);
    expect(mockService.getSnapshot).not.toHaveBeenCalled();
  });

  it('exempts /manager/* from maintenance mode and IP block to prevent lockout', async () => {
    process.env.ADMIN_EMERGENCY_BYPASS = 'false';
    const mockService = {
      getSnapshot: jest.fn().mockResolvedValue({
        maintenance: { enabled: true, message: '점검 중', endsAt: null },
        rateLimit: {
          enabled: true,
          windowSec: 60,
          maxRequests: 10,
          adminMaxRequests: 240,
          routeOverrides: [],
        },
        blockedIps: new Map([
          [
            '1.2.3.4',
            {
              id: 1,
              ip: '1.2.3.4',
              reason: 'test',
              expiresAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
        ]),
        loadedAt: Date.now(),
      }),
      checkRateLimit: jest.fn().mockResolvedValue({
        allowed: true,
        limit: 240,
        remaining: 239,
        resetSec: 60,
      }),
    } as unknown as AdminSiteControlService;

    const guard = new SiteControlGuard(mockService);
    await expect(
      guard.canActivate(
        createMockContext('/hactto/v1/manager/overview', '1.2.3.4'),
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        createMockContext('/hactto/v1/check-ip', '1.2.3.4', { mk: '123456' }),
      ),
    ).resolves.toBe(true);
  });

  it('blocks non-admin requests when IP is blocked', async () => {
    process.env.ADMIN_EMERGENCY_BYPASS = 'false';
    const mockService = {
      getSnapshot: jest.fn().mockResolvedValue({
        maintenance: { enabled: false, message: '', endsAt: null },
        rateLimit: {
          enabled: false,
          windowSec: 60,
          maxRequests: 120,
          adminMaxRequests: 240,
          routeOverrides: [],
        },
        blockedIps: new Map([
          [
            '9.9.9.9',
            {
              id: 1,
              ip: '9.9.9.9',
              reason: 'abuse',
              expiresAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
        ]),
        loadedAt: Date.now(),
      }),
      checkRateLimit: jest.fn().mockResolvedValue({
        allowed: true,
        limit: 120,
        remaining: 119,
        resetSec: 60,
      }),
    } as unknown as AdminSiteControlService;

    const guard = new SiteControlGuard(mockService);
    await expect(
      guard.canActivate(createMockContext('/hactto/v1/prediction', '9.9.9.9')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 503 ServiceUnavailableException when maintenance mode is enabled', async () => {
    process.env.ADMIN_EMERGENCY_BYPASS = 'false';
    const mockService = {
      getSnapshot: jest.fn().mockResolvedValue({
        maintenance: { enabled: true, message: '점검 중입니다.', endsAt: null },
        rateLimit: {
          enabled: false,
          windowSec: 60,
          maxRequests: 120,
          adminMaxRequests: 240,
          routeOverrides: [],
        },
        blockedIps: new Map(),
        loadedAt: Date.now(),
      }),
      checkRateLimit: jest.fn().mockResolvedValue({
        allowed: true,
        limit: 120,
        remaining: 119,
        resetSec: 60,
      }),
    } as unknown as AdminSiteControlService;

    const guard = new SiteControlGuard(mockService);
    await expect(
      guard.canActivate(createMockContext('/hactto/v1/prediction', '5.5.5.5')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    // /system/status health check must also return 503 during maintenance to avoid client flicker
    await expect(
      guard.canActivate(
        createMockContext('/hactto/v1/system/status', '5.5.5.5'),
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('returns 429 when rate limit is exceeded', async () => {
    process.env.ADMIN_EMERGENCY_BYPASS = 'false';
    const mockService = {
      getSnapshot: jest.fn().mockResolvedValue({
        maintenance: { enabled: false, message: '', endsAt: null },
        rateLimit: {
          enabled: true,
          windowSec: 60,
          maxRequests: 10,
          adminMaxRequests: 240,
          routeOverrides: [],
        },
        blockedIps: new Map(),
        loadedAt: Date.now(),
      }),
      checkRateLimit: jest.fn().mockResolvedValue({
        allowed: false,
        limit: 10,
        remaining: 0,
        resetSec: 60,
      }),
    } as unknown as AdminSiteControlService;

    const guard = new SiteControlGuard(mockService);
    await expect(
      guard.canActivate(createMockContext('/hactto/v1/prediction', '5.5.5.5')),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
