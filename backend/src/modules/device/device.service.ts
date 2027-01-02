import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { DeviceRepository } from './device.repository';
import { CreateDeviceDto } from './dto/create-device.dto';

import { UAParser } from 'ua-parser-js';
import { Device, UserDevice } from '../../../generated/prisma/browser';
import { DeviceType } from '../../../generated/prisma/enums';

@Injectable()
export class DeviceService {
  constructor(
    private readonly deviceRepo: DeviceRepository,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(DeviceService.name);
  }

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
    const devices = await this.deviceRepo.getConnectedDevices(userId);

    this.logger.debug(
      { userId, count: devices.length },
      'Connected devices fetched',
    );
    return devices;
  }

  async createDevice(dto: CreateDeviceDto): Promise<Device> {
    const parsedDto = this.parseUserAgent(dto.ip, dto.userAgent);
    const device = await this.deviceRepo.createDevice(parsedDto);

    this.logger.info(
      { deviceId: device.id, deviceType: device.deviceType },
      'Device created',
    );
    return device;
  }

  async addDeviceToUser(userId: number, deviceId: number): Promise<UserDevice> {
    const userDevice = await this.deviceRepo.addDeviceToUser(userId, deviceId);

    this.logger.info({ userId, deviceId }, 'Device linked to user');
    return userDevice;
  }

  async checkDeviceExists(id: number): Promise<Device | null> {
    const device = await this.deviceRepo.findDeviceById(id);

    this.logger.debug(
      { deviceId: id, found: Boolean(device) },
      'Device checked',
    );
    return device;
  }

  async checkDeviceLinking(
    userId: number,
    deviceId: number,
  ): Promise<UserDevice | null> {
    const userDevice = await this.deviceRepo.findUserDevice(userId, deviceId);

    this.logger.debug(
      { userId, deviceId, linked: Boolean(userDevice) },
      'User device link checked',
    );
    return userDevice;
  }

  async revokeDeviceFromUser(
    userId: number,
    deviceId: number,
  ): Promise<UserDevice> {
    const userDevice = await this.deviceRepo.revokeDeviceFromUser(
      userId,
      deviceId,
    );

    this.logger.info({ userId, deviceId }, 'Device revoked from user');
    return userDevice;
  }
}
