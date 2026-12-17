// File rules of the Finance portal (F-D8, brief §1 "Files"): 1 MB per file; photos are
// compressed in the browser (JPEG, long side ≤ 2000 px, quality steps down until ≤ 1 MB).

export const FIN_MAX_FILE_BYTES = 1_048_576;
export const FIN_MAX_IMAGE_SIDE = 2000;
/** JPEG quality steps tried in order; after the last one the long side shrinks further. */
export const FIN_JPEG_QUALITIES: readonly number[] = [0.85, 0.75, 0.65, 0.55, 0.45];
/** Each extra pass shrinks the long side by this factor (when every quality step is too big). */
export const FIN_SHRINK_FACTOR = 0.75;
export const FIN_MIN_IMAGE_SIDE = 600;

export const FIN_RECEIPT_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
];
export const FIN_IMPORT_TYPES: readonly string[] = ['text/csv', 'application/vnd.ms-excel'];

export type FinFileCheck = 'ok' | 'compress' | 'too_large' | 'type';

/** Images the browser can redraw on a canvas (HEIC only where it decodes it). */
export function finIsImage(mimeType: string): boolean {
  return mimeType.startsWith('image/');
}

/**
 * What to do with a picked receipt: images over 1 MB (or HEIC, which the API doesn't accept)
 * are compressed; any other file over 1 MB is refused.
 */
export function finCheckReceipt(file: {
  readonly type: string;
  readonly size: number;
  readonly name: string;
}): FinFileCheck {
  const type = file.type || guessType(file.name);
  if (!FIN_RECEIPT_TYPES.includes(type)) return 'type';
  if (
    finIsImage(type) &&
    (file.size > FIN_MAX_FILE_BYTES || type === 'image/heic' || type === 'image/heif')
  ) {
    return 'compress';
  }
  return file.size > FIN_MAX_FILE_BYTES ? 'too_large' : 'ok';
}

export function finCheckImport(file: {
  readonly type: string;
  readonly size: number;
  readonly name: string;
}): FinFileCheck {
  const isCsv = FIN_IMPORT_TYPES.includes(file.type) || /\.csv$/i.test(file.name);
  if (!isCsv) return 'type';
  return file.size > FIN_MAX_FILE_BYTES ? 'too_large' : 'ok';
}

/** Canvas size for a photo: long side at most `maxSide`, proportions kept, never upscaled. */
export function finTargetSize(
  width: number,
  height: number,
  maxSide: number = FIN_MAX_IMAGE_SIDE,
): { readonly width: number; readonly height: number } {
  const long = Math.max(width, height);
  if (long <= maxSide || long === 0) return { width, height };
  const scale = maxSide / long;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Long sides tried in order: 2000, 1500, 1125, … down to the minimum. */
export function finSideSteps(width: number, height: number): readonly number[] {
  const steps: number[] = [];
  let side = Math.min(Math.max(width, height), FIN_MAX_IMAGE_SIDE);
  while (side >= FIN_MIN_IMAGE_SIDE) {
    steps.push(Math.round(side));
    side *= FIN_SHRINK_FACTOR;
  }
  return steps.length ? steps : [Math.max(width, height)];
}

/** `receipt.HEIC` → `receipt.jpg`. */
export function finJpegName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '') || 'receipt';
  return `${base}.jpg`;
}

/** `1.2 MB` / `340 KB`, as the drawer shows the size. */
export function finFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function guessType(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
    pdf: 'application/pdf',
    csv: 'text/csv',
  };
  return map[ext] ?? '';
}
