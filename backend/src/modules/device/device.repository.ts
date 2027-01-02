import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';

@Injectable()
export class DeviceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getConnectedDevices(userId: number) {
    return this.prisma.device.findMany({
      where: { users: { some: { userId } } },
    });
  }

  async findDeviceById(id: number) {
    return this.prisma.device.findUnique({
      where: { id },
    });
  }

  async findUserDevice(userId: number, deviceId: number) {
    return this.prisma.userDevice.findUnique({
      where: { userId_deviceId: { userId, deviceId } },
    });
  }

  async findDeviceByIp(ip: string) {
    return this.prisma.device.findMany({
      where: { ip },
    });
  }

  async createDevice(dto: CreateDeviceDto) {
    return this.prisma.device.create({
      data: dto,
    });
  }

  async addDeviceToUser(userId: number, deviceId: number) {
    return this.prisma.userDevice.create({
      data: {
        userId,
        deviceId,
      },
    });
  }

  async revokeDeviceFromUser(userId: number, deviceId: number) {
    return this.prisma.userDevice.update({
      where: { userId_deviceId: { userId, deviceId } },
      data: { revokedAt: new Date() },
    });
  }

  async activateDeviceForUser(userId: number, deviceId: number) {
    return this.prisma.userDevice.update({
      where: { userId_deviceId: { userId, deviceId } },
      data: { revokedAt: null, connectedAt: new Date() },
    });
  }
}
