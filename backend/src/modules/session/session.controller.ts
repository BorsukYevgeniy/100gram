import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { VerifiedUserGuard } from '../auth/guards/verified-user.guard';
import { SessionService } from './session.service';

@Controller('session')
@UseGuards(VerifiedUserGuard)
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Get('active')
  async getActiveSessions(@CurrentUser() user: { id: number }) {
    return this.sessionService.getActiveSessionsByUserId(user.id);
  }
}
