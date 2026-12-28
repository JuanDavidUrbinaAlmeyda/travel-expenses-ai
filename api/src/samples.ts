import type { SampleView } from '@demo/shared';
import readings from './reading/readings.json' with { type: 'json' };
import type { ReadingResult } from './reading/reader.ts';

const sample = (id: string, label: string, hint: string): SampleView => ({ id, label, hint, imageUrl: `/samples/${id}.jpg` });

/** Receipts a visitor can add. Each one shows something different. */
export const SAMPLES: SampleView[] = [
  sample('dinner', 'Dinner', 'Includes wine'),
  sample('lunch', 'Lunch', 'Same day as the dinner'),
  sample('dinner-again', 'Dinner, second photo', 'The same receipt again'),
  sample('parking', 'Parking', 'Dated after the trip'),
  sample('faded', 'Faded receipt', 'Almost blank'),
];

const recorded = readings as unknown as Record<string, ReadingResult>;

export function recordedReading(id: string): ReadingResult {
  const found = recorded[id];
  if (!found) throw new Error(`There is no recorded reading for ${id}`);
  return found;
}
