import { ApiImageUploadDocs } from './api-image-upload-docs.decorator';

export function ApiWallpaperUploadDocs(description: string) {
  return ApiImageUploadDocs(
    'wallpaper',
    description,
    'Wallpaper image (.png, .jpg, .jpeg, or .webp), up to 7 MB',
    'Wallpaper must have a .png, .jpg, .jpeg, or .webp extension and be no larger than 7 MB',
  );
}
