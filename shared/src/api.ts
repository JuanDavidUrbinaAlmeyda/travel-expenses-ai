import { z } from 'zod';
import { CATEGORIES, cents, isoDate, KEY_FIELDS, ROLES, type Receipt, type Role, type TripStatus } from './domain.ts';

/** What travels between the browser and the server. */

export const roleBody = z.object({ role: z.enum(ROLES) });

export const addReceiptBody = z.union([
  z.object({ sampleId: z.string().min(1).max(40) }),
  z.object({ image: z.string().min(1), mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']) }),
]);

/** `confirm` marks fields as checked without changing them. A changed field counts as confirmed too. */
export const editReceiptBody = z
  .object({
    merchant: z.string().trim().min(1).max(80),
    date: isoDate,
    total: cents.positive(),
    number: z.string().trim().max(40),
    category: z.enum(CATEGORIES),
    confirm: z.array(z.enum(KEY_FIELDS)),
  })
  .partial()
  .strict();

export const decisionBody = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve') }),
  z.object({ decision: z.literal('return'), note: z.string().trim().min(3).max(300) }),
]);

export type RoleBody = z.infer<typeof roleBody>;
export type AddReceiptBody = z.infer<typeof addReceiptBody>;
export type EditReceiptBody = z.infer<typeof editReceiptBody>;
export type DecisionBody = z.infer<typeof decisionBody>;

/** One model call. A receipt has one or two. */
export interface ReadingStep {
  model: string;
  ms: number;
  costUsd: number;
}

export interface ReadingTrace {
  /** `placeholder` is written by hand until a real run replaces it, and the screen says so. */
  source: 'live' | 'recorded' | 'placeholder';
  steps: ReadingStep[];
}

export interface ReceiptView extends Receipt {
  imageUrl: string;
  sampleId: string | null;
  trace: ReadingTrace;
}

export interface TripEvent {
  id: string;
  at: string;
  actor: string;
  text: string;
}

export interface TripView {
  id: string;
  title: string;
  employee: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  note: string | null;
  receipts: ReceiptView[];
  events: TripEvent[];
}

export interface SampleView {
  id: string;
  label: string;
  hint: string;
  imageUrl: string;
}

export interface AppState {
  role: Role;
  liveReading: boolean;
  trips: TripView[];
  samples: SampleView[];
}
