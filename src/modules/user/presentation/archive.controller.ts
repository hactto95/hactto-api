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
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { ArchiveService } from '../application/archive.service';
import {
  AddItemsToFolderDto,
  ArchiveItemType,
  CreateArchiveFolderDto,
  SyncItemFoldersDto,
  UpdateArchiveFolderDto,
  UpdateItemAliasDto,
} from './dtos/requests/archive-requests.dto';

@ApiTags('- Archive')
@Controller('archive')
@UseGuards(JwtAuthGuard)
export class ArchiveController {
  constructor(private readonly archiveService: ArchiveService) {}

  private extractUserId(req: any): string {
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }
    return userId;
  }

  @ApiOperation({ summary: '통합 아카이브(폴더 + 예측/분석 목록) 조회' })
  @ResponseMessage('success.read')
  @Get()
  async getArchive(@Req() req: any) {
    return this.archiveService.getArchive(this.extractUserId(req));
  }

  @ApiOperation({ summary: '보관함 자동 채점 및 누적 당첨 성과 요약 조회' })
  @ResponseMessage('success.read')
  @Get('summary')
  async getArchiveSummary(@Req() req: any) {
    return this.archiveService.getArchiveSummary(this.extractUserId(req));
  }

  @ApiOperation({ summary: '아카이브 항목 상세 분석 지연 조회' })
  @ResponseMessage('success.read')
  @Get('items/:itemType/:id/detail')
  async getItemDetail(
    @Req() req: any,
    @Param('itemType') itemType: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (itemType !== 'ALGORITHM' && itemType !== 'PERSONAL') {
      throw new BadRequestException('유효하지 않은 항목 유형입니다.');
    }
    return this.archiveService.getItemDetail(
      this.extractUserId(req),
      itemType as ArchiveItemType,
      id,
    );
  }

  @ApiOperation({ summary: '아카이브 항목 별칭(ALIAS) 수정' })
  @ResponseMessage('success.update')
  @Patch('items/alias')
  async updateItemAlias(@Req() req: any, @Body() dto: UpdateItemAliasDto) {
    return this.archiveService.updateItemAlias(
      this.extractUserId(req),
      dto.itemType,
      dto.itemId,
      dto.alias,
    );
  }

  @ApiOperation({ summary: '아카이브 항목의 소속 폴더 M:N 동기화' })
  @ResponseMessage('success.update')
  @Put('items/folders')
  async syncItemFolders(@Req() req: any, @Body() dto: SyncItemFoldersDto) {
    return this.archiveService.syncItemFolders(
      this.extractUserId(req),
      dto.itemType,
      dto.itemId,
      dto.folderIds,
    );
  }

  @ApiOperation({ summary: '개인 분석 항목 단건 삭제' })
  @ResponseMessage('success.delete')
  @Delete('items/PERSONAL/:id')
  async deletePersonalItem(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.archiveService.deletePersonalItem(this.extractUserId(req), id);
    return { deleted: true };
  }

  @ApiOperation({
    summary: 'QR 스캔 로또 번호를 분석(HON 소모) 없이 보관함에 무료 저장',
  })
  @ResponseMessage('success.create')
  @Post('import-scanned')
  async importScanned(
    @Req() req: any,
    @Body()
    body: {
      episode?: number | null;
      games?: number[][];
      folderId?: number | null;
    },
  ) {
    return this.archiveService.importScannedGames(
      this.extractUserId(req),
      body?.episode ?? null,
      body?.games ?? [],
      body?.folderId ?? null,
    );
  }

  @ApiOperation({ summary: '커스텀 폴더 생성 (N-depth 하위 폴더 지원)' })
  @ResponseMessage('success.create')
  @Post('folders')
  async createFolder(@Req() req: any, @Body() dto: CreateArchiveFolderDto) {
    return this.archiveService.createFolder(
      this.extractUserId(req),
      dto.name,
      dto.color,
      dto.parentId ?? null,
    );
  }

  @ApiOperation({ summary: '커스텀 폴더 수정' })
  @ResponseMessage('success.update')
  @Patch('folders/:folderId')
  async updateFolder(
    @Req() req: any,
    @Param('folderId', ParseIntPipe) folderId: number,
    @Body() dto: UpdateArchiveFolderDto,
  ) {
    return this.archiveService.updateFolder(
      this.extractUserId(req),
      folderId,
      dto,
    );
  }

  @ApiOperation({ summary: '커스텀 폴더 삭제' })
  @ResponseMessage('success.delete')
  @Delete('folders/:folderId')
  async deleteFolder(
    @Req() req: any,
    @Param('folderId', ParseIntPipe) folderId: number,
  ) {
    await this.archiveService.deleteFolder(this.extractUserId(req), folderId);
    return { deleted: true };
  }

  @ApiOperation({ summary: 'D&D: 항목들을 특정 커스텀 폴더에 추가 (M:N)' })
  @ResponseMessage('success.create')
  @Post('folders/:folderId/items')
  async addItemsToFolder(
    @Req() req: any,
    @Param('folderId', ParseIntPipe) folderId: number,
    @Body() dto: AddItemsToFolderDto,
  ) {
    return this.archiveService.addItemsToFolder(
      this.extractUserId(req),
      folderId,
      dto.items,
    );
  }
}
