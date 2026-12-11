import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from './env';
import { AppError } from '../utils/errors';

export interface StoredFileResult {
  storageKey: string;
  url: string;
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

/**
 * Inspect magic bytes to ensure uploaded buffers are authentic JPEG, PNG, or WebP images.
 */
export function detectImageMimeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function getUploadRootPath(): string {
  return path.resolve(process.cwd(), env.UPLOAD_DIR);
}

export async function saveImageFile(
  buffer: Buffer,
  declaredMime: string,
  folder = 'venues'
): Promise<StoredFileResult> {
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime || !MIME_EXTENSIONS[detectedMime]) {
    throw new AppError(400, 'INVALID_FILE_TYPE', 'Only valid JPEG, PNG, or WebP image files are permitted.');
  }

  if (declaredMime && detectedMime !== declaredMime && !(declaredMime === 'image/jpg' && detectedMime === 'image/jpeg')) {
    throw new AppError(400, 'MIME_MISMATCH', 'Uploaded file signature does not match its declared content type.');
  }

  const ext = MIME_EXTENSIONS[detectedMime];
  const fileName = `${crypto.randomUUID()}${ext}`;
  const storageKey = `${folder}/${fileName}`;

  if (env.STORAGE_PROVIDER === 's3') {
    if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
      throw new AppError(
        500,
        'STORAGE_NOT_CONFIGURED',
        'S3 storage provider is selected but S3 credentials are missing. Configure S3_* environment variables or use STORAGE_PROVIDER=local.'
      );
    }
    // Structured S3 adapter extension point (requires @aws-sdk/client-s3 if enabled in production)
    throw new AppError(
      501,
      'S3_ADAPTER_PENDING',
      'Install @aws-sdk/client-s3 and configure S3 bucket credentials to enable remote S3 uploads.'
    );
  }

  const targetDir = path.join(getUploadRootPath(), folder);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, fileName), buffer);

  return {
    storageKey,
    url: `/uploads/${storageKey}`
  };
}

export async function deleteImageFile(storageKey: string): Promise<void> {
  if (!storageKey || storageKey.startsWith('http://') || storageKey.startsWith('https://')) {
    return;
  }

  if (env.STORAGE_PROVIDER === 'local') {
    const safePath = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(getUploadRootPath(), safePath);
    try {
      await fs.unlink(fullPath);
    } catch {
      // Ignore missing files during cleanup
    }
  }
}
