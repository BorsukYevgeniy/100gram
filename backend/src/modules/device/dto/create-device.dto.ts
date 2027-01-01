import { DeviceType } from '../../../../generated/prisma/enums';

export class CreateDeviceDto {
  ip: string;
  userAgent: string;
  deviceName?: string;
  deviceType?: DeviceType;
}
