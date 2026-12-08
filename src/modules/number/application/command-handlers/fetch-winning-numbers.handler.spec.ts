import { CommandBus, EventPublisher } from '@nestjs/cqrs';
import { FetchWinningNumbersHandler } from './fetch-winning-numbers.handler';
import { FetchWinningNumbersCommand } from '../commands/fetch-winning-numbers.command';
import { DomainWinningNumber } from '../../domain/aggregates/winning-number.entity';
import { AnalyzeCommand } from '../../../lottery-analysis/application/commands/analyze.command';

describe('FetchWinningNumbersHandler', () => {
  const createMocks = (recentIsDrawn: boolean) => {
    const winningNumberFetcher = {
      fetchByEpisode: jest
        .fn()
        .mockResolvedValue([{ episode: 1200, numbers: [1, 2, 3, 4, 5, 6, 7] }]),
      fetchRecentOne: jest.fn().mockResolvedValue({
        episode: 1200,
        numbers: [1, 2, 3, 4, 5, 6, 7],
      }),
    };
    const recentEntity = new DomainWinningNumber(
      1200,
      recentIsDrawn ? [1, 2, 3, 4, 5, 6, 7] : [0, 0, 0, 0, 0, 0, 0],
      recentIsDrawn,
    );
    const commitSpy = jest.spyOn(recentEntity, 'commit').mockImplementation();

    const winningNumberRepository = {
      upsert: jest.fn().mockResolvedValue(undefined),
      findByEpisode: jest.fn().mockResolvedValue(recentEntity),
    };
    const redisService = {
      del: jest.fn().mockResolvedValue(undefined),
    };
    const publisher = {
      mergeObjectContext: jest.fn((obj) => obj),
    } as unknown as EventPublisher;
    const commandBus = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as CommandBus;

    const handler = new FetchWinningNumbersHandler(
      winningNumberFetcher as any,
      winningNumberRepository as any,
      redisService as any,
      publisher,
      commandBus,
    );

    return {
      handler,
      winningNumberRepository,
      redisService,
      commandBus,
      commitSpy,
    };
  };

  it('automatically triggers AnalyzeCommand when latest episode was already upserted during batch fetch', async () => {
    const { handler, commandBus, commitSpy, redisService } = createMocks(true);

    await handler.execute(new FetchWinningNumbersCommand(1200));

    expect(commitSpy).not.toHaveBeenCalled();
    expect(commandBus.execute).toHaveBeenCalledTimes(1);
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(AnalyzeCommand));
    expect(redisService.del).toHaveBeenCalledWith(
      'lottery-ball:statuses:all:v2',
    );
  });

  it('relies on WinningNumberDrawnEvent without duplicate AnalyzeCommand when fetchRecentOne draws a new episode', async () => {
    const { handler, commandBus, commitSpy } = createMocks(false);

    await handler.execute(new FetchWinningNumbersCommand(1200));

    expect(commitSpy).toHaveBeenCalledTimes(1);
    expect(commandBus.execute).not.toHaveBeenCalled();
  });
});
