import { Inject, UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { PinoLogger } from 'nestjs-pino';
import { Socket, Server as SocketIOServer } from 'socket.io';

import appConfig from '../../../config/app.config';
import { HttpToWsExceptionsFilter } from '../../chat/ws/exception-filter/ws-exception.filter';
import { WsVerifiedAuthGuard } from '../../chat/ws/guard/ws-verified-auth.guard';
import WsValidationPipe from '../../chat/ws/pipe/ws-validation.pipe';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  cookie: true,
})
@UseGuards(WsVerifiedAuthGuard)
@UsePipes(WsValidationPipe)
@UseFilters(HttpToWsExceptionsFilter)
export class SessionGateway
  implements
    OnGatewayInit<SocketIOServer>,
    OnGatewayConnection<Socket>,
    OnGatewayDisconnect<Socket>
{
  private readonly devices = new Map<string, Set<Socket>>();

  @WebSocketServer()
  server: SocketIOServer;

  constructor(
    @Inject(appConfig.KEY)
    private readonly appConf: ConfigType<typeof appConfig>,
    private readonly logger: PinoLogger,
  ) {}

  afterInit() {
    this.logger.debug(`WebSocket initialized on port ${this.appConf.appPort}`);
  }

  handleConnection(client: Socket) {
    const { user, deviceId } = client.data;
    const { userId } = user;

    if (!userId || !deviceId) {
      client.disconnect(true);
      return;
    }

    const key = `${userId}:${deviceId}`;

    if (!this.devices.has(key)) {
      this.devices.set(key, new Set());
    }

    this.devices.get(key)!.add(client);

    this.logger.debug(
      { clientId: client.id, userId, deviceId },
      'Client connected',
    );
  }

  handleDisconnect(client: Socket) {
    const { user, deviceId } = client.data;
    const { userId } = user;

    if (!userId || !deviceId) return;

    const key = `${userId}:${deviceId}`;
    const connections = this.devices.get(key);

    if (!connections) return;

    connections.delete(client);

    if (connections.size === 0) {
      this.devices.delete(key);
    }
  }

  @OnEvent('device.revoked')
  handleDeviceRevoked(payload: { userId: number; deviceId: number }) {
    this.disconnectDevice(payload.userId, payload.deviceId);
  }

  @OnEvent('allSessions.revoked')
  handleAllSessionsRevoked(payload: { userId: number }) {
    this.disconnectAllDevicesForUser(payload.userId);
  }

  private disconnectDevice(userId: number, deviceId: number) {
    const key = `${userId}:${deviceId}`;
    const connections = this.devices.get(key);

    if (!connections) return;

    for (const client of connections) {
      client.emit('deviceRevoked', { deviceId });
      client.disconnect(true);
    }

    this.devices.delete(key);

    this.logger.info({ userId, deviceId }, 'Device disconnected');
  }

  private disconnectAllDevicesForUser(userId: number) {
    for (const [key, connections] of this.devices) {
      const [connectedUserId] = key.split(':').map(Number);

      if (connectedUserId !== userId) continue;

      for (const client of connections) {
        client.emit('sessionRevoked');
        client.disconnect(true);
      }

      this.devices.delete(key);
    }

    this.logger.info({ userId }, 'All user devices disconnected');
  }
}
