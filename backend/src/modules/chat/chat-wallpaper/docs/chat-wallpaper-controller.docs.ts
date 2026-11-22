import { applyDecorators } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { ApiVerifiedAuthDocs } from '../../../../common/decorators/docs/auth';
import {
  ApiChatIdDocs,
  ApiChatMustBeGroupOrChannelResponse,
  ApiYouMustBeChatOwnerResponse,
} from '../../docs/shared';

export function ChatWallpaperControllerDocs() {
  return applyDecorators(
    ApiTags('Chat Wallpaper'),
    ApiChatIdDocs(),
    ApiVerifiedAuthDocs(),
    ApiYouMustBeChatOwnerResponse(),
    ApiChatMustBeGroupOrChannelResponse(),
  );
}