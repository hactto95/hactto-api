import { Module } from '@nestjs/common';
import { WinningNumberModule } from './number/winning-number.module';
import { LotteryAnalysisModule } from './lottery-analysis/lottery-analysis.module';
import { UserModule } from './user/user.module';
import { ManagerModule } from './manager/manager.module';
import { AuthModule } from './auth/auth.module';
import { MailModule } from './mail/mail.module';

import { PolicyModule } from './policy/policy.module';
import { YoutubeShortsModule } from './youtube-shorts/youtube-shorts.module';
import { ChatLoungeModule } from './chat-lounge/chat-lounge.module';

@Module({
  imports: [
    WinningNumberModule,
    LotteryAnalysisModule,
    UserModule,
    ManagerModule,
    AuthModule,
    MailModule,
    PolicyModule,
    YoutubeShortsModule,
    ChatLoungeModule,
  ],
  providers: [],
  exports: [
    WinningNumberModule,
    LotteryAnalysisModule,
    UserModule,
    ManagerModule,
    PolicyModule,
    YoutubeShortsModule,
    ChatLoungeModule,
  ],
})
export class RootModule {}
