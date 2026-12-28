import type { Category, KeyField, LineItem, ReadingTrace, Role, TripStatus } from '@demo/shared';
import { boolean, customType, date, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** Each visitor gets one: their own copy of the sample data, with the role they are viewing as. */
export const sandboxes = pgTable('sandboxes', {
  id: uuid('id').primaryKey().defaultRandom(),
  role: text('role').$type<Role>().notNull().default('employee'),
  createdAt: createdAt(),
}, (t) => [index('sandboxes_created_at').on(t.createdAt)]);

export const trips = pgTable('trips', {
  id: uuid('id').primaryKey().defaultRandom(),
  sandboxId: uuid('sandbox_id').notNull().references(() => sandboxes.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  employee: text('employee').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  status: text('status').$type<TripStatus>().notNull().default('draft'),
  note: text('note'),
}, (t) => [index('trips_sandbox').on(t.sandboxId)]);

export const receipts = pgTable('receipts', {
  id: uuid('id').primaryKey().defaultRandom(),
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  /** Insertion order. The rules depend on which receipt came first. */
  position: integer('position').notNull(),
  sampleId: text('sample_id'),
  image: bytea('image'),
  mediaType: text('media_type'),
  legible: boolean('legible').notNull(),
  merchant: text('merchant'),
  date: date('date'),
  total: integer('total'),
  number: text('number'),
  category: text('category').$type<Category>().notNull(),
  items: jsonb('items').$type<LineItem[]>().notNull(),
  confidence: jsonb('confidence').$type<Record<KeyField, number>>().notNull(),
  confirmed: jsonb('confirmed').$type<KeyField[]>().notNull().default([]),
  trace: jsonb('trace').$type<ReadingTrace>().notNull(),
}, (t) => [index('receipts_trip').on(t.tripId)]);

/** Append-only log of what each person did. */
export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  tripId: uuid('trip_id').notNull().references(() => trips.id, { onDelete: 'cascade' }),
  actor: text('actor').notNull(),
  text: text('text').notNull(),
  createdAt: createdAt(),
}, (t) => [index('events_trip').on(t.tripId)]);
