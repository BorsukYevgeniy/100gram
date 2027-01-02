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

  async getActiveSessions(
    refreshToken: string,
    userId: number,
    deviceId: number,
  ) {
    return this.sessionRepo.getActiveSessions(refreshToken, userId, deviceId);
  }

  async revokeSessionsByUserId(userId: number) {
    return this.sessionRepo.revokeSessionsByUserId(userId);
  }
}
