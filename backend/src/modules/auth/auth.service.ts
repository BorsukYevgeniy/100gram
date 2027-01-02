import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateUserDto } from '../user/dto/create-user.dto';
import { UserService } from '../user/user.service';

import { ConfigType } from '@nestjs/config';
import { JsonWebTokenError } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { randomInt } from 'crypto';
import { PinoLogger } from 'nestjs-pino';
import { Device, User } from '../../../generated/prisma/browser';
import { Provider, Role } from '../../../generated/prisma/enums';
import { AccessTokenPayload, TokenPair } from '../../common/types';
import authConfig from '../../config/auth.config';
import { DeviceService } from '../device/device.service';
import { CreateDeviceDto } from '../device/dto/create-device.dto';
import { SessionService } from '../session/session.service';
import { TokenService } from '../token/token.service';
import { UserNoCredOtpVCode } from '../user/types/user.types';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthMailService } from './mail/auth-mail.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
    private readonly userService: UserService,
    private readonly tokenService: TokenService,
    private readonly mailService: AuthMailService,
    private readonly deviceService: DeviceService,
    private readonly sessionService: SessionService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuthService.name);
  }

  async register(
    userDto: CreateUserDto,
    deviceId: number | null,
    deviceDto: CreateDeviceDto,
  ) {
    const existingUser = await this.userService.findByEmail(userDto.email);

    if (existingUser) {
      throw new BadRequestException('Invalid data');
    }

    let device: Device;

    if (deviceId) {
      const existingDevice =
        await this.deviceService.checkDeviceExists(deviceId);

      device = existingDevice;
    } else {
      device = await this.deviceService.createDevice(deviceDto);
    }

    const hashedPassword = await hash(
      userDto.password,
      this.config.passwordSalt,
    );

    const user = await this.userService.create({
      ...userDto,
      password: hashedPassword,
    });

    await this.deviceService.addDeviceToUser(user.id, device.id);

    this.mailService.sendVerificationMail(user.email, user.verificationCode);

    const tokens = await this.tokenService.generateTokens(
      user.id,
      user.role,
      user.isVerified,
    );

    await this.sessionService.createSession(
      user.id,
      device.id,
      tokens.refreshToken,
    );

    return { tokens, deviceId: device.id };
  }

  async login(
    dto: LoginDto,
    deviceId: number | null,
    deviceDto: CreateDeviceDto,
  ) {
    const user = await this.userService.findByEmail(dto.email);

    if (!user) {
      throw new BadRequestException('Invalid credentials');
    }

    const isPasswordValid = await compare(dto.password, user.password);

    if (!isPasswordValid) {
      throw new BadRequestException('Invalid credentials');
    }

    let device = deviceId
      ? await this.deviceService.checkDeviceExists(deviceId)
      : null;

    if (!device) {
      device = await this.deviceService.createDevice(deviceDto);
    }

    const deviceLinking = await this.deviceService.checkDeviceLinking(
      user.id,
      device.id,
    );

    if (!deviceLinking) {
      await this.deviceService.addDeviceToUser(user.id, device.id);
    }

    this.logger.info(
      { userId: user.id, deviceId: device.id },
      'User logged in successfully',
    );

    const tokens = await this.tokenService.generateTokens(
      user.id,
      user.role,
      user.isVerified,
    );

    await this.sessionService.createSession(
      user.id,
      device.id,
      tokens.refreshToken,
    );

    return { tokens, deviceId: device.id };
  }

  async loginById(userId: number, deviceId: number | null): Promise<TokenPair> {
    const user = await this.userService.findFullUserById(userId);

    if (!user) {
      this.logger.warn({ userId }, 'Attempt to login into non-existent user');
      throw new BadRequestException('Invalid credentials');
    }

    this.logger.info(
      { userId: user.id, role: user.role, isVerified: user.isVerified },
      'User logged in by id successfully',
    );

    const tokens = await this.tokenService.generateTokens(
      user.id,
      user.role as Role,
      user.isVerified,
    );

    await this.sessionService.createSession(
      user.id,
      deviceId,
      tokens.refreshToken,
    );

    return tokens;
  }

  async logout(token: string, userId: number, deviceId: number) {
    if (!Number.isSafeInteger(deviceId) || deviceId <= 0) {
      throw new UnauthorizedException();
    }

    const user = await this.tokenService.verifyRefreshToken(token);

    if (user.userId !== userId) {
      throw new UnauthorizedException();
    }

    const session = await this.sessionService.getActiveSessionByUserIdAndToken(
      userId,
      token,
    );

    if (!session || session.deviceId !== deviceId)
      throw new UnauthorizedException();

    await this.tokenService.deleteToken(token);

    this.logger.info({ userId }, 'User logged out');
  }

  async logoutAll(userId: number) {
    await this.tokenService.deleteAllUserTokens(userId);

    this.logger.info({ userId }, 'User logged out from all devices');
  }

  async refresh(token: string, deviceId: number): Promise<TokenPair> {
    if (!Number.isSafeInteger(deviceId) || deviceId <= 0) {
      throw new UnauthorizedException();
    }

    try {
      const { userId } = await this.tokenService.verifyRefreshToken(token);

      const deviceLinking = await this.deviceService.checkDeviceLinking(
        userId,
        deviceId,
      );

      const session = await this.sessionService.getActiveSession(
        token,
        userId,
        deviceId,
      );

      if (!session || !deviceLinking) {
        this.logger.warn(
          { userId, deviceId },
          'Attempt to refresh token for revoked or non-existent device',
        );
        throw new UnauthorizedException(
          'You must be authorized to access this resource',
        );
      }

      const userTokens = await this.tokenService.getUserTokens(userId);
      const isTokenValid = userTokens.some((u) => u.token === token);

      if (!isTokenValid) {
        this.logger.warn({ userId }, 'Invalid refresh token');
        throw new UnauthorizedException(
          'You must be authorized to access this resource',
        );
      }

      const { role, isVerified } =
        await this.userService.findFullUserById(userId);

      this.logger.info({ userId, role, isVerified }, 'Token refreshed');

      const updatedTokens = await this.tokenService.update(
        userId,
        role,
        isVerified,
        token,
      );

      await this.sessionService.updateSessionToken(
        userId,
        deviceId,
        token,
        updatedTokens.refreshToken,
      );

      return updatedTokens;
    } catch (e) {
      if (e instanceof JsonWebTokenError) {
        throw new UnauthorizedException(
          'You must be authorized to access this resource',
        );
      }
      throw e;
    }
  }

  async verifyUser(verificationCode: string): Promise<UserNoCredOtpVCode> {
    const user: User | null =
      await this.userService.getUserByVerificationCode(verificationCode);

    if (!user) {
      this.logger.warn({}, 'Attempt to verify non-existent user');
      throw new NotFoundException('User not found');
    }

    if (user.isVerified) {
      this.logger.warn(
        { userId: user.id },
        'Attempt to verify already verified user',
      );
      throw new BadRequestException('User already verified');
    }

    this.logger.info(
      { userId: user.id, isVerified: user.isVerified },
      'User verified',
    );

    return this.userService.verify(verificationCode);
  }

  async validateGoogleUser(
    googleUser: CreateUserDto,
    deviceId: number | null,
    deviceDto: CreateDeviceDto,
  ): Promise<User> {
    const user = await this.userService.findByEmail(googleUser.email);

    if (user) {
      this.logger.info(
        { userId: user.id, role: user.role, isVerified: user.isVerified },
        'User validated via Google',
      );
      return user;
    }

    const createdUser = await this.userService.createGoogleUser(googleUser);

    let device = deviceId
      ? await this.deviceService.checkDeviceExists(deviceId)
      : null;

    if (!device) {
      device = await this.deviceService.createDevice(deviceDto);
    }

    const deviceLinking = await this.deviceService.checkDeviceLinking(
      createdUser.id,
      device.id,
    );

    if (!deviceLinking) {
      await this.deviceService.addDeviceToUser(createdUser.id, device.id);
    }

    this.logger.info(
      {
        userId: createdUser.id,
        role: createdUser.role,
        isVerified: createdUser.isVerified,
      },
      'User created and validated via Google',
    );

    return createdUser;
  }

  async resendVerificationMail(user: AccessTokenPayload) {
    if (user.isVerified) {
      this.logger.warn('Attempt to verify already verified user', {
        userId: user.userId,
      });

      throw new BadRequestException('User already verified');
    }

    const { verificationCode, email } = await this.userService.findFullUserById(
      user.userId,
    );

    this.logger.info('Verification email resent successfully', {
      userId: user.userId,
      email,
    });

    await this.mailService.sendVerificationMail(email, verificationCode);
  }

  async sendOtp(userId: number) {
    try {
      const user = await this.userService.findFullUserById(userId);

      if (!user) {
        this.logger.warn(
          { userId },
          'Attempt to send OTP to non-existent user',
        );
        return;
      }

      if (user.provider !== Provider.LOCAL) {
        this.logger.warn({ userId }, 'Attempt to send OTP to non-local user');
        return;
      }

      const otp = randomInt(100_000, 1_000_000);
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      const otpHash = await hash(otp.toString(), 10);

      await this.userService.addOtpToUser(user.id, otpHash, otpExpiresAt);
      return this.mailService.sendOtpMail(user.email, otp);
    } catch (e) {
      console.log(e);
    }
  }

  async resetPassword(userId: number, dto: ResetPasswordDto) {
    const user = await this.userService.findFullUserById(userId);

    if (!user) {
      this.logger.warn(
        { userId },
        'Attempt to reset password for non-existent user',
      );
      throw new BadRequestException('Invalid or expired OTP');
    }

    if (user.provider !== Provider.LOCAL) {
      this.logger.warn(
        { userId },
        'Attempt to reset password to non-local user',
      );
      throw new BadRequestException(
        'Password reset is not available for this authentication provider',
      );
    }

    if (
      !user.otpExpiresAt ||
      user.otpExpiresAt < new Date() ||
      user.otpAttempts >= 5
    ) {
      this.logger.warn(
        { userId },
        'Expired OTP or too many attempts to reset password',
      );
      throw new BadRequestException('Invalid or expired OTP');
    }

    const isOtpValid = await compare(dto.code.toString(), user.otpHash);

    if (!isOtpValid) {
      await this.userService.incrementOtpAttempts(userId);
      this.logger.warn({ userId }, 'Invalid OTP code');
      throw new BadRequestException('Invalid or expired OTP');
    }

    const newPasswordHash = await hash(
      dto.newPassword,
      this.config.passwordSalt,
    );

    await this.userService.resetPasswordWithOtp(userId, newPasswordHash);
  }
}
