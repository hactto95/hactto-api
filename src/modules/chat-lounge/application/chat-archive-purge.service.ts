import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { gunzipSync, gzipSync } from 'zlib';
import { Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../../libs/prisma';

export interface PurgeOldMessagesResult {
  deletedCount: number;
  cutoffDate: Date;
}

export interface CompactArchivedMessage {
  id: string;
  userId: string | null;
  senderType: string;
  messageType: string;
  content: string;
  metadata: unknown;
  round: number | null;
  isBlinded: boolean;
  createdAt: string;
}

export interface ChatLoungeStorageStats {
  totalMessages: number;
  estimatedMessageBytes: number;
  totalArchives: number;
  totalArchiveBytes: number;
  totalSummaries: number;
}

const DEFAULT_RETENTION_DAYS = 14;
const ESTIMATED_BYTES_PER_MESSAGE = 256;

@Injectable()
export class ChatArchivePurgeService {
  private readonly logger = new Logger(ChatArchivePurgeService.name);

  async purgeOldMessages(): Promise<PurgeOldMessagesResult> {
    const config = await prisma.chatLoungeConfig.findUnique({
      where: { id: 1 },
      select: { messageRetentionDays: true },
    });

    const retentionDays =
      config?.messageRetentionDays && config.messageRetentionDays > 0
        ? config.messageRetentionDays
        : DEFAULT_RETENTION_DAYS;

    const cutoffDate = new Date(
      Date.now() - retentionDays * 24 * 60 * 60 * 1000,
    );

    const result = await prisma.chatMessage.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
      },
    });

    this.logger.log(
      `Purged ${result.count} chat messages older than ${cutoffDate.toISOString()} (${retentionDays}d retention)`,
    );

    return {
      deletedCount: result.count,
      cutoffDate,
    };
  }

  async createAdminArchive(
    roomId: string,
    round: number | null,
    createdBy: string,
  ) {
    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      throw new NotFoundException('아카이브할 채팅방을 찾을 수 없습니다.');
    }

    const messages = await prisma.chatMessage.findMany({
      where: {
        roomId,
        ...(round !== null ? { round } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    const summaries = await prisma.chatAiSummary.findMany({
      where: {
        roomId,
        ...(round !== null ? { round } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    const compactMessages: CompactArchivedMessage[] = messages.map((m) => ({
      id: m.id,
      userId: m.userId,
      senderType: m.senderType,
      messageType: m.messageType,
      content: m.content,
      metadata: m.metadata,
      round: m.round,
      isBlinded: m.isBlinded,
      createdAt: m.createdAt.toISOString(),
    }));

    const compressedBuffer = gzipSync(
      Buffer.from(JSON.stringify(compactMessages), 'utf-8'),
    );
    const compressedBytes = new Uint8Array(
      compressedBuffer.buffer,
      compressedBuffer.byteOffset,
      compressedBuffer.byteLength,
    );

    const summariesSnapshot = summaries.map((s) => ({
      id: s.id,
      scope: s.scope,
      round: s.round,
      summaryDate: s.summaryDate,
      title: s.title,
      content: s.content,
      mentionedNumbers: s.mentionedNumbers,
      sourceMessageCount: s.sourceMessageCount,
      createdAt: s.createdAt.toISOString(),
    }));

    return prisma.chatRoomArchive.create({
      data: {
        roomId: room.id,
        roomTitle: room.title,
        topicTag: room.topicTag,
        round,
        messageCount: compactMessages.length,
        compressedMessages: compressedBytes,
        summariesJson: summariesSnapshot as unknown as Prisma.InputJsonValue,
        byteSize: compressedBuffer.byteLength,
        createdBy,
      },
    });
  }

  async readAdminArchive(archiveId: string) {
    const archive = await prisma.chatRoomArchive.findUnique({
      where: { id: archiveId },
    });

    if (!archive) {
      throw new NotFoundException('아카이브를 찾을 수 없습니다.');
    }

    const decompressedText = gunzipSync(
      Buffer.from(archive.compressedMessages),
    ).toString('utf-8');
    const messages = JSON.parse(decompressedText) as CompactArchivedMessage[];

    return {
      id: archive.id,
      roomId: archive.roomId,
      roomTitle: archive.roomTitle,
      topicTag: archive.topicTag,
      round: archive.round,
      messageCount: archive.messageCount,
      byteSize: archive.byteSize,
      createdBy: archive.createdBy,
      createdAt: archive.createdAt,
      messages,
      summaries: archive.summariesJson,
    };
  }

  async listAdminArchives() {
    return prisma.chatRoomArchive.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        roomId: true,
        roomTitle: true,
        topicTag: true,
        round: true,
        messageCount: true,
        byteSize: true,
        createdBy: true,
        createdAt: true,
      },
    });
  }

  async deleteAdminArchive(archiveId: string) {
    const existing = await prisma.chatRoomArchive.findUnique({
      where: { id: archiveId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('삭제할 아카이브를 찾을 수 없습니다.');
    }

    return prisma.chatRoomArchive.delete({
      where: { id: archiveId },
    });
  }

  async getStorageStats(): Promise<ChatLoungeStorageStats> {
    const [totalMessages, totalArchives, archiveSizeAgg, totalSummaries] =
      await Promise.all([
        prisma.chatMessage.count(),
        prisma.chatRoomArchive.count(),
        prisma.chatRoomArchive.aggregate({
          _sum: { byteSize: true },
        }),
        prisma.chatAiSummary.count(),
      ]);

    const totalArchiveBytes = archiveSizeAgg._sum.byteSize ?? 0;

    return {
      totalMessages,
      estimatedMessageBytes: totalMessages * ESTIMATED_BYTES_PER_MESSAGE,
      totalArchives,
      totalArchiveBytes,
      totalSummaries,
    };
  }
}
