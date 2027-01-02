import { Injectable } from '@nestjs/common';
import { DeviceRepository } from './device.repository';
import { CreateDeviceDto } from './dto/create-device.dto';

import { UAParser } from 'ua-parser-js';
import { Device, UserDevice } from '../../../generated/prisma/browser';
import { DeviceType } from '../../../generated/prisma/enums';

@Injectable()
export class DeviceService {
  constructor(private readonly deviceRepo: DeviceRepository) {}

  private parseUserAgent(ip: string, userAgent: string): CreateDeviceDto {
    const { device } = UAParser(userAgent);

    let deviceType: DeviceType;

    switch (device.type) {
      case 'mobile':
        deviceType = DeviceType.MOBILE;
        break;
      case 'tablet':
        deviceType = DeviceType.TABLET;
        break;
      case 'desktop':
        deviceType = DeviceType.DESKTOP;
        break;
      default:
        deviceType = DeviceType.UNKNOWN;
    }
    return { ip, deviceType, userAgent, deviceName: device.model };
  }

  async getConnectedDevices(userId: number): Promise<Device[]> {
    return this.deviceRepo.getConnectedDevices(userId);
  }

  async createDevice(dto: CreateDeviceDto): Promise<Device> {
    const parsedDto = this.parseUserAgent(dto.ip, dto.userAgent);
    return this.deviceRepo.createDevice(parsedDto);
  }

  async addDeviceToUser(userId: number, deviceId: number): Promise<UserDevice> {
    return this.deviceRepo.addDeviceToUser(userId, deviceId);
  }

  async checkDeviceExists(id: number): Promise<Device | null> {
    return this.deviceRepo.findDeviceById(id);
  }

  async checkDeviceLinking(
    userId: number,
    deviceId: number,
  ): Promise<UserDevice | null> {
    return this.deviceRepo.findUserDevice(userId, deviceId);
  }

  async revokeDeviceFromUser(
    userId: number,
    deviceId: number,
  ): Promise<UserDevice> {
    return this.deviceRepo.revokeDeviceFromUser(userId, deviceId);
  }

  async activateDeviceForUser(
    userId: number,
    deviceId: number,
  ): Promise<UserDevice> {
    return this.deviceRepo.activateDeviceForUser(userId, deviceId);
  }
}
