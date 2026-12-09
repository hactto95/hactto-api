import {
  Controller,
  Get,
  Logger,
  NotFoundException,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Admin } from '../../../common/decorators/admin.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { ReliabilityAverageResponseDto } from './dtos/responses/reliability-average-response.dto';
import { ReliabilityLeaderboardResponseDto } from './dtos/responses/reliability-leaderboard-response.dto';
import { AlgorithmOverviewResponseDto } from './dtos/responses/algorithm-overview-response.dto';
import { LatestBestPredictionResponseDto } from './dtos/responses/latest-best-prediction-response.dto';
import { UpcomingPredictionCountsResponseDto } from './dtos/responses/upcoming-prediction-counts-response.dto';
import { AlgorithmReliabilityHistoryResponseDto } from './dtos/responses/algorithm-reliability-history-response.dto';
import { plainToInstance } from 'class-transformer';
import { AnalyzeCommand } from '../application/commands/analyze.command';
import { GetAverageReliabilityQuery } from '../application/queries/get-average-reliability.query';
import { GetAverageReliabilitiesQuery } from '../application/queries/get-average-reliabilities.query';
import { GetAnalysisOverviewQuery } from '../application/queries/get-analysis-overview.query';
import { GetLatestBestPredictionQuery } from '../application/queries/get-latest-best-prediction.query';
import { GetUpcomingPredictionCountsQuery } from '../application/queries/get-upcoming-prediction-counts.query';
import { GetAlgorithmReliabilityHistoryQuery } from '../application/queries/get-algorithm-reliability-history.query';
import { GetEpisodeBestPredictionQuery } from '../application/queries/get-episode-best-prediction.query';
import {
  WeatherPatternsResponse,
  WeatherPatternService,
} from '../application/services/weather-pattern.service';

@ApiTags('- Analysis')
@Controller('Analysis')
export class AnalysisController {
  private readonly logger = new Logger(AnalysisController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly weatherPatternService: WeatherPatternService,
  ) {}

  @ApiOperation({
    summary: 'Get draw-day weather & season lottery number pattern insights',
  })
  @ResponseMessage('success.read')
  @Get('weather-patterns')
  async getWeatherPatterns(): Promise<WeatherPatternsResponse> {
    return this.weatherPatternService.getWeatherPatterns();
  }

  @ApiOperation({
    summary: 'Analyze the reliability of the algorithm (STANDARD + PREMIUM)',
  })
  @Admin()
  @ResponseMessage('success.analyze')
  @Post('analyze')
  analyze(): void {
    const command = new AnalyzeCommand();
    void this.commandBus.execute(command).catch((err) => {
      this.logger.error(
        `Background algorithm analysis failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    });
  }

  @ApiOperation({
    summary: 'Get the average reliability of the algorithm',
  })
  @ApiOkResponse({ type: ReliabilityAverageResponseDto })
  @ApiQuery({
    name: 'algorithm',
    required: false,
    description: '알고리즘 타입',
  })
  @ResponseMessage('success.read')
  @Get('average')
  async getAverage(
    @Query('algorithm')
    algorithm?: string,
  ): Promise<ReliabilityAverageResponseDto> {
    const query = new GetAverageReliabilityQuery(algorithm);
    const result: number = await this.queryBus.execute(query);
    return plainToInstance(ReliabilityAverageResponseDto, {
      type: algorithm,
      average: result,
    });
  }

  @ApiOperation({
    summary: 'Get the average reliability leaderboard of all algorithms',
  })
  @ApiOkResponse({ type: [ReliabilityLeaderboardResponseDto] })
  @ResponseMessage('success.read')
  @Get('averages')
  async getAverages(): Promise<ReliabilityLeaderboardResponseDto[]> {
    const query = new GetAverageReliabilitiesQuery();
    const results: any[] = await this.queryBus.execute(query);
    return plainToInstance(ReliabilityLeaderboardResponseDto, results);
  }

  @ApiOperation({
    summary:
      'Get comprehensive quant overview metrics for all algorithms (avg, recent avg, momentum, stdDev, highScoreRate, sparkline)',
  })
  @ApiOkResponse({ type: [AlgorithmOverviewResponseDto] })
  @ResponseMessage('success.read')
  @Get('overview')
  async getOverview(): Promise<AlgorithmOverviewResponseDto[]> {
    const query = new GetAnalysisOverviewQuery();
    const results: any[] = await this.queryBus.execute(query);
    return plainToInstance(AlgorithmOverviewResponseDto, results);
  }

  @ApiOperation({
    summary:
      'Get the highest reliability prediction from the latest drawn round',
  })
  @ApiOkResponse({ type: LatestBestPredictionResponseDto })
  @ResponseMessage('success.read')
  @Get('latest-best')
  async getLatestBest(): Promise<LatestBestPredictionResponseDto | null> {
    const query = new GetLatestBestPredictionQuery();
    const result = await this.queryBus.execute(query);
    return plainToInstance(LatestBestPredictionResponseDto, result);
  }

  @ApiOperation({
    summary:
      'Get counts of generated predictions for the upcoming episode by algorithm',
  })
  @ApiOkResponse({ type: [UpcomingPredictionCountsResponseDto] })
  @ResponseMessage('success.read')
  @Get('upcoming-counts')
  async getUpcomingCounts(): Promise<UpcomingPredictionCountsResponseDto[]> {
    const query = new GetUpcomingPredictionCountsQuery();
    const results: any[] = await this.queryBus.execute(query);
    return plainToInstance(UpcomingPredictionCountsResponseDto, results);
  }

  @ApiOperation({
    summary: 'Get the historical average reliability scores of an algorithm',
  })
  @ApiOkResponse({ type: [AlgorithmReliabilityHistoryResponseDto] })
  @ApiQuery({
    name: 'algorithm',
    required: true,
    description: '알고리즘 타입',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: '조회할 최근 회차 수 (기본값 20, 범위 5~100)',
  })
  @ResponseMessage('success.read')
  @Get('history')
  async getHistory(
    @Query('algorithm')
    algorithm: string,
    @Query('limit')
    limit?: string,
  ): Promise<AlgorithmReliabilityHistoryResponseDto[]> {
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    const query = new GetAlgorithmReliabilityHistoryQuery(
      algorithm,
      Number.isNaN(parsedLimit) ? 20 : parsedLimit,
    );
    const results: any[] = await this.queryBus.execute(query);
    return plainToInstance(AlgorithmReliabilityHistoryResponseDto, results);
  }

  @ApiOperation({
    summary: 'Get the best prediction for a specific episode and algorithm',
  })
  @ResponseMessage('success.read')
  @Get('best')
  async getBest(
    @Query('episode', ParseIntPipe) episode: number,
    @Query('algorithm')
    algorithm: string,
  ): Promise<any> {
    const query = new GetEpisodeBestPredictionQuery(episode, algorithm);
    const result = await this.queryBus.execute(query);
    if (!result) {
      throw new NotFoundException(
        '해당 회차 및 알고리즘의 분석 데이터가 존재하지 않습니다.',
      );
    }
    return result;
  }
}
