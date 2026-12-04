import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { PublishAiQuantAnalysisCommand } from '../commands/publish-ai-quant-analysis.command';
import {
  GeminiRetryExhaustedError,
  GeminiService,
} from '../../../../common/services/gemini.service';
import { SlackNotifierService } from '../../../../common/services/slack-notifier.service';
import { prisma } from '../../../../libs/prisma';
import { BoardCategory } from '../../../../generated/prisma/client';
import {
  AI_ANALYST_USER_ID,
  ensureAiAnalystUser,
} from '../../../user/infrastructure/seeds/ai-analyst.seed';
import { AI_POST_TYPES } from '../../domain/types/ai-post-metadata.types';
import {
  QuantAnalysisCalculator,
  WinningNumberRecord,
} from '../../domain/services/quant-analysis-calculator.service';

@CommandHandler(PublishAiQuantAnalysisCommand)
export class PublishAiQuantAnalysisHandler implements ICommandHandler<PublishAiQuantAnalysisCommand> {
  private readonly logger = new Logger(PublishAiQuantAnalysisHandler.name);

  constructor(
    private readonly geminiService: GeminiService,
    private readonly slackNotifierService: SlackNotifierService,
  ) {}

  async execute(command: PublishAiQuantAnalysisCommand): Promise<{
    success: boolean;
    postId?: number;
    skipped?: boolean;
    round?: number;
    title?: string;
  }> {
    let targetRound = command.round || 0;

    try {
      // 1. 대상 회차 결정 (지정 회차 또는 최신 추첨 완료 회차)
      const latest = command.round
        ? await prisma.winningNumber.findUnique({
            where: { episode: command.round },
          })
        : await prisma.winningNumber.findFirst({
            where: { isDrawn: true },
            orderBy: { episode: 'desc' },
          });

      if (!latest) {
        this.logger.warn(
          command.round
            ? `제 ${command.round}회차 당첨 번호를 찾을 수 없습니다.`
            : '최신 당첨 번호를 찾을 수 없습니다.',
        );
        return { success: false };
      }

      targetRound = latest.episode;

      // 2. 멱등성 검사: (lottoRound, KNOWHOW, isAi, aiPostType='QUANT_ANALYSIS')
      const existing = await prisma.post.findFirst({
        where: {
          lottoRound: targetRound,
          category: BoardCategory.KNOWHOW,
          isAi: true,
          aiPostType: AI_POST_TYPES.QUANT_ANALYSIS,
          isDeleted: false,
        },
      });

      if (existing && !command.force) {
        this.logger.log(
          `제 ${targetRound}회차 AI 정량 분석 리포트가 이미 존재합니다 (Post ID: ${existing.id}). 스킵합니다.`,
        );
        return {
          success: true,
          postId: existing.id,
          skipped: true,
          round: targetRound,
          title: existing.title,
        };
      }

      // 3. AI 분석관 계정 보장
      await ensureAiAnalystUser();

      // 4. 1회~targetRound 전체 당첨번호 및 분석 데이터 조회
      const allWinnings = await prisma.winningNumber.findMany({
        where: { episode: { lte: targetRound }, isDrawn: true },
        orderBy: { episode: 'asc' },
        include: {
          winningNumberAnalysis: {
            include: { analysis: true },
          },
        },
      });

      if (allWinnings.length === 0) {
        return { success: false };
      }

      const records: WinningNumberRecord[] = allWinnings.map((w) => {
        const a = w.winningNumberAnalysis?.analysis;
        const sortedNums = [
          w.lt1WnNo,
          w.lt2WnNo,
          w.lt3WnNo,
          w.lt4WnNo,
          w.lt5WnNo,
          w.lt6WnNo,
        ].sort((x, y) => x - y);
        let consecutiveCount = 0;
        for (let i = 1; i < sortedNums.length; i++) {
          if (sortedNums[i] - sortedNums[i - 1] === 1) consecutiveCount += 1;
        }
        return {
          episode: w.episode,
          numbers: sortedNums,
          bonusNumber: w.ltBnsWnNo,
          analysis: a
            ? {
                ac: a.ac,
                sum: a.sum,
                odd: a.odd,
                even: a.even,
                high: a.high,
                low: a.low,
                sumLastDigits: a.sumLastDigits,
                consecutive: consecutiveCount,
                cnt0s: a.cnt0s,
                cnt10s: a.cnt10s,
                cnt20s: a.cnt20s,
                cnt30s: a.cnt30s,
                cnt40s: a.cnt40s,
              }
            : null,
        };
      });

      // 5. TypeScript 결정론적 정량 지표 & 다음 회차 예측 계산
      const quantMetadata = QuantAnalysisCalculator.calculate(records);

      // 6. Gemini 3.8 정량 해설 생성 (최대 3회 재시도)
      const { title, content } = await this.geminiService.generateQuantAnalysis(
        quantMetadata,
        { modelOverride: command.modelOverride },
      );

      // 7. DB 게시글 저장
      const serializedMeta = JSON.stringify(quantMetadata);
      let post;
      if (existing) {
        post = await prisma.post.update({
          where: { id: existing.id },
          data: {
            title,
            content,
            isAi: true,
            isAdmin: true,
            category: BoardCategory.KNOWHOW,
            aiPostType: AI_POST_TYPES.QUANT_ANALYSIS,
            aiMetadata: serializedMeta,
          },
        });
        this.logger.log(
          `제 ${targetRound}회차 기존 AI 정량 분석 리포트가 업데이트되었습니다 (Post ID: ${post.id})`,
        );
      } else {
        post = await prisma.post.create({
          data: {
            userId: AI_ANALYST_USER_ID,
            category: BoardCategory.KNOWHOW,
            title,
            content,
            lottoRound: targetRound,
            isAdmin: true,
            isAi: true,
            aiPostType: AI_POST_TYPES.QUANT_ANALYSIS,
            aiMetadata: serializedMeta,
          },
        });
        this.logger.log(
          `제 ${targetRound}회차 AI 정량 분석 리포트가 발행되었습니다 (Post ID: ${post.id})`,
        );
      }

      // 8. 슬랙 알림 발송
      await this.slackNotifierService.notifyAiPostPublished({
        round: targetRound,
        title: post.title,
        postId: post.id,
        postType: AI_POST_TYPES.QUANT_ANALYSIS,
      });

      return {
        success: true,
        postId: post.id,
        round: targetRound,
        title: post.title,
      };
    } catch (error: any) {
      this.logger.error('AI 정량 분석 리포트 발행 중 오류 발생:', error);
      const isExhausted = error instanceof GeminiRetryExhaustedError;
      await this.slackNotifierService.notifyAiPostFailed(
        targetRound,
        error?.message || String(error),
        {
          postType: AI_POST_TYPES.QUANT_ANALYSIS,
          model: isExhausted ? error.model : undefined,
          attempts: isExhausted ? error.attempts : undefined,
        },
      );
      throw error;
    }
  }
}
