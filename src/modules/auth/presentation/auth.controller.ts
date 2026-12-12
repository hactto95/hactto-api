import {
  Controller,
  Post,
  Body,
  Query,
  Get,
  HttpCode,
  HttpStatus,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from '../application/auth.service';
import {
  GuestTrialFeature,
  GuestTrialService,
} from '../../../common/services/guest-trial.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly guestTrialService: GuestTrialService,
  ) {}

  @Post('send-verification')
  @HttpCode(HttpStatus.OK)
  async sendVerification(@Body('email') email: string) {
    const result = await this.authService.sendVerificationEmail(email);
    return {
      success: true,
      isRestore: result.isRestore,
      message: result.isRestore
        ? '복원 안내 메일이 발송되었습니다.'
        : '인증 메일이 발송되었습니다.',
    };
  }

  @Get('verify-signup')
  async verifySignupToken(@Query('token') token: string) {
    return this.authService.verifySignupToken(token);
  }

  private extractClientIp(req: any): string {
    const ip =
      req?.headers?.['x-forwarded-for'] ||
      req?.ip ||
      req?.connection?.remoteAddress ||
      req?.socket?.remoteAddress ||
      '0.0.0.0';
    const raw = Array.isArray(ip) ? ip[0] : String(ip).split(',')[0].trim();
    return (
      raw
        .replace(/^IP:\s*/i, '')
        .replace(/^::ffff:/, '')
        .trim() || '0.0.0.0'
    );
  }

  @Post('guest-trial')
  @HttpCode(HttpStatus.OK)
  async issueGuestTrialToken(
    @Req() req: any,
    @Body('feature') feature: GuestTrialFeature,
  ) {
    if (feature !== 'generate' && feature !== 'analyze') {
      throw new BadRequestException('지원하지 않는 체험 기능입니다.');
    }
    const clientIp = this.extractClientIp(req);
    const result = await this.guestTrialService.issueToken(clientIp, feature);
    return {
      success: true,
      data: result,
    };
  }

  @Post('signup')
  async signup(@Req() req: any, @Body() body: any) {
    const { email, nickname, password } = body;
    const clientIp = this.extractClientIp(req);
    return this.authService.signup(email, nickname, password, clientIp);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Req() req: any, @Body() body: any) {
    const { email, password } = body;
    const clientIp = this.extractClientIp(req);
    return this.authService.login(email, password, clientIp);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: any, @Body('refreshToken') refreshToken: string) {
    const clientIp = this.extractClientIp(req);
    return this.authService.refresh(refreshToken, clientIp);
  }

  @Post('withdraw/send-link')
  @HttpCode(HttpStatus.OK)
  async sendWithdrawalLink(@Body('userId') userId: string) {
    // Should be from AuthGuard
    await this.authService.sendWithdrawalLink(userId);
    return { success: true };
  }

  @Post('withdraw/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmWithdrawal(@Body('token') token: string) {
    await this.authService.withdraw(token);
    return { success: true };
  }

  @Post('restore/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmRestore(@Body('token') token: string) {
    await this.authService.verifyRestoreToken(token);
    return { success: true };
  }

  @Post('reset-password/send-link')
  @HttpCode(HttpStatus.OK)
  async sendPasswordResetLink(@Body('email') email: string) {
    await this.authService.sendPasswordResetLink(email);
    return { success: true };
  }

  @Post('reset-password/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmPasswordReset(@Body() body: any) {
    const { token, password } = body;
    await this.authService.resetPassword(token, password);
    return { success: true };
  }
}
