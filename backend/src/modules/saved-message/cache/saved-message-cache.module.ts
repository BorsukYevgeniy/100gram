import { Module } from '@nestjs/common';
import { RedisModule } from '../../../infra/redis/redis.module';
import { SavedMessageCacheService } from './saved-message-cache.service';

@Module({
  imports: [RedisModule],
  providers: [SavedMessageCacheService],
  exports: [SavedMessageCacheService],
})
export class SavedMessageCacheModule {}
