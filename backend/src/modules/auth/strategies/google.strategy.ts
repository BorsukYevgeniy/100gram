import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { PinoLogger } from 'nestjs-pino';
import {
  Strategy,
  StrategyOptions,
  VerifyCallback,
} from 'passport-google-oauth20';
import googleOauthConfig from '../../../config/google-oauth.config';
import { AuthService } from '../auth.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(googleOauthConfig.KEY) c: ConfigType<typeof googleOauthConfig>,
    private readonly authService: AuthService,
    private readonly logger: PinoLogger,
  ) {
    super(c as StrategyOptions);
    logger.setContext(GoogleStrategy.name);
  }

  async validate(
    req: Request,
    acessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ) {
    const user = await this.authService.validateGoogleUser(
      {
        email: profile._json.email,
        nickname: profile._json.name,
        password: '',
      },
      req.cookies.device_id,
      {
        ip: req.ip,
        userAgent: req.headers['user-agent'] || '',
      },
    );

    this.logger.info(
      {
        userId: user.id,
        provider: 'google',
      },
      'Google login success',
    );

    done(null, {
      userId: user.id,
      role: user.role,
      isVerified: true,
    });
  }
}
