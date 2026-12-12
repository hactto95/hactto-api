import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { AnalyzePersonalPredictionRequestDto } from './dtos/requests/analyze-personal-prediction-request.dto';
import {
  NormalPersonalAnalysisResult,
  PersonalAnalysisAutoSaveService,
} from '../application/personal-analysis-autosave.service';
import { LottoOcrService } from '../application/lotto-ocr.service';
import { GuestTrialService } from '../../../common/services/guest-trial.service';

@ApiTags('- Personal Analysis')
@Controller('personal-analysis')
export class PersonalAnalysisController {
  constructor(
    private readonly autoSaveService: PersonalAnalysisAutoSaveService,
    private readonly lottoOcrService: LottoOcrService,
    private readonly guestTrialService: GuestTrialService,
  ) {}

  @ApiOperation({
    summary: 'Scan Donghaeng Lottery ticket QR image to extract games',
  })
  @ResponseMessage('success.read')
  @Post('scan-ticket')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async scanTicket(
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ episode: number | null; games: number[][] }> {
    if (!file || !file.buffer) {
      throw new BadRequestException('로또 용지 이미지 파일을 업로드해 주세요.');
    }
    return this.lottoOcrService.scanTicketBuffer(file.buffer);
  }

  @ApiOperation({
    summary: 'Analyze personal prediction (one-time guest trial without login)',
  })
  @ResponseMessage('success.alanyze')
  @Post('trial')
  async analyzeTrial(
    @Body() dto: AnalyzePersonalPredictionRequestDto,
    @Headers('x-guest-trial-token') trialToken?: string,
  ): Promise<NormalPersonalAnalysisResult> {
    await this.guestTrialService.consumeTokenOrThrow(trialToken, 'analyze');
    return this.autoSaveService.analyzeTrial(dto.prediction);
  }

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
