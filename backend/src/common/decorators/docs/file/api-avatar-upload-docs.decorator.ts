import { ApiImageUploadDocs } from './api-image-upload-docs.decorator';

export function ApiAvatarUploadDocs(description: string) {
  return ApiImageUploadDocs(
    'avatar',
    description,
    'Avatar image (.png, .jpg, .jpeg, or .svg), up to 7 MB',
    'Avatar must have a .png, .jpg, .jpeg, or .svg extension and be no larger than 7 MB',
  );
}
