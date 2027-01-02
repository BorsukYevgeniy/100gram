import { Module } from '@nestjs/common';
import { SessionController } from './session.controller';
import { SessionRepository } from './session.repository';
import { SessionService } from './session.service';
import { SessionGateway } from './ws/session.gateway';

@Module({
  controllers: [SessionController],
  providers: [SessionGateway, SessionService, SessionRepository],
  exports: [SessionService],
})
export class SessionModule {}
