import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { AnalyzePersonalPredictionRequestDto } from './dtos/requests/analyze-personal-prediction-request.dto';
import {
  NormalPersonalAnalysisResult,
  PersonalAnalysisAutoSaveService,
} from '../application/personal-analysis-autosave.service';

@ApiTags('- Personal Analysis')
@Controller('personal-analysis')
export class PersonalAnalysisController {
  constructor(
    private readonly autoSaveService: PersonalAnalysisAutoSaveService,
  ) {}

  @ApiOperation({ summary: 'Analyze personal prediction (auto-saved)' })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.alanyze')
  @Post()
  async analyze(
    @Req() req: any,
    @Body() dto: AnalyzePersonalPredictionRequestDto,
  ): Promise<NormalPersonalAnalysisResult> {
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('User ID가 필요합니다.');
    }

    return this.autoSaveService.analyzeAndSaveNormal(
      userId,
      dto.prediction,
      dto.alias,
    );
  }
}
