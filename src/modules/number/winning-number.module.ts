import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { WinningNumberController } from './presentation/winning-number.controller';
import { HttpModule } from '@nestjs/axios';
import { WINNING_NUMBER_REPOSITORY_TOKEN } from './domain/ports/winning-number.port';
import { InfraWinningNumberRepository } from './infrastructure/adapters/infra-winning-number.repository';
import { WINNING_NUMBER_FETCHER_TOKEN } from './domain/ports/winning-number-fetcher.port';
import { DhlotteryWinningNumberFetcher } from './infrastructure/adapters/dhlottery-winning-number.fetcher';
import { CommandHandlers, QueryHandlers, EventHandlers } from './application';
import { WinningShopRankingService } from './application/services/winning-shop-ranking.service';

@Module({
  imports: [
    CqrsModule,
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 3,
    }),
  ],
  controllers: [WinningNumberController],
  providers: [
    {
      provide: WINNING_NUMBER_REPOSITORY_TOKEN,
      useClass: InfraWinningNumberRepository,
    },
    {
      provide: WINNING_NUMBER_FETCHER_TOKEN,
      useClass: DhlotteryWinningNumberFetcher,
    },
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
    WinningShopRankingService,
  ],
  exports: [
    WINNING_NUMBER_REPOSITORY_TOKEN,
    CqrsModule,
    WinningShopRankingService,
  ],
})
export class WinningNumberModule {}
