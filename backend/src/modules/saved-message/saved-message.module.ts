import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { MessageValidationModule } from '../message/validation/message-validation.module';
import { TokenModule } from '../token/token.module';
import { SavedMessageCacheModule } from './cache/saved-message-cache.module';
import { SavedMessageController } from './saved-message.controller';
import { SavedMessageRepository } from './saved-message.repository';
import { SavedMessageService } from './saved-message.service';

@Module({
  imports: [
    PrismaModule,
    SavedMessageCacheModule,
    MessageValidationModule,
    TokenModule,
  ],
  providers: [SavedMessageService, SavedMessageRepository],
  controllers: [SavedMessageController],
})
export class SavedMessageModule {}
