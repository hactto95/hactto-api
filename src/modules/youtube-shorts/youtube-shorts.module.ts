import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { YoutubeShortsController } from './presentation/youtube-shorts.controller';
import { GoogleTtsService } from './infrastructure/services/google-tts.service';
import { ShortsSettingsService } from './infrastructure/services/shorts-settings.service';
import { GithubActionsDispatcherService } from './infrastructure/services/github-actions-dispatcher.service';
import { KmaWeatherService } from './infrastructure/services/kma-weather.service';
import { EveningShortsDataService } from './domain/services/evening-shorts-data.service';
import { FridayPremiumShortsService } from './domain/services/friday-premium-shorts.service';
import { SaturdayUserWinnersService } from './domain/services/saturday-user-winners.service';
import { GenerateShortsJobHandler } from './application/command-handlers/generate-shorts-job.handler';

@Module({
  imports: [CqrsModule],
  controllers: [YoutubeShortsController],
  providers: [
    GoogleTtsService,
    ShortsSettingsService,
    GithubActionsDispatcherService,
    KmaWeatherService,
    EveningShortsDataService,
    FridayPremiumShortsService,
    SaturdayUserWinnersService,
    GenerateShortsJobHandler,
  ],
  exports: [
    GoogleTtsService,
    ShortsSettingsService,
    GithubActionsDispatcherService,
    KmaWeatherService,
    EveningShortsDataService,
    FridayPremiumShortsService,
    SaturdayUserWinnersService,
    GenerateShortsJobHandler,
  ],
})
export class YoutubeShortsModule {}
