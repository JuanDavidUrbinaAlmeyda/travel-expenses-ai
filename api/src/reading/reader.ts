import { CONFIDENCE_THRESHOLD, KEY_FIELDS, type ReadingTrace, type Receipt } from '@demo/shared';

/** What a reader returns: the receipt as printed, with no policy decision in it. */
export type Reading = Omit<Receipt, 'id' | 'confirmed'>;

export interface ReadingResult {
  reading: Reading;
  trace: ReadingTrace;
}

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ReceiptReader {
  read(image: Uint8Array, mediaType: ImageType): Promise<ReadingResult>;
}

/** The second, stronger model only runs when the first one could not read the receipt or was unsure of a key field. */
export const needsSecondReading = (r: Reading) => !r.legible || KEY_FIELDS.some((f) => r.confidence[f] < CONFIDENCE_THRESHOLD);
