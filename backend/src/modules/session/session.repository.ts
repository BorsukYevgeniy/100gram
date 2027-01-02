import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveSessionsByUserId(userId: number) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null },
      omit: { refreshToken: true },
    });
  }

  async getActiveSessionsByUserIdAndToken(userId: number, token: string) {
    return this.prisma.session.findFirst({
      where: { userId, refreshToken: token, revokedAt: null },
      omit: { refreshToken: true },
    });
  }

  async getActiveSession(
    refreshToken: string,
    userId: number,
    deviceId: number,
  ) {
    return this.prisma.session.findFirst({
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

  async revokeSessionsByUserIdAndDeviceId(userId: number, deviceId: number) {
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

  async updateSessionToken(
    userId: number,
    deviceId: number,
    oldToken: string,
    newToken: string,
  ) {
    return this.prisma.session.updateMany({
      where: {
        userId,
        deviceId,
        revokedAt: null,
        refreshToken: oldToken,
      },
      data: {
        refreshToken: newToken,
      },
    });
  }
}
