import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { WallpaperInterceptor } from '../../../common/interceptor';
import { AccessTokenPayload } from '../../../common/types';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import { VerifiedUserGuard } from '../../auth/guards/verified-user.guard';
import { ChatWallpaperService } from './chat-wallpaper.service';
import { ChatWallpaperControllerDocs } from './docs/chat-wallpaper-controller.docs';
import { ChatWallpaperRoutesDocs } from './docs/chat-wallpaper-routes.docs';

@ChatWallpaperControllerDocs()
@Controller('chat/:chatId/wallpaper')
@UseGuards(VerifiedUserGuard)
export class ChatWallpaperController {
  constructor(private readonly chatWallpaperService: ChatWallpaperService) {}

  @ChatWallpaperRoutesDocs.SetWallpaper()
  @Patch()
  @UseInterceptors(WallpaperInterceptor)
  async setWallpaper(
    @Param('chatId', ParseIntPipe) chatId: number,
    @UploadedFile() wallpaper: Express.Multer.File,
    @CurrentUser() currentUser: AccessTokenPayload,
  ) {
    return this.chatWallpaperService.setWallpaper(
      chatId,
      wallpaper,
      currentUser,
    );
  }

  @ChatWallpaperRoutesDocs.RemoveWallpaper()
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeWallpaper(
    @Param('chatId', ParseIntPipe) chatId: number,
    @CurrentUser() currentUser: AccessTokenPayload,
  ) {
    return this.chatWallpaperService.removeWallpaper(currentUser, chatId);
  }
}
