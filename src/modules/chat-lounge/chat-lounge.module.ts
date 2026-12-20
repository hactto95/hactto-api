import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AiModeratorService } from './application/ai-moderator.service';
import { ChatArchivePurgeService } from './application/chat-archive-purge.service';
import { ChatLoungeScheduler } from './application/chat-lounge.scheduler';
import { ChatMessageService } from './application/chat-message.service';
import { ChatModerationFilterService } from './application/chat-moderation-filter.service';
import { DefaultRoomsSeedService } from './application/default-rooms.seed';
import { NumberMentionAggregatorService } from './application/number-mention-aggregator.service';
import { FallbackLlmSummarizerAdapter } from './infrastructure/fallback-llm-summarizer.adapter';
import { GeminiSummarizerAdapter } from './infrastructure/gemini-summarizer.adapter';
import { LLM_SUMMARIZER_PORT } from './infrastructure/llm-summarizer.port';
import { LoungeRedisService } from './infrastructure/lounge-redis.service';
import { OpenAiCompatibleSummarizerAdapter } from './infrastructure/openai-compatible-summarizer.adapter';
import { AdminChatLoungeController } from './presentation/admin-chat-lounge.controller';
import { ChatLoungeController } from './presentation/chat-lounge.controller';
import { LoungeGateway } from './presentation/lounge.gateway';

@Module({
  imports: [AuthModule],
  controllers: [ChatLoungeController, AdminChatLoungeController],
  providers: [
    LoungeRedisService,
    ChatModerationFilterService,
    ChatMessageService,
    NumberMentionAggregatorService,
    GeminiSummarizerAdapter,
    OpenAiCompatibleSummarizerAdapter,
    FallbackLlmSummarizerAdapter,
    {
      provide: LLM_SUMMARIZER_PORT,
      useExisting: FallbackLlmSummarizerAdapter,
    },
    LoungeGateway,
    AiModeratorService,
    ChatArchivePurgeService,
    ChatLoungeScheduler,
    DefaultRoomsSeedService,
  ],
  exports: [
    LoungeRedisService,
    ChatMessageService,
    AiModeratorService,
    ChatArchivePurgeService,
    LoungeGateway,
  ],
})
export class ChatLoungeModule {}
