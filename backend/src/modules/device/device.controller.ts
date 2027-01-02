import { Controller, Get, UseGuards } from '@nestjs/common';
import { AccessTokenPayload } from '../../common/types';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { VerifiedUserGuard } from '../auth/guards/verified-user.guard';
import { DeviceService } from './device.service';

@Controller('device')
@UseGuards(VerifiedUserGuard)
export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  @Get('me')
  async getConnectedDevices(@CurrentUser() { userId }: AccessTokenPayload) {
    return this.deviceService.getConnectedDevices(userId);
  }
}
