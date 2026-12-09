/**
 * Image uploads (S3 / MinIO through the API).
 * Backend routes: POST /api/v1/uploads/{products|stores|avatars}, multipart field "file".
 */

import { apiClient } from './index';

export type UploadKind = 'products' | 'stores' | 'avatars';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
export const MAX_IMAGE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

/**
 * Quick checks before sending, so people get an instant message. The server repeats them (and checks the real file
 * content), so this is convenience, not security.
 */
export function validateImageFile(file: File): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Choose a JPG, PNG, GIF or WebP image.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_IMAGE_BYTES) return `The image is too large. The maximum size is ${MAX_IMAGE_MB} MB.`;
  return null;
}

export interface UploadedImage {
  url: string;
  key: string;
  mime: string;
  size: number;
}

export const uploadApi = {
  /** Uploads one image and returns where it is stored. Throws the API error (with a readable `message`) on failure. */
  uploadImage: async (kind: UploadKind, file: File): Promise<UploadedImage> => {
    const form = new FormData();
    form.append('file', file);
    const res = await apiClient.upload<UploadedImage>(`/api/v1/uploads/${kind}`, form);
    if (!res.data?.url) throw { status: 'error', message: 'The upload did not return an image address.' };
    return res.data;
  },
};
