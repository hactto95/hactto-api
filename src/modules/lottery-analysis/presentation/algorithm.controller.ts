import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Req,
  Headers,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AlgorithmResponsesDto } from './dtos/responses/algorithm-responses.dto';
import { plainToInstance } from 'class-transformer';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { GeneratePredictionResponseDto } from './dtos/responses/generate-prediction-response.dto';
import { AlgorithmHistoryResponseDto } from './dtos/responses/algorithm-history-response.dto';
import { GeneratePredictionCommand } from '../application/commands/generate-prediction.command';
import { GetPredictionHistoryQuery } from '../application/queries/get-prediction-history.query';
import { GeneratePredictionRequestDto } from './dtos/requests/generate-prediction-request.dto';

import { GetAlgorithmTypeQuery } from '../application/queries/get-algorithm-type.query';
import { RedisManager } from '../../../common/decorators/redis-manager.decorator';
import { FetchAlgorithmCommand } from '../application/commands/fetch-algorithm.command';
import { UpdateAlgorithmRequestDto } from './dtos/requests/update-algorithm-request.dto';
import { UpdateAlgorithmCommand } from '../application/commands/update-algorithm.command';
import { PremiumAccessPolicy } from '../application/services/premium-access.policy';
import { GuestTrialService } from '../../../common/services/guest-trial.service';

@ApiTags('- Algorithm')
@Controller('algorithms')
export class AlgorithmController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly premiumAccessPolicy: PremiumAccessPolicy,
    private readonly guestTrialService: GuestTrialService,
  ) {}

  @ApiOperation({
    summary: 'Get all algorithm types',
  })
  @ResponseMessage('success.read')
  @Get()
  async getAllAlgorithmTypes(): Promise<AlgorithmResponsesDto> {
    const query = new GetAlgorithmTypeQuery();
    const result = await this.queryBus.execute(query);
    return plainToInstance(AlgorithmResponsesDto, result);
  }

  @ApiOperation({
    summary:
      'Get PREMIUM algorithm access & free trial status for current user',
  })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.read')
  @Get('premium/access')
  async getPremiumAccess(@Req() req: any) {
    const userId = req.user?.sub || req.user?.id;
    return this.premiumAccessPolicy.getStatus(userId);
  }

  @ApiOperation({
    summary: 'Get prediction history for a user',
  })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.read')
  @Get('history')
  async getHistory(@Req() req: any): Promise<AlgorithmHistoryResponseDto[]> {
    const userId = req.user?.sub || req.user?.id;
    const query = new GetPredictionHistoryQuery(userId);
    const results: any[] = await this.queryBus.execute(query);
    return plainToInstance(AlgorithmHistoryResponseDto, results);
  }

  @ApiOperation({
    summary: 'Get specific algorithm type',
  })
  @ResponseMessage('success.read')
  @Get(':type')
  async getAlgorithmType(
    @Param('type') type: string,
  ): Promise<AlgorithmResponsesDto> {
    const query = new GetAlgorithmTypeQuery(type);
    const result = await this.queryBus.execute(query);
    return plainToInstance(AlgorithmResponsesDto, result);
  }

  @ApiOperation({
    summary: 'Set algorithm',
  })
  @ResponseMessage('success.save')
  @Put(':type')
  async updateAlgorithm(
    @Param('type') type: string,
    @Body() dto: UpdateAlgorithmRequestDto,
  ): Promise<AlgorithmResponsesDto> {
    const command = new UpdateAlgorithmCommand(
      type,
      dto.complexity,
      dto.name,
      dto.description,
      dto.tier,
    );
    const result = await this.commandBus.execute(command);
    return plainToInstance(AlgorithmResponsesDto, result);
  }

  @ApiOperation({
    summary: 'Save algorithm',
  })
  @RedisManager()
  @ResponseMessage('success.save')
  @Post('/fetch')
  async fetchAlgorithm(): Promise<void> {
    const command = new FetchAlgorithmCommand();
    await this.commandBus.execute(command);
  }

  @ApiOperation({
    summary: 'Generate winning number (one-time guest trial without login)',
  })
  @ApiParam({
    name: 'type',
    description: '알고리즘 타입 (STANDARD)',
  })
  @ResponseMessage('success.generate')
  @Post(':type/generate-trial')
  async generateTrialPrediction(
    @Param('type') type: string,
    @Body() dto: GeneratePredictionRequestDto,
    @Headers('x-guest-trial-token') trialToken?: string,
  ): Promise<GeneratePredictionResponseDto> {
    await this.guestTrialService.consumeTokenOrThrow(trialToken, 'generate');
    const command = new GeneratePredictionCommand(
      type,
      undefined,
      dto.weights,
      dto.oddCount,
      true,
    );
    const generated = await this.commandBus.execute(command);
    const parseMaybeJson = <T>(val: T | string): T =>
      typeof val === 'string' ? (JSON.parse(val) as T) : val;
    return plainToInstance(GeneratePredictionResponseDto, {
      numbers: generated.getNumberArray(),
      insight: generated.insight,
      analysis: generated.analysis
        ? {
            id: generated.analysis.id,
            reliability: generated.analysis.getReliability(),
            sum: generated.analysis.sum,
            cnt0s: generated.analysis.cnt0s,
            cnt10s: generated.analysis.cnt10s,
            cnt20s: generated.analysis.cnt20s,
            cnt30s: generated.analysis.cnt30s,
            cnt40s: generated.analysis.cnt40s,
            sumLastDigits: generated.analysis.sumLastDigits,
            lastDigit0: parseMaybeJson(generated.analysis.lastDigit0),
            lastDigit1: parseMaybeJson(generated.analysis.lastDigit1),
            lastDigit2: parseMaybeJson(generated.analysis.lastDigit2),
            lastDigit3: parseMaybeJson(generated.analysis.lastDigit3),
            lastDigit4: parseMaybeJson(generated.analysis.lastDigit4),
            lastDigit5: parseMaybeJson(generated.analysis.lastDigit5),
            lastDigit6: parseMaybeJson(generated.analysis.lastDigit6),
            lastDigit7: parseMaybeJson(generated.analysis.lastDigit7),
            lastDigit8: parseMaybeJson(generated.analysis.lastDigit8),
            lastDigit9: parseMaybeJson(generated.analysis.lastDigit9),
            even: generated.analysis.even,
            odd: generated.analysis.odd,
            hot: generated.analysis.hot,
            warm: generated.analysis.warm,
            cold: generated.analysis.cold,
            low: generated.analysis.low,
            high: generated.analysis.high,
            ac: generated.analysis.ac,
            consecutive: parseMaybeJson(generated.analysis.consecutive),
            temperatures: (generated.analysis as any).temperatures,
          }
        : undefined,
      chargedHon: 0,
      listPriceHon: 0,
    });
  }

  @ApiOperation({
    summary: 'Generate winning number',
  })
  @ApiParam({
    name: 'type',
    description: '알고리즘 타입',
  })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.generate')
  @Post(':type/generate')
  async generatePrediction(
    @Param('type') type: string,
    @Body() dto: GeneratePredictionRequestDto,
    @Req() req: any,
  ): Promise<GeneratePredictionResponseDto> {
    const userId = req.user?.sub || req.user?.id;
    const command = new GeneratePredictionCommand(
      type,
      userId,
      dto.weights,
      dto.oddCount,
    );
    const generated = await this.commandBus.execute(command);
    return plainToInstance(GeneratePredictionResponseDto, {
      numbers: generated.getNumberArray(),
      insight: generated.insight,
      analysis: generated.analysis
        ? {
            id: generated.analysis.id,
            reliability: generated.analysis.getReliability(),
            sum: generated.analysis.sum,
            cnt0s: generated.analysis.cnt0s,
            cnt10s: generated.analysis.cnt10s,
            cnt20s: generated.analysis.cnt20s,
            cnt30s: generated.analysis.cnt30s,
            cnt40s: generated.analysis.cnt40s,
            sumLastDigits: generated.analysis.sumLastDigits,
            lastDigit0: JSON.parse(generated.analysis.lastDigit0),
            lastDigit1: JSON.parse(generated.analysis.lastDigit1),
            lastDigit2: JSON.parse(generated.analysis.lastDigit2),
            lastDigit3: JSON.parse(generated.analysis.lastDigit3),
            lastDigit4: JSON.parse(generated.analysis.lastDigit4),
            lastDigit5: JSON.parse(generated.analysis.lastDigit5),
            lastDigit6: JSON.parse(generated.analysis.lastDigit6),
            lastDigit7: JSON.parse(generated.analysis.lastDigit7),
            lastDigit8: JSON.parse(generated.analysis.lastDigit8),
            lastDigit9: JSON.parse(generated.analysis.lastDigit9),
            even: generated.analysis.even,
            odd: generated.analysis.odd,
            hot: generated.analysis.hot,
            warm: generated.analysis.warm,
            cold: generated.analysis.cold,
            low: generated.analysis.low,
            high: generated.analysis.high,
            ac: generated.analysis.ac,
            consecutive: generated.analysis.consecutive,
            temperatures: generated.analysis.temperatures,
          }
        : undefined,
    });
  }
}
