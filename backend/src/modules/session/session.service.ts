import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { SessionRepository } from './session.repository';

@Injectable()
export class SessionService {
  constructor(
    private readonly sessionRepo: SessionRepository,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SessionService.name);
  }

  async createSession(userId: number, deviceId: number, token: string) {
    const session = await this.sessionRepo.createSession(
      userId,
      deviceId,
      token,
    );

    this.logger.info({ userId, deviceId }, 'Session created');
    return session;
  }

  async revokeSession(userId: number, deviceId: number) {
    const result = await this.sessionRepo.revokeSession(userId, deviceId);

    if (result.count === 0) {
      this.logger.warn(
        { userId, deviceId },
        'No active session found to revoke',
      );
    } else {
      this.logger.info(
        { userId, deviceId, count: result.count },
        'Session revoked',
      );
    }
    return result;
  }

  async getActiveSessionsByUserId(userId: number) {
    const sessions = await this.sessionRepo.getActiveSessionsByUserId(userId);

    this.logger.debug(
      { userId, count: sessions.length },
      'Active sessions fetched',
    );
    return sessions;
  }

  async getActiveSessionByUserIdAndToken(userId: number, token: string) {
    const sessions = await this.sessionRepo.getActiveSessionsByUserIdAndToken(
      userId,
      token,
    );

    this.logger.debug({ userId }, 'Active sessions fetched');
    return sessions;
  }

  async getActiveSession(
    refreshToken: string,
    userId: number,
    deviceId: number,
  ) {
    const session = await this.sessionRepo.getActiveSession(
      refreshToken,
      userId,
      deviceId,
    );

    this.logger.debug(
      { userId, deviceId, found: Boolean(session) },
      'Active session fetched',
    );
    return session;
  }

  async revokeSessionsByUserId(userId: number) {
    const result = await this.sessionRepo.revokeSessionsByUserId(userId);

    if (result.count === 0) {
      this.logger.warn({ userId }, 'No active sessions found to revoke');
    } else {
      this.logger.info(
        { userId, count: result.count },
        'All user sessions revoked',
      );
    }
    return result;
  }

  async revokeSessionsByUserIdAndDeviceId(userId: number, deviceId: number) {
    const result = await this.sessionRepo.revokeSessionsByUserIdAndDeviceId(
      userId,
      deviceId,
    );

    if (result.count === 0) {
      this.logger.warn({ userId }, 'No active sessions found to revoke');
    } else {
      this.logger.info(
        { userId, count: result.count },
        'All user sessions revoked',
      );
    }
    return result;
  }

  async updateSessionToken(
    userId: number,
    deviceId: number,
    oldToken: string,
    newToken: string,
  ) {
    const result = await this.sessionRepo.updateSessionToken(
      userId,
      deviceId,
      oldToken,
      newToken,
    );

    if (result.count === 0) {
      this.logger.warn(
        { userId, deviceId },
        'No session found to update token',
      );
    } else {
      this.logger.info(
        { userId, deviceId, count: result.count },
        'Session token updated',
      );
    }
    return result;
  }
}
