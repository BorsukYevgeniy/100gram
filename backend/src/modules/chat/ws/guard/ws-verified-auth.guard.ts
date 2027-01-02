import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { parseCookie } from 'cookie';
import { Socket } from 'socket.io';
import { DeviceService } from '../../../device/device.service';
import { TokenService } from '../../../token/token.service';

@Injectable()
export class WsVerifiedAuthGuard implements CanActivate {
  constructor(
    private readonly tokenService: TokenService,
    private readonly device: DeviceService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<Socket>();

    const cookieHeader = client.handshake.headers.cookie;

    if (!cookieHeader) {
      throw new UnauthorizedException('Cookies not provided');
    }

    const cookies = parseCookie(cookieHeader);

    const accessToken = cookies['access_token'];
    const deviceId = Number(cookies['device_id']);

    if (!accessToken) {
      throw new UnauthorizedException('Access token not provided');
    }

    if (!Number.isSafeInteger(deviceId) || deviceId <= 0) {
      throw new UnauthorizedException('Invalid device ID');
    }

    const payload = await this.tokenService.verifyAccessToken(accessToken);

    const deviceLinking = await this.device.checkDeviceLinking(
      payload.userId,
      deviceId,
    );

    if (!deviceLinking) {
      throw new ForbiddenException('Device is not linked to user');
    }

    client.data.user = payload;
    client.data.deviceId = deviceId;

    return true;
  }
}
