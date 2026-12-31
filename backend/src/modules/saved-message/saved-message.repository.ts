import { Injectable } from '@nestjs/common';
import { SavedMessage } from '../../../generated/prisma/browser';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infra/prisma/prisma.service';

@Injectable()
export class SavedMessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getAllSavedMessages(userId: number, paginationDto: PaginationDto) {
    return this.prisma.savedMessage.findMany({
      where: { userId },

      take: paginationDto.limit,
      skip: paginationDto.cursor ? 1 : 0,
      cursor: paginationDto.cursor
        ? { userId_messageId: { messageId: paginationDto.cursor, userId } }
        : undefined,

      orderBy: { savedAt: 'desc' },
    });
  }

  async addSavedMessage(
    userId: number,
    messageId: number,
  ): Promise<SavedMessage> {
    return this.prisma.savedMessage.create({
      data: {
        user: { connect: { id: userId } },
        message: { connect: { id: messageId } },
      },
    });
  }

  async removeFromSavedMessage(
    userId: number,
    messageId: number,
  ): Promise<SavedMessage> {
    return this.prisma.savedMessage.delete({
      where: {
        userId_messageId: { userId, messageId },
      },
    });
  }
}
