import { Injectable } from '@nestjs/common';
import { SessionRepository } from './session.repository';

@Injectable()
export class SessionService {
  constructor(private readonly sessionRepo: SessionRepository) {}

  async createSession(userId: number, deviceId: number, token: string) {
    return this.sessionRepo.createSession(userId, deviceId, token);
  }

  async revokeSession(userId: number, deviceId: number) {
    return this.sessionRepo.revokeSession(userId, deviceId);
  }

  async getActiveSessionsByUserId(userId: number) {
    return this.sessionRepo.getActiveSessionsByUserId(userId);
  }

  async getActiveSession(
    refreshToken: string,
    userId: number,
    deviceId: number,
  ) {
    return this.sessionRepo.getActiveSession(refreshToken, userId, deviceId);
  }

  async revokeSessionsByUserId(userId: number) {
    return this.sessionRepo.revokeSessionsByUserId(userId);
  }

  async updateSessionToken(
    userId: number,
    deviceId: number,
    oldToken: string,
    newToken: string,
  ) {
    return this.sessionRepo.updateSessionToken(
      userId,
      deviceId,
      oldToken,
      newToken,
    );
  }
}
