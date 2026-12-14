import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { AnalyzePersonalPredictionRequestDto } from '../../user/presentation/dtos/requests/analyze-personal-prediction-request.dto';
import {
  PremiumSlipAnalysisResult,
  PremiumSlipAnalysisService,
  UltraPremiumSlipAnalysisResult,
} from '../application/services/premium-slip-analysis.service';

@ApiTags('- Personal Analysis')
@Controller('personal-analysis')
export class PremiumSlipAnalysisController {
  constructor(
    private readonly premiumSlipAnalysisService: PremiumSlipAnalysisService,
  ) {}

  @ApiOperation({
    summary:
      'Run PREMIUM lotto slip line-connection geometry & quantitative mathematical analysis',
  })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.alanyze')
  @Post('premium')
  async analyzePremiumSlip(
    @Req() req: any,
    @Body() dto: AnalyzePersonalPredictionRequestDto,
  ): Promise<PremiumSlipAnalysisResult> {
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    return this.premiumSlipAnalysisService.analyzeSlip(
      userId,
      dto.prediction,
      dto.alias,
    );
  }

  @ApiOperation({
    summary:
      'Run subscriber-only ULTRA_PREMIUM slip analysis (geometry + PMI + anomaly regime + temporal resonance)',
  })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.alanyze')
  @Post('ultra-premium')
  async analyzeUltraPremiumSlip(
    @Req() req: any,
    @Body() dto: AnalyzePersonalPredictionRequestDto,
  ): Promise<UltraPremiumSlipAnalysisResult> {
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    return this.premiumSlipAnalysisService.analyzeUltraSlip(
      userId,
      dto.prediction,
      dto.alias,
    );
  }
}
