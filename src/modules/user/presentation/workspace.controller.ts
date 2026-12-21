import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { WorkspaceService } from '../application/workspace.service';
import { BacktestService } from '../application/backtest.service';
import { AchievementService } from '../application/achievement.service';
import {
  BacktestSimulateDto,
  CreatePortfolioItemDto,
  EquipBadgeDto,
  ReorderPortfolioItemsDto,
  UpdatePortfolioItemDto,
  UpdateWeeklyBudgetDto,
} from './dtos/requests/workspace-requests.dto';

function extractUserId(req: any): string {
  const userId = req.user?.sub || req.user?.id;
  if (!userId) {
    throw new BadRequestException('User ID가 필요합니다.');
  }
  return userId;
}

@ApiTags('- Workspace')
@Controller('workspace')
@UseGuards(JwtAuthGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @ApiOperation({ summary: '홈 대시보드 개인화 주간 요약 조회' })
  @ResponseMessage('success.read')
  @Get('dashboard-summary')
  async getDashboardSummary(@Req() req: any) {
    return this.workspaceService.getDashboardSummary(extractUserId(req));
  }

  @ApiOperation({ summary: '이번 주 내 조합 포트폴리오 조회' })
  @ResponseMessage('success.read')
  @Get('portfolio')
  async getPortfolio(@Req() req: any, @Query('episode') episode?: string) {
    const parsed = episode ? Number(episode) : undefined;
    if (parsed !== undefined && (!Number.isInteger(parsed) || parsed < 1)) {
      throw new BadRequestException('유효한 회차 번호를 입력해 주세요.');
    }
    return this.workspaceService.getPortfolio(extractUserId(req), parsed);
  }

  @ApiOperation({ summary: '이번 주 내 조합 포트폴리오 항목 추가' })
  @ResponseMessage('success.create')
  @Post('portfolio')
  async addPortfolioItem(@Req() req: any, @Body() dto: CreatePortfolioItemDto) {
    return this.workspaceService.addPortfolioItem(extractUserId(req), dto);
  }

  @ApiOperation({
    summary: '포트폴리오 항목 일괄 순서 및 구매 상태 변경 (D&D)',
  })
  @ResponseMessage('success.update')
  @Patch('portfolio/reorder')
  async reorderPortfolioItems(
    @Req() req: any,
    @Body() dto: ReorderPortfolioItemsDto,
  ) {
    return this.workspaceService.reorderPortfolioItems(
      extractUserId(req),
      dto.items,
    );
  }

  @ApiOperation({ summary: '포트폴리오 항목 수정 (구매 체크 / 메모)' })
  @ResponseMessage('success.update')
  @Patch('portfolio/:id')
  async updatePortfolioItem(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePortfolioItemDto,
  ) {
    return this.workspaceService.updatePortfolioItem(
      extractUserId(req),
      id,
      dto,
    );
  }

  @ApiOperation({ summary: '포트폴리오 항목 삭제' })
  @ResponseMessage('success.delete')
  @Delete('portfolio/:id')
  async deletePortfolioItem(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.workspaceService.deletePortfolioItem(extractUserId(req), id);
  }

  @ApiOperation({ summary: '내 당첨 복기 및 옵트인 가계부 리포트 조회' })
  @ResponseMessage('success.read')
  @Get('my-report')
  async getMyReport(@Req() req: any, @Query('range') range?: string) {
    const validRange =
      range === '10w' || range === '3m' || range === 'all' ? range : 'all';
    return this.workspaceService.getMyReport(extractUserId(req), validRange);
  }

  @ApiOperation({ summary: '주간 구매 예산 한도 설정' })
  @ResponseMessage('success.update')
  @Patch('budget')
  async updateWeeklyBudget(
    @Req() req: any,
    @Body() dto: UpdateWeeklyBudgetDto,
  ) {
    return this.workspaceService.updateWeeklyBudget(
      extractUserId(req),
      dto.weeklyBudget ?? null,
    );
  }
}

@ApiTags('- Backtest')
@Controller('backtest')
export class BacktestController {
  constructor(
    private readonly backtestService: BacktestService,
    private readonly jwtService: JwtService,
  ) {}

  private async tryExtractOptionalUserId(
    req: Request,
  ): Promise<string | undefined> {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) return undefined;
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_ACCESS_SECRET || 'fallback-access-secret',
      });
      return payload?.sub || payload?.id;
    } catch {
      return undefined;
    }
  }

  @ApiOperation({
    summary: '역대 전체 회차 백테스트 시뮬레이션 (비로그인 1회 체험 가능)',
  })
  @ResponseMessage('success.read')
  @Post('simulate')
  async simulate(@Req() req: Request, @Body() dto: BacktestSimulateDto) {
    const userId = await this.tryExtractOptionalUserId(req);
    return this.backtestService.simulate(dto.numbers, userId);
  }
}

@ApiTags('- Achievements')
@Controller('achievements')
@UseGuards(JwtAuthGuard)
export class AchievementController {
  constructor(private readonly achievementService: AchievementService) {}

  @ApiOperation({ summary: '내 업적 진행도 및 배지 도감 조회' })
  @ResponseMessage('success.read')
  @Get()
  async getAchievements(@Req() req: any) {
    return this.achievementService.getUserAchievements(extractUserId(req));
  }

  @ApiOperation({ summary: '대표 배지 장착 / 해제' })
  @ResponseMessage('success.update')
  @Patch('equip')
  async equipBadge(@Req() req: any, @Body() dto: EquipBadgeDto) {
    return this.achievementService.equipBadge(
      extractUserId(req),
      dto.achievementKey ?? null,
    );
  }
}
