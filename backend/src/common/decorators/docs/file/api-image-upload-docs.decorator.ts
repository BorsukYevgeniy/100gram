import { applyDecorators } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBody, ApiConsumes } from '@nestjs/swagger';

export function ApiImageUploadDocs(
  fieldName: 'avatar' | 'wallpaper',
  description: string,
  imageDescription: string,
  badRequestDescription: string,
) {
  return applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      description,
      required: true,
      schema: {
        type: 'object',
        properties: {
          [fieldName]: {
            type: 'string',
            format: 'binary',
            description: imageDescription,
          },
        },
        required: [fieldName],
      },
    }),
    ApiBadRequestResponse({
      description: badRequestDescription,
    }),
  );
}
