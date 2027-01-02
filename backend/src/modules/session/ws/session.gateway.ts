import { Inject, UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import {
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
import { SessionService } from '../session.service';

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
    private readonly session: SessionService,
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
  async revokeSession(deviceId: number) {
    const connections = this.devices.get(deviceId);

    if (!connections) return;

    for (const client of connections) {
      await this.session.revokeSession(client.data.userId, deviceId);

      client.emit('sessionRevoked', { deviceId });
      client.disconnect(true);
    }

    this.devices.delete(deviceId);
  }
}
