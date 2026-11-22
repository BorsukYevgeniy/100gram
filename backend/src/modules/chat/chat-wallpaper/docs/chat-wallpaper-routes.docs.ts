import { applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { ApiWallpaperUploadDocs } from '../../../../common/decorators/docs/file';

export class ChatWallpaperRoutesDocs {
  static SetWallpaper() {
    return applyDecorators(
      ApiOperation({
        summary: 'Set chat wallpaper',
        description: 'Upload a new wallpaper image for a group or channel',
      }),
      ApiWallpaperUploadDocs('Chat wallpaper image file'),
      ApiOkResponse({
        description: 'Chat wallpaper updated successfully',
        schema: {
          type: 'object',
          properties: {
            wallpaperUrl: {
              type: 'string',
              format: 'uri',
              example: 'https://example.com/wallpapers/chats/wallpaper.png',
            },
          },
          required: ['wallpaperUrl'],
        },
      }),
    );
  }

  static RemoveWallpaper() {
    return applyDecorators(
      ApiOperation({
        summary: 'Remove chat wallpaper',
        description:
          'Remove the wallpaper and restore the default chat wallpaper',
      }),
      ApiNoContentResponse({
        description: 'Chat wallpaper removed successfully',
      }),
      ApiConflictResponse({
        description: 'Cannot delete default chat wallpaper',
      }),
    );
  }
}
