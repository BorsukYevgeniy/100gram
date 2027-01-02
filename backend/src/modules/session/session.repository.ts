import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveSessionsByUserId(userId: number) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null },
    });
  }

  async getActiveSessions(
    refreshToken: string,
    userId: number,
    deviceId: number,
  ) {
    return this.prisma.session.findMany({
      where: { refreshToken, userId, revokedAt: null, deviceId },
    });
  }

  async createSession(userId: number, deviceId: number, token: string) {
    return this.prisma.session.create({
      data: {
        user: { connect: { id: userId } },
        device: { connect: { id: deviceId } },
        token: { connect: { token } },
      },
    });
  }

  async revokeSession(userId: number, deviceId: number) {
    return this.prisma.session.updateMany({
      where: {
        userId,
        deviceId,
        revokedAt: null,
      },

      data: {
        revokedAt: new Date(),
      },
    });
  }

  async revokeSessionsByUserId(userId: number) {
    return this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
