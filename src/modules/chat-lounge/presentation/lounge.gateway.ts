import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Namespace, Server, Socket } from 'socket.io';
import { prisma } from '../../../libs/prisma';
import { ChatMessageService } from '../application/chat-message.service';
import { LoungeRedisService } from '../infrastructure/lounge-redis.service';

interface JwtPayload {
  sub: string;
  [key: string]: unknown;
}

interface RoomActionPayload {
  roomId: string;
}

interface SendMessageSocketPayload {
  roomId: string;
  content: string;
  messageType?: 'TEXT' | 'LOTTO_SHARE';
  metadata?: Record<string, unknown>;
}

interface DeleteMessageSocketPayload {
  messageId: string;
}

@Injectable()
@WebSocketGateway({
  namespace: '/lounge',
  cors: {
    origin: '*',
  },
})
export class LoungeGateway
  implements
    OnModuleInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  @WebSocketServer()
  server: Server | Namespace;

  private readonly logger = new Logger(LoungeGateway.name);
  private readonly socketRooms = new Map<string, Set<string>>();
  private readonly userSockets = new Map<string, Set<string>>();
  private readonly presenceTimers = new Map<string, NodeJS.Timeout>();
  private static readonly PRESENCE_DEBOUNCE_MS = 300;

  constructor(
    private readonly jwtService: JwtService,
    private readonly loungeRedis: LoungeRedisService,
    private readonly chatMessageService: ChatMessageService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.loungeRedis.clearAllRoomOnlineCounts();
  }

  onModuleDestroy(): void {
    for (const timer of this.presenceTimers.values()) {
      clearTimeout(timer);
    }
    this.presenceTimers.clear();
    void this.loungeRedis.clearAllRoomOnlineCounts();
  }

  async handleConnection(client: Socket): Promise<void> {
    const authToken =
      typeof client.handshake.auth?.token === 'string'
        ? client.handshake.auth.token
        : undefined;
    const headerAuth =
      typeof client.handshake.headers?.authorization === 'string'
        ? client.handshake.headers.authorization
        : undefined;
    const rawToken = authToken || headerAuth;
    const token = rawToken?.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      this.logger.debug(`Anonymous lounge client connected: ${client.id}`);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET || 'fallback-access-secret',
      });
      (client.data as { user?: JwtPayload }).user = payload;
      let sockets = this.userSockets.get(payload.sub);
      if (!sockets) {
        sockets = new Set<string>();
        this.userSockets.set(payload.sub, sockets);
      }
      sockets.add(client.id);
      this.logger.debug(
        `Authenticated lounge client connected: ${payload.sub} (${client.id})`,
      );
    } catch {
      this.logger.warn(
        `Invalid JWT on lounge socket connection: ${client.id} (continuing as read-only)`,
      );
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const userId = (client.data as { user?: JwtPayload })?.user?.sub;
    if (userId) {
      const sockets = this.userSockets.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        }
      }
    }

    const rooms = this.socketRooms.get(client.id);
    this.socketRooms.delete(client.id);

    if (!rooms || rooms.size === 0) {
      return;
    }

    for (const roomId of rooms) {
      await this.loungeRedis.removeRoomMember(roomId, client.id);
      this.schedulePresenceEmit(roomId);
    }
  }

  @SubscribeMessage('room:join')
  async handleRoomJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionPayload,
  ): Promise<
    | { ok: true; roomId: string; onlineCount: number }
    | { ok: false; error: string }
  > {
    const roomId = payload?.roomId;
    if (!roomId || typeof roomId !== 'string') {
      return { ok: false, error: '채팅방 ID가 필요합니다.' };
    }

    const userId = (client.data as { user?: JwtPayload })?.user?.sub;
    if (userId) {
      const now = new Date();
      const activeBan = await prisma.chatUserSanction.findFirst({
        where: {
          userId,
          type: 'BAN',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });
      if (activeBan) {
        return {
          ok: false,
          error: '라운지 이용 정지 상태에서는 채팅방에 입장할 수 없습니다.',
        };
      }
    }

    const room = await prisma.chatRoom.findUnique({
      where: { id: roomId },
      select: { id: true, isActive: true },
    });

    if (!room || !room.isActive) {
      return { ok: false, error: '유효하지 않거나 비활성화된 채팅방입니다.' };
    }

    await client.join(roomId);

    let joined = this.socketRooms.get(client.id);
    if (!joined) {
      joined = new Set<string>();
      this.socketRooms.set(client.id, joined);
    }
    joined.add(roomId);

    const onlineCount = await this.loungeRedis.addRoomMember(roomId, client.id);
    this.schedulePresenceEmit(roomId);

    return { ok: true, roomId, onlineCount };
  }

  @SubscribeMessage('room:leave')
  async handleRoomLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionPayload,
  ): Promise<
    | { ok: true; roomId: string; onlineCount: number }
    | { ok: false; error: string }
  > {
    const roomId = payload?.roomId;
    if (!roomId || typeof roomId !== 'string') {
      return { ok: false, error: '채팅방 ID가 필요합니다.' };
    }

    await client.leave(roomId);

    const joined = this.socketRooms.get(client.id);
    if (joined) {
      joined.delete(roomId);
      if (joined.size === 0) {
        this.socketRooms.delete(client.id);
      }
    }

    const onlineCount = await this.loungeRedis.removeRoomMember(
      roomId,
      client.id,
    );
    this.schedulePresenceEmit(roomId);

    return { ok: true, roomId, onlineCount };
  }

  @SubscribeMessage('message:send')
  async handleMessageSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessageSocketPayload,
  ) {
    const user = (client.data as { user?: JwtPayload }).user;
    if (!user?.sub) {
      return { ok: false, error: '로그인이 필요합니다.' };
    }

    try {
      const message = await this.chatMessageService.sendMessage({
        roomId: payload.roomId,
        userId: user.sub,
        content: payload.content,
        messageType: payload.messageType,
        metadata: payload.metadata,
      });

      this.server?.to(payload.roomId).emit('message:new', message);
      return { ok: true, message };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : '메시지 전송에 실패했습니다.',
      };
    }
  }

  @SubscribeMessage('message:delete')
  async handleMessageDelete(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DeleteMessageSocketPayload,
  ) {
    const user = (client.data as { user?: JwtPayload }).user;
    if (!user?.sub) {
      return { ok: false, error: '로그인이 필요합니다.' };
    }

    try {
      const deleted = await this.chatMessageService.deleteMessage(
        payload.messageId,
        user.sub,
      );
      this.emitMessageDeleted(deleted.roomId, deleted.id);
      return { ok: true, messageId: deleted.id, roomId: deleted.roomId };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : '메시지 삭제에 실패했습니다.',
      };
    }
  }

  emitUserSanction(
    userId: string,
    sanction: {
      id: string;
      type: string;
      reason: string;
      targetMessageContent?: string | null;
      targetMessageContents?: string[];
      expiresAt: string | null;
      createdAt: string;
    } | null,
  ): void {
    const socketIds = this.userSockets.get(userId);
    if (!socketIds || socketIds.size === 0 || !this.server) {
      return;
    }
    for (const socketId of socketIds) {
      this.server.to(socketId).emit('sanction:updated', sanction);
    }
  }

  emitAiSummary(roomId: string, payload: unknown): void {
    this.server?.to(roomId).emit('ai:summary', payload);
  }

  emitGlobalBriefing(payload: unknown): void {
    this.server?.emit('ai:global-briefing', payload);
  }

  emitMessageBlinded(roomId: string, messageId: string): void {
    this.server?.to(roomId).emit('message:blinded', { roomId, messageId });
  }

  emitMessageDeleted(roomId: string, messageId: string): void {
    this.server?.to(roomId).emit('message:deleted', { roomId, messageId });
  }

  getTotalOnlineCount(): number {
    const serverAny = this.server as unknown as {
      sockets?: Map<string, Socket> | { sockets?: Map<string, Socket> };
    };

    if (serverAny?.sockets instanceof Map) {
      return serverAny.sockets.size;
    }
    if (serverAny?.sockets?.sockets instanceof Map) {
      return serverAny.sockets.sockets.size;
    }
    return this.socketRooms.size;
  }

  private schedulePresenceEmit(roomId: string): void {
    const existing = this.presenceTimers.get(roomId);
    if (existing) {
      clearTimeout(existing);
    }

    const timer = setTimeout(() => {
      this.presenceTimers.delete(roomId);
      this.loungeRedis
        .getRoomOnlineCount(roomId)
        .then((onlineCount) => {
          this.server?.emit('room:presence', { roomId, onlineCount });
        })
        .catch(() => {});
    }, LoungeGateway.PRESENCE_DEBOUNCE_MS);

    this.presenceTimers.set(roomId, timer);
  }
}
