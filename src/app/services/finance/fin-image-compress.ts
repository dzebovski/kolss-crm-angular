import {
  FIN_JPEG_QUALITIES,
  FIN_MAX_FILE_BYTES,
  finCheckReceipt,
  finJpegName,
  finSideSteps,
  finTargetSize,
} from '@domain/finance/fin-file-rules';

/** Error codes thrown by `finPrepareReceipt` (mapped to messages by `FinText.fileError`). */
export type FinPrepareError = 'too_large' | 'type' | 'decode';

export class FinPrepareFileError extends Error {
  constructor(readonly code: FinPrepareError) {
    super(code);
    this.name = 'FinPrepareFileError';
  }
}

/**
 * Makes a picked receipt uploadable: files ≤ 1 MB pass as they are; photos over 1 MB (and
 * HEIC, where the browser decodes it) are redrawn on a canvas as JPEG with the long side ≤
 * 2000 px, stepping the quality (then the size) down until ≤ 1 MB; anything else over 1 MB
 * is refused with `too_large` ("Larger than 1 MB — compress the scan").
 */
export async function finPrepareReceipt(file: File): Promise<File> {
  const check = finCheckReceipt(file);
  if (check === 'ok') return file;
  if (check === 'type') throw new FinPrepareFileError('type');
  if (check === 'too_large') throw new FinPrepareFileError('too_large');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new FinPrepareFileError(file.size > FIN_MAX_FILE_BYTES ? 'too_large' : 'decode');
  }
  try {
    for (const side of finSideSteps(bitmap.width, bitmap.height)) {
      const size = finTargetSize(bitmap.width, bitmap.height, side);
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) throw new FinPrepareFileError('decode');
      // White under transparent PNG areas (JPEG has no alpha).
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      for (const quality of FIN_JPEG_QUALITIES) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', quality),
        );
        if (blob && blob.size <= FIN_MAX_FILE_BYTES) {
          return new File([blob], finJpegName(file.name), { type: 'image/jpeg' });
        }
      }
    }
  } finally {
    bitmap.close();
  }
  throw new FinPrepareFileError('too_large');
}
