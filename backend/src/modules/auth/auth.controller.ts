import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AccessTokenPayload, AuthRequest, TokenPair } from '../../common/types';
import { CreateUserDto } from '../user/dto/create-user.dto';
import { UserNoCredOtpVCode } from '../user/types/user.types';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorator/current-user.decorator';
import { Public } from './decorator/public.decorator';
import { AuthControllerDocs, AuthRoutesDocs } from './docs';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthGuard } from './guards/auth.guard';
import { GoogleGuard } from './guards/google.guard';

@AuthControllerDocs()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @AuthRoutesDocs.GoogleLogin()
  @Public()
  @Get('google/login')
  @UseGuards(GoogleGuard)
  async googleLogin(): Promise<void> {}

  @AuthRoutesDocs.GoogleCallback()
  @Public()
  @Get('google/callback')
  @UseGuards(GoogleGuard)
  async googleCallback(
    @Req() req: AuthRequest,
    @Res() res: Response,
  ): Promise<void> {
    const deviceIdFromCookie = Number(req.cookies.device_id) || null;

    const tokens = await this.authService.loginById(
      req.user.userId,
      deviceIdFromCookie,
    );

    this.setTokenCookie(res, tokens);
  }

  @AuthRoutesDocs.Register()
  @Post('register')
  async register(
    @Body() dto: CreateUserDto,
    @Req() req: Request,
    @Res() res: Response,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    const deviceIdFromCookie = Number(req.cookies.device_id) || null;

    const { tokens, deviceId } = await this.authService.register(
      dto,
      deviceIdFromCookie,
      {
        ip,
        userAgent,
      },
    );

    this.setTokenCookie(res, tokens, 201);
    this.setDeviceIdCookie(res, deviceId);
  }

  @AuthRoutesDocs.Login()
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res() res: Response,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    const deviceId = Number(req.cookies.device_id) || null;

    const { tokens, deviceId: newDeviceId } = await this.authService.login(
      dto,
      deviceId,
      {
        ip,
        userAgent,
      },
    );

    this.setTokenCookie(res, tokens);
    this.setDeviceIdCookie(res, newDeviceId);
  }

  @AuthRoutesDocs.Logout()
  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser() user: AccessTokenPayload,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ): Promise<void> {
    const refreshTokenCookie = req.cookies.refresh_token;
    const deviceId = Number(req.cookies.device_id) || null;

    if (!refreshTokenCookie)
      throw new UnauthorizedException('Refresh token is missing');

    await this.authService.logout(refreshTokenCookie, user.userId, deviceId);

    this.clearTokenCookie(res);
  }

  @AuthRoutesDocs.LogoutAll()
  @Post('logout-all')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @CurrentUser() { userId }: AccessTokenPayload,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.authService.logoutAll(userId);
    this.clearTokenCookie(res);
  }

  @AuthRoutesDocs.Verify()
  @Post('verify/:verificationCode')
  @HttpCode(HttpStatus.OK)
  async verify(
    @Param('verificationCode', ParseUUIDPipe) verificationCode: string,
  ): Promise<UserNoCredOtpVCode> {
    return this.authService.verifyUser(verificationCode);
  }

  @AuthRoutesDocs.Refresh()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: AuthRequest, @Res() res: Response): Promise<void> {
    const refreshTokenCookie = req.cookies.refresh_token;
    const deviceIdCookie = Number(req.cookies.device_id) || null;

    if (!refreshTokenCookie)
      throw new UnauthorizedException('Refresh token is missing');

    const tokens = await this.authService.refresh(
      refreshTokenCookie,
      deviceIdCookie,
    );

    this.setTokenCookie(res, tokens);
  }

  @AuthRoutesDocs.ResendVerificationMail()
  @Post('resend-verification-email')
  @UseGuards(AuthGuard, ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  async resendVerificationMail(@CurrentUser() user: AccessTokenPayload) {
    return this.authService.resendVerificationMail(user);
  }

  @AuthRoutesDocs.SendOTPMail()
  @Post('send-otp-email')
  @UseGuards(AuthGuard, ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  async sendOtpMail(@CurrentUser() user: AccessTokenPayload) {
    await this.authService.sendOtp(user.userId);
    return { message: 'If email exists, OTP sent' };
  }

  @AuthRoutesDocs.ResetPassword()
  @Post('reset-password')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: ResetPasswordDto,
  ) {
    await this.authService.resetPassword(user.userId, dto);
    return { message: 'Password reseted' };
  }

  private setTokenCookie(
    res: Response,
    tokens: TokenPair,
    status: 200 | 201 = 200,
  ) {
    const { accessToken, refreshToken } = tokens;

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      maxAge: 2 * 24 * 60 * 60 * 1000, // 2 days
    });

    res
      .cookie('refresh_token', refreshToken, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      })
      .status(status)
      .end();
  }

  private clearTokenCookie(res: Response) {
    res.clearCookie('access_token');
    res.clearCookie('refresh_token').status(204).end();
  }

  private setDeviceIdCookie(res: Response, deviceId: number) {
    res.cookie('device_id', deviceId, {
      httpOnly: true,
    });
  }
}
