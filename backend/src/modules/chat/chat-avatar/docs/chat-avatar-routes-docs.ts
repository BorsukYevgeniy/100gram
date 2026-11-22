import { applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { ApiAvatarUploadDocs } from '../../../../common/decorators/docs/file';

export class ChatAvatarRoutes {
  static UpdateAvatar() {
    return applyDecorators(
      ApiOperation({
        summary: 'Update current chat avatar',
        description: 'Upload a new avatar image for the chat',
      }),
      ApiAvatarUploadDocs('Chat avatar image file'),
      ApiOkResponse({ description: 'Avatar updated successfully' }),
    );
  }

  static DeleteChatAvatar() {
    return applyDecorators(
      ApiOperation({
        summary: 'Delete current user avatar',
        description: 'Removes avatar of the authenticated user',
      }),
      ApiNoContentResponse({ description: 'Avatar deleted successfully' }),
      ApiConflictResponse({ description: 'Cannot delete default chat avatar' }),
    );
  }
}
