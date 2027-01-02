import { Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import authConfig from '../../config/auth.config';
import { MailModule } from '../../infra/mail/mail.module';

import appConfig from '../../config/app.config';
import googleOauthConfig from '../../config/google-oauth.config';
import throttlerConfig from '../../config/throttler.config';
import { DeviceModule } from '../device/device.module';
import { SessionModule } from '../session/session.module';
import { TokenModule } from '../token/token.module';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthMailService } from './mail/auth-mail.service';
import { GoogleStrategy } from './strategies/google.strategy';

@Module({
  imports: [
    ConfigModule.forFeature(appConfig),
    ConfigModule.forFeature(authConfig),
    ConfigModule.forFeature(googleOauthConfig),
    TokenModule,
    UserModule,
    MailModule,
    DeviceModule,
    SessionModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule.forFeature(throttlerConfig)],
      inject: [throttlerConfig.KEY],
      useFactory: (c: ConfigType<typeof throttlerConfig>) => c,
    }),
  ],
  controllers: [AuthController],
  providers: [AuthMailService, AuthService, GoogleStrategy],
})
export class AuthModule {}
