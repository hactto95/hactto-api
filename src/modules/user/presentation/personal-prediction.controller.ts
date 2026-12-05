import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { QueryBus } from '@nestjs/cqrs';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { GetPersonalPredictionHistoryQuery } from '../application/queries/get-personal-prediction-history.query';

@ApiTags('- Personal Prediction')
@Controller('personal-predictions')
export class PersonalPredictionController {
  constructor(private readonly queryBus: QueryBus) {}

  @ApiOperation({ summary: '개인 예측 당첨이력 조회' })
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('success.read')
  @Get('history')
  async getHistory(@Req() req: any): Promise<any[]> {
    const userId = req.user?.sub || req.user?.id;
    const query = new GetPersonalPredictionHistoryQuery(userId);
    return this.queryBus.execute(query);
  }
}
