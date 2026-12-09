import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AdminSiteControlService } from '../../modules/manager/application/admin-site-control.service';
import { RedisService } from '../../helpers/redis/application/redis.service';

@Injectable()
export class SiteControlGuard implements CanActivate {
  constructor(
    private readonly siteControlService: AdminSiteControlService,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  private extractMasterKey(request: {
    headers?: Record<string, string | string[] | undefined>;
    query?: Record<string, unknown>;
  }): string | null {
    const headerMk = request.headers?.['x-master-key'];
    if (typeof headerMk === 'string' && headerMk.trim()) {
      return headerMk.trim();
    }
    const queryMk = request.query?.mk;
    if (typeof queryMk === 'string' && queryMk.trim()) {
      return queryMk.trim();
    }
    const auth = request.headers?.authorization;
    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      const token = auth.slice(7).trim();
      if (token) return token;
    }
    return null;
  }

  private extractClientIp(request: {
    headers?: Record<string, string | string[] | undefined>;
    ip?: string;
    socket?: { remoteAddress?: string };
  }): string {
    const rawIp =
      request.ip ||
      (Array.isArray(request.headers?.['x-forwarded-for'])
        ? request.headers?.['x-forwarded-for'][0]
        : request.headers?.['x-forwarded-for']) ||
      request.socket?.remoteAddress ||
      'unknown';

    return String(rawIp)
      .split(',')[0]
      .trim()
      .replace(/^::ffff:/, '');
  }

  private isAdminOrBypassPath(
    path: string,
    query?: Record<string, unknown>,
  ): boolean {
    if (path.includes('/check-ip') && Boolean(query?.mk)) {
      return true;
    }
    return (
      path.includes('/manager/') ||
      path.endsWith('/manager') ||
      path.includes('/admin/') ||
      path.includes('/site-status') ||
      path === '/status' ||
      path === '/hactto/v1/status' ||
      path.includes('/auth/verify-admin') ||
      path.includes('/auth/admin')
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    // Emergency env kill-switch to prevent total lockout
    if (process.env.ADMIN_EMERGENCY_BYPASS === 'true') {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      path?: string;
      url?: string;
      ip?: string;
      query?: Record<string, unknown>;
      headers?: Record<string, string | string[] | undefined>;
      socket?: { remoteAddress?: string };
    }>();

    const path = request.path || request.url || '';
    const clientIp = this.extractClientIp(request);
    const isAdminPath = this.isAdminOrBypassPath(path, request.query);

    // Lockout & admin UX guardrail: admin/status paths bypass rate limit, IP block, and maintenance
    if (isAdminPath) {
      return true;
    }

    // Authenticated admin session (master key) bypasses rate limit, IP block, and maintenance on all endpoints
    if (this.redisService) {
      const masterKey = this.extractMasterKey(request);
      if (masterKey) {
        try {
          const isValidAdmin = await this.redisService.validateMasterKey(
            masterKey,
            { ip: clientIp },
          );
          if (isValidAdmin) {
            return true;
          }
        } catch {
          // Fall through to normal enforcement
        }
      }
    }

    const snapshot = await this.siteControlService.getSnapshot();

    // 1. Dynamic Rate Limit (non-admin traffic only)
    const rl = await this.siteControlService.checkRateLimit(
      clientIp,
      path,
      false,
    );
    if (!rl.allowed) {
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
          retryAfterSec: rl.resetSec,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // 2. Dynamic IP Block
    const blocked = snapshot.blockedIps.get(clientIp);
    if (blocked) {
      const isExpired =
        blocked.expiresAt &&
        new Date(blocked.expiresAt).getTime() <= Date.now();
      if (!isExpired) {
        throw new ForbiddenException({
          code: 'IP_BLOCKED',
          message: '접근이 제한된 IP입니다.',
          reason: blocked.reason,
          expiresAt: blocked.expiresAt,
        });
      }
    }

    // 3. Maintenance Mode
    if (snapshot.maintenance.enabled) {
      throw new ServiceUnavailableException({
        code: 'MAINTENANCE',
        message: snapshot.maintenance.message,
        endsAt: snapshot.maintenance.endsAt,
      });
    }

    return true;
  }
}
