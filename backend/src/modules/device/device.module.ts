import { Module } from '@nestjs/common';
import { DeviceRepository } from './device.repository';
import { DeviceService } from './device.service';

@Module({
  providers: [DeviceService, DeviceRepository],
  exports: [DeviceService],
})
export class DeviceModule {}
