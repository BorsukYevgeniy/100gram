import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { AccessTokenPayload } from '../../common/types';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { VerifiedUserGuard } from '../auth/guards/verified-user.guard';
import { SavedMessageControllerDocs, SavedMessageRoutesDocs } from './docs';
import { SavedMessageService } from './saved-message.service';

@SavedMessageControllerDocs()
@Controller('saved-messages')
@UseGuards(VerifiedUserGuard)
export class SavedMessageController {
  constructor(private readonly savedMessageService: SavedMessageService) {}

  @SavedMessageRoutesDocs.GetAll()
  @Get()
  async getAllSavedMessages(
    @CurrentUser() { userId }: AccessTokenPayload,
    @Query() paginationDto: PaginationDto,
  ) {
    return this.savedMessageService.getAllSavedMessages(userId, paginationDto);
  }

  @SavedMessageRoutesDocs.Add()
  @Post(':messageId')
  async addSavedMessage(
    @CurrentUser() { userId }: AccessTokenPayload,
    @Param('messageId', ParseIntPipe) messageId: number,
  ) {
    return this.savedMessageService.addSavedMessage(userId, messageId);
  }

  @SavedMessageRoutesDocs.Remove()
  @Delete(':messageId')
  async removeFromSavedMessage(
    @CurrentUser() { userId }: AccessTokenPayload,
    @Param('messageId', ParseIntPipe) messageId: number,
  ) {
    return this.savedMessageService.removeMessageFromSaved(userId, messageId);
  }
}
