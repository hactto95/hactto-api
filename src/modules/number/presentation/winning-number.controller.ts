import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { WinningNumberShowResponseDto } from './dtos/responses/winning-number-show-response.dto';
import { WinningShopShowResponseDto } from './dtos/responses/winning-shop-show-response.dto';
import { Admin } from '../../../common/decorators/admin.decorator';
import { DomainWinningNumber } from '../domain/aggregates/winning-number.entity';
import { plainToInstance } from 'class-transformer';

import { FetchWinningNumbersCommand } from '../application/commands/fetch-winning-numbers.command';
import { FetchWinningShopsCommand } from '../application/commands/fetch-winning-shops.command';
import { GetAllWinningNumbersQuery } from '../application/queries/get-all-winning-numbers.query';
import { GetLatestWinningNumberQuery } from '../application/queries/get-latest-winning-number.query';
import { GetWinningNumberByEpisodeQuery } from '../application/queries/get-winning-number-by-episode.query';
import { GetWinningShopsByEpisodeQuery } from '../application/queries/get-winning-shops-by-episode.query';
import { GetLotteryBallStatusQuery } from '../application/queries/get-lottery-ball-status.query';
import { GetAllLotteryBallStatusesQuery } from '../application/queries/get-all-lottery-ball-statuses.query';
import { LotteryBallStatus } from '../domain/aggregates/lottery-ball-status.entity';
import { LotteryBallStatusShowResponseDto } from './dtos/responses/lottery-ball-status-show-response.dto';
import {
  WinningShopRankingResponse,
  WinningShopRankingService,
} from '../application/services/winning-shop-ranking.service';

@ApiTags('- Winning Number')
@Controller('winning-numbers')
export class WinningNumberController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly winningShopRankingService: WinningShopRankingService,
  ) {}

  @ApiOperation({
    summary: 'Get all winning numbers',
  })
  @ResponseMessage('success.read')
  @Get()
  async findAll(): Promise<WinningNumberShowResponseDto[]> {
    const query = new GetAllWinningNumbersQuery();
    const winningNumbers = await this.queryBus.execute<
      GetAllWinningNumbersQuery,
      DomainWinningNumber[]
    >(query);
    return plainToInstance(WinningNumberShowResponseDto, winningNumbers);
  }

  @ApiOperation({
    summary: 'Get the latest winning number',
  })
  @ResponseMessage('success.read')
  @Get('latest')
  async findLatest(): Promise<WinningNumberShowResponseDto | null> {
    const query = new GetLatestWinningNumberQuery();
    const winningNumber = await this.queryBus.execute<
      GetLatestWinningNumberQuery,
      DomainWinningNumber | null
    >(query);
    if (!winningNumber) return null;
    else return plainToInstance(WinningNumberShowResponseDto, winningNumber);
  }

  @ApiOperation({
    summary: 'Get the status of all lottery balls (1~45)',
  })
  @ResponseMessage('success.read')
  @Get('lottery-balls')
  async getAllLotteryBallStatuses(): Promise<
    LotteryBallStatusShowResponseDto[]
  > {
    const query = new GetAllLotteryBallStatusesQuery();
    const results = await this.queryBus.execute<
      GetAllLotteryBallStatusesQuery,
      LotteryBallStatus[]
    >(query);
    return plainToInstance(LotteryBallStatusShowResponseDto, results);
  }

  @ApiOperation({
    summary: 'Get the status of a lottery ball',
  })
  @ApiParam({ name: 'ball', required: true, description: '공 번호' })
  @ResponseMessage('success.read')
  @Get('lottery-ball/:ball')
  async getLotteryBallStatus(
    @Param('ball', ParseIntPipe) ball: number,
  ): Promise<LotteryBallStatusShowResponseDto> {
    const query = new GetLotteryBallStatusQuery(ball);

    const result = await this.queryBus.execute<
      GetLotteryBallStatusQuery,
      LotteryBallStatus
    >(query);

    return plainToInstance(LotteryBallStatusShowResponseDto, result);
  }

  @ApiOperation({
    summary: 'Get cumulative top winning shops ranking with filters',
  })
  @ResponseMessage('success.read')
  @Get('shops/ranking')
  async getShopsRanking(
    @Query('region') region?: string,
    @Query('rank') rank?: string,
    @Query('purchaseType') purchaseType?: string,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ): Promise<WinningShopRankingResponse> {
    const parsedRank = rank === '1' || rank === '2' ? rank : 'ALL';
    const parsedType =
      purchaseType === '자동' ||
      purchaseType === '수동' ||
      purchaseType === '반자동'
        ? purchaseType
        : 'ALL';
    const parsedLimit = limit ? parseInt(limit, 10) : 30;

    return this.winningShopRankingService.getRanking({
      region: region || 'ALL',
      rank: parsedRank,
      purchaseType: parsedType,
      q,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : 30,
    });
  }

  @ApiOperation({
    summary: 'Get the winning number by episode',
  })
  @ApiParam({ name: 'episode', required: true, description: '회차 번호' })
  @ResponseMessage('success.read')
  @Get(':episode')
  async findByEpisode(
    @Param('episode', ParseIntPipe) episode: number,
  ): Promise<WinningNumberShowResponseDto> {
    const query = new GetWinningNumberByEpisodeQuery(episode);
    const winningNumber = await this.queryBus.execute<
      GetWinningNumberByEpisodeQuery,
      DomainWinningNumber
    >(query);
    return plainToInstance(WinningNumberShowResponseDto, winningNumber);
  }

  @ApiOperation({
    summary: 'Fetch all winning numbers from 동행복권',
  })
  @ApiQuery({
    name: 'latestEpisode',
    required: true,
    description: '최근 회차 번호',
  })
  @Admin()
  @ResponseMessage('success.fetch.all')
  @Post('fetch')
  async fetch(
    @Query('latestEpisode', ParseIntPipe) latestEpisode: number,
  ): Promise<void> {
    const command = new FetchWinningNumbersCommand(latestEpisode);
    await this.commandBus.execute(command);
  }

  @ApiOperation({
    summary: 'Get winning shops by episode',
  })
  @ApiParam({ name: 'episode', required: true, description: '회차 번호' })
  @ResponseMessage('success.read')
  @Get(':episode/shops')
  async findShopsByEpisode(
    @Param('episode', ParseIntPipe) episode: number,
  ): Promise<WinningShopShowResponseDto[]> {
    const query = new GetWinningShopsByEpisodeQuery(episode);
    const shops = await this.queryBus.execute<
      GetWinningShopsByEpisodeQuery,
      any[]
    >(query);
    return plainToInstance(WinningShopShowResponseDto, shops);
  }

  @ApiOperation({
    summary: 'Fetch and sync all missing winning shops from 동행복권',
  })
  @Admin()
  @ResponseMessage('success.fetch.all')
  @Post('shops/fetch')
  async fetchShops(): Promise<void> {
    const command = new FetchWinningShopsCommand();
    await this.commandBus.execute(command);
    await this.winningShopRankingService.invalidateCache();
  }
}
