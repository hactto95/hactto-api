import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { YoutubeShortsController } from './presentation/youtube-shorts.controller';
import { GoogleTtsService } from './infrastructure/services/google-tts.service';
import { GithubActionsDispatcherService } from './infrastructure/services/github-actions-dispatcher.service';
import { KmaWeatherService } from './infrastructure/services/kma-weather.service';
import { GenerateShortsJobHandler } from './application/command-handlers/generate-shorts-job.handler';

@Module({
  imports: [CqrsModule],
  controllers: [YoutubeShortsController],
  providers: [
    GoogleTtsService,
    GithubActionsDispatcherService,
    KmaWeatherService,
    GenerateShortsJobHandler,
  ],
  exports: [
    GoogleTtsService,
    GithubActionsDispatcherService,
    KmaWeatherService,
    GenerateShortsJobHandler,
  ],
})
export class YoutubeShortsModule {}
