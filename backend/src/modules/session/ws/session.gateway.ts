import { Inject, UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import {
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'http';
import { PinoLogger } from 'nestjs-pino';
import appConfig from '../../../config/app.config';
import { HttpToWsExceptionsFilter } from '../../chat/ws/exception-filter/ws-exception.filter';
import { WsVerifiedAuthGuard } from '../../chat/ws/guard/ws-verified-auth.guard';
import WsValidationPipe from '../../chat/ws/pipe/ws-validation.pipe';

import { Socket } from 'socket.io';

import { OnEvent } from '@nestjs/event-emitter';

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
    OnGatewayInit<Server>,
    OnGatewayConnection<Socket>,
    OnGatewayDisconnect<Socket>
{
  private readonly devices: Map<number, Set<Socket>> = new Map();

  constructor(
    @Inject(appConfig.KEY)
    private readonly appConf: ConfigType<typeof appConfig>,
    private readonly logger: PinoLogger,
  ) {}

  afterInit() {
    this.logger.debug(
      `WebSocket initialized on ws://localhost:${this.appConf.appPort}`,
    );
  }

  handleConnection(client: Socket) {
    const deviceId = client.data.deviceId;

    if (!this.devices.has(deviceId)) {
      this.devices.set(deviceId, new Set());
    }

    this.devices.get(deviceId)!.add(client);

    this.logger.debug({ clientId: client.id, deviceId }, 'Client connected');
  }

  handleDisconnect(client: Socket) {
    const deviceId = client.data.deviceId;
    const connections = this.devices.get(deviceId);

    if (!connections) return;

    connections.delete(client);

    if (connections.size === 0) {
      this.devices.delete(deviceId);
    }
  }

  @WebSocketServer()
  server: Server;

  @SubscribeMessage('revokeSession')
  async handleRevokeSession(@MessageBody() deviceId: number) {
    await this.disconnectDevice(deviceId);
  }

  @OnEvent('session.revoked')
  async handleDeviceRevoked(payload: { deviceId: number }) {
    await this.disconnectDevice(payload.deviceId);
  }

  private async disconnectDevice(deviceId: number) {
    const connections = this.devices.get(deviceId);

    if (!connections) return;

    for (const client of connections) {
      client.emit('sessionRevoked', { deviceId });
      client.disconnect(true);
    }

    this.devices.delete(deviceId);
  }

  @SubscribeMessage('revokeAllSessions')
  async handleRevokeAllSessions(@MessageBody() userId: number) {
    this.disconnectAllDevicesForUser(userId);
  }

  @OnEvent('allSessions.revoked')
  async handleAllSessionsRevoked(payload: { userId: number }) {
    this.disconnectAllDevicesForUser(payload.userId);
  }

  private disconnectAllDevicesForUser(userId: number) {
    for (const [deviceId, connections] of this.devices) {
      const remaining = new Set<Socket>();

      for (const client of connections) {
        if (client.data.userId === userId) {
          client.emit('sessionRevoked', { deviceId });
          client.disconnect(true);
        } else {
          remaining.add(client);
        }
      }

      if (remaining.size > 0) {
        this.devices.set(deviceId, remaining);
      } else {
        this.devices.delete(deviceId);
      }
    }
  }
}
