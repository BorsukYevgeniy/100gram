import {
  Controller,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenPayload } from '../../common/types';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { VerifiedUserGuard } from '../auth/guards/verified-user.guard';
import { DeviceService } from './device.service';

@Controller('devices')
@UseGuards(VerifiedUserGuard)
export class DeviceController {
  constructor(private readonly device: DeviceService) {}

  @Patch('revoke/:deviceId')
  async revokeDeviceFromUser(
    @CurrentUser() { userId }: AccessTokenPayload,
    @Param('deviceId', ParseIntPipe) deviceId: number,
  ) {
    return this.device.revokeDeviceAndSessions(userId, deviceId);
  }
}
