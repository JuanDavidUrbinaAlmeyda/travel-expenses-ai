import { z } from 'zod';

/** Below this, a person has to look at the field. It also decides when the stronger model reads the receipt again. */
export const CONFIDENCE_THRESHOLD = 0.85;

export const CATEGORIES = ['meal', 'lodging', 'transport', 'parking', 'supplies', 'other'] as const;
export const ITEM_KINDS = ['standard', 'alcohol', 'tobacco', 'personal'] as const;
export const TRIP_STATUSES = ['draft', 'submitted', 'returned', 'approved'] as const;
export const ROLES = ['employee', 'approver'] as const;
export const KEY_FIELDS = ['merchant', 'date', 'total', 'number'] as const;

export type Category = (typeof CATEGORIES)[number];
export type ItemKind = (typeof ITEM_KINDS)[number];
export type TripStatus = (typeof TRIP_STATUSES)[number];
export type Role = (typeof ROLES)[number];
export type KeyField = (typeof KEY_FIELDS)[number];

/** A real calendar date, so 2026-02-31 is rejected. */
export const isoDate = z.iso.date();
export const cents = z.number().int().nonnegative().max(100_000_00);

export interface LineItem {
  description: string;
  amount: number;
  kind: ItemKind;
}

export interface Receipt {
  id: string;
  legible: boolean;
  merchant: string | null;
  date: string | null;
  /** Integer cents. */
  total: number | null;
  number: string | null;
  category: Category;
  items: LineItem[];
  confidence: Record<KeyField, number>;
  /** Fields a person has corrected or confirmed. They no longer depend on the model's confidence. */
  confirmed: KeyField[];
}

export interface TripDates {
  startDate: string;
  endDate: string;
}

export const needsConfirmation = (r: Pick<Receipt, 'confidence' | 'confirmed'>, field: KeyField) =>
  r.confidence[field] < CONFIDENCE_THRESHOLD && !r.confirmed.includes(field);
