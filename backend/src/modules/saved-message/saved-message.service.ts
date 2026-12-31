import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { PinoLogger } from 'nestjs-pino';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { MessageValidationService } from '../message/validation/message-validation.service';
import { SavedMessageCacheService } from './cache/saved-message-cache.service';
import { SavedMessageRepository } from './saved-message.repository';
import { PaginatedSavedMessage } from './types/saved-message.types';

@Injectable()
export class SavedMessageService {
  constructor(
    private readonly savedMessageRepo: SavedMessageRepository,
    private readonly savedMessageCache: SavedMessageCacheService,
    private readonly messageValidator: MessageValidationService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SavedMessageService.name);
  }

  async getAllSavedMessages(
    userId: number,
    paginationDto: PaginationDto,
  ): Promise<PaginatedSavedMessage> {
    const cacheData = await this.savedMessageCache.getSavedMessageCache(
      userId,
      paginationDto,
    );

    if (cacheData) {
      this.logger.debug({ userId }, 'Saved messages fetched from cache');
      return cacheData;
    }

    const savedMessages = await this.savedMessageRepo.getAllSavedMessages(
      userId,
      paginationDto,
    );

    const nextCursor =
      savedMessages.length === paginationDto.limit
        ? savedMessages.at(-1).messageId
        : null;
    const hasMore = savedMessages.length === paginationDto.limit;

    const result: PaginatedSavedMessage = {
      savedMessages,
      nextCursor,
      hasMore,
      limit: paginationDto.limit,
    };

    await this.savedMessageCache.setSavedMessageCache(
      userId,
      paginationDto,
      result,
    );

    return result;
  }

  async addSavedMessage(userId: number, messageId: number) {
    await this.messageValidator.canAddToSaved(userId, messageId);

    try {
      const savedMessage = await this.savedMessageRepo.addSavedMessage(
        userId,
        messageId,
      );

      this.logger.info(
        { userId, messageId },
        'Message added to saved messages successfully',
      );

      await this.savedMessageCache.invalidateSavedMessageCache(userId);

      return savedMessage;
    } catch (e) {
      switch (true) {
        case e instanceof PrismaClientKnownRequestError && e.code === 'P2002':
          throw new ConflictException('Message already saved');
        case e instanceof PrismaClientKnownRequestError && e.code === 'P2025':
          throw new NotFoundException('Message not found');

        default:
          throw e;
      }
    }
  }

  async removeMessageFromSaved(userId: number, messageId: number) {
    try {
      const removedMessage = await this.savedMessageRepo.removeFromSavedMessage(
        userId,
        messageId,
      );

      this.logger.info(
        { userId, messageId },
        'Saved message removed successfully',
      );

      await this.savedMessageCache.invalidateSavedMessageCache(userId);

      return removedMessage;
    } catch (e) {
      if (e instanceof PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Saved message not found');
      }
      throw e;
    }
  }
}
