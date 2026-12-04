import { RedisService } from '../application/redis.service';
import { Controller, Delete, Get, Logger, Query } from '@nestjs/common';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { RedisManager } from '../../../common/decorators/redis-manager.decorator';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequestParser } from '../../../common/utils/request-parser';
import { HonService } from '../../../modules/user/application/hon.service';

@ApiTags('- Redis')
@Controller()
export class RedisController {
  private readonly logger = new Logger(RedisController.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly requestParser: RequestParser,
    private readonly honService: HonService,
  ) {}

  @ApiOperation({ summary: 'Generate master key' })
  @Get('gk')
  @ResponseMessage('success.generate')
  async generateMasterKey(): Promise<string> {
    return await this.redisService.generateMasterKey();
  }

  @ApiOperation({ summary: 'Reset current redis database' })
  @RedisManager()
  @Delete('redis')
  @ResponseMessage('success.reset.redis')
  async resetCurrentDatabase(): Promise<void> {
    await this.redisService.reset();
  }

  @ApiOperation({ summary: 'Check if current IP is allowed' })
  @Get('check-ip')
  @ResponseMessage('success.check.ip')
  async checkIp(@Query('mk') queryMk?: string): Promise<{
    allowed: boolean;
    pending: boolean;
    ip: string;
    userId: string;
    hon?: any | null;
    subscription?: any | null;
  }> {
    let ip = '';
    try {
      ip = this.requestParser.getIpOrThrow();
    } catch {
      return { allowed: false, pending: false, ip: 'unknown', userId: '' };
    }

    const userId = this.requestParser.getUserId() || '';

    const hon = userId ? await this.honService.getHon(userId) : null;
    const subscription = userId
      ? await this.honService.getSubscription(userId)
      : null;

    if (queryMk) {
      const rawUa = this.requestParser.getHeaders?.('user-agent');
      const userAgent = Array.isArray(rawUa)
        ? rawUa[0]
        : (rawUa as string | undefined);
      const isValidMasterKey = await this.redisService.validateMasterKey(
        queryMk,
        {
          ip,
          userId: userId || undefined,
          userAgent,
          enforceRateLimit: true,
        },
      );
      return {
        allowed: isValidMasterKey,
        pending: false,
        ip,
        userId,
        hon,
        subscription,
      };
    }

    return { allowed: true, pending: false, ip, userId, hon, subscription };
  }
}
