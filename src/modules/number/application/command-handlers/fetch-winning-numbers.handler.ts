import {
  CommandBus,
  CommandHandler,
  EventPublisher,
  ICommandHandler,
} from '@nestjs/cqrs';
import { FetchWinningNumbersCommand } from '../commands/fetch-winning-numbers.command';
import { Inject, Logger } from '@nestjs/common';
import {
  IWinningNumberRepository,
  WINNING_NUMBER_REPOSITORY_TOKEN,
} from '../../domain/ports/winning-number.port';
import {
  ExternalLotteryData,
  IWinningNumberFetcher,
  WINNING_NUMBER_FETCHER_TOKEN,
} from '../../domain/ports/winning-number-fetcher.port';
import { DomainWinningNumber } from '../../domain/aggregates/winning-number.entity';
import { WinningNumberDrawer } from '../../domain/services/winning-number-drawer';
import { RedisService } from '../../../../helpers/redis/application/redis.service';
import { AnalyzeCommand } from '../../../lottery-analysis/application/commands/analyze.command';

@CommandHandler(FetchWinningNumbersCommand)
export class FetchWinningNumbersHandler implements ICommandHandler<FetchWinningNumbersCommand> {
  private readonly logger = new Logger(FetchWinningNumbersHandler.name);

  constructor(
    @Inject(WINNING_NUMBER_FETCHER_TOKEN)
    private readonly winningNumberFetcher: IWinningNumberFetcher,
    @Inject(WINNING_NUMBER_REPOSITORY_TOKEN)
    private readonly winningNumberRepository: IWinningNumberRepository,
    private readonly redisService: RedisService,
    private readonly publisher: EventPublisher,
    private readonly commandBus: CommandBus,
  ) {}

  async execute(command: FetchWinningNumbersCommand): Promise<void> {
    const lastestEpisode = command.latestEpisode;
    const dataMap = new Map<number, ExternalLotteryData>();

    // From the 1st episode to the nearest multiple of 10 to the most recent episode.
    for (let i = 11; i < lastestEpisode; i = i + 10) {
      const list = await this.winningNumberFetcher.fetchByEpisode(i);
      for (const data of list) {
        dataMap.set(data.episode, data);
      }
    }

    // The last 10 episodes, excluding the most recent one.
    const list = await this.winningNumberFetcher.fetchByEpisode(lastestEpisode);
    for (const data of list) {
      dataMap.set(data.episode, data);
    }

    const dataList = Array.from(dataMap.values());

    for (const data of dataList) {
      const winningNumber = new DomainWinningNumber(
        data.episode,
        data.numbers,
        true,
        data.prizeInfo ?? null,
      );
      await this.winningNumberRepository.upsert(winningNumber);
      await this.redisService.del(`winning-number:episode:${data.episode}`);
    }

    const drawnEventCommitted = await this.fetchRecentOne();

    await this.redisService.del('winning-number:all');
    await this.redisService.del('winning-number:latest');
    await this.redisService.del('lottery-ball:statuses:all:v2');
    for (let b = 1; b <= 45; b++) {
      await this.redisService.del(`lottery-ball:status:v3:${b}:latest`);
    }

    // Automatically trigger full analysis (STANDARD + PREMIUM) after fetching recent winning numbers
    if (!drawnEventCommitted) {
      this.logger.debug(
        'Triggering automatic algorithm analysis after winning number synchronization...',
      );
      void this.commandBus.execute(new AnalyzeCommand()).catch((err) => {
        this.logger.error(
          `Automatic analysis after winning number fetch failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }
  }

  private async fetchRecentOne(): Promise<boolean> {
    const data = await this.winningNumberFetcher.fetchRecentOne();
    const winningNumber = this.publisher.mergeObjectContext(
      await this.winningNumberRepository.findByEpisode(data.episode),
    );
    if (!winningNumber.isDrawn) {
      winningNumber.draw(data.numbers, data.prizeInfo ?? null);
      await this.winningNumberRepository.upsert(winningNumber);
      await this.winningNumberRepository.upsert(
        WinningNumberDrawer.drawPlaceholder(data.episode + 1),
      );

      winningNumber.commit();
      return true;
    }

    if (data.prizeInfo && !winningNumber.prizeInfo) {
      winningNumber.updatePrizeInfo(data.prizeInfo);
      await this.winningNumberRepository.upsert(winningNumber);
    }

    // Ensure next episode placeholder exists even when latest episode was already upserted
    await this.winningNumberRepository.upsert(
      WinningNumberDrawer.drawPlaceholder(data.episode + 1),
    );
    return false;
  }
}
