import { Injectable } from '@nestjs/common';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { RedisService } from '../../../infra/redis/redis.service';
import { PaginatedSavedMessage } from '../types/saved-message.types';

@Injectable()
export class SavedMessageCacheService {
  constructor(private readonly redis: RedisService) {}

  getSavedMessageCacheKey(
    userId: number,
    { cursor, limit }: PaginationDto,
  ): string {
    return `savedMessage:user:${userId}:cursor:${cursor ?? 'start'}:limit:${limit}`;
  }

  async getSavedMessageCache(
    userId: number,
    paginationDto: PaginationDto,
  ): Promise<PaginatedSavedMessage | null> {
    return this.redis.get<PaginatedSavedMessage>(
      this.getSavedMessageCacheKey(userId, paginationDto),
    );
  }

  async setSavedMessageCache(
    userId: number,
    paginationDto: PaginationDto,
    data: PaginatedSavedMessage,
  ): Promise<void> {
    await this.redis.set(
      this.getSavedMessageCacheKey(userId, paginationDto),
      data,
      60 * 5, // 5 minutes
    );
  }

  async invalidateSavedMessageCache(userId: number): Promise<void> {
    const pattern = `savedMessage:user:${userId}:*`;
    await this.redis.deleteByPattern(pattern);
  }
}
