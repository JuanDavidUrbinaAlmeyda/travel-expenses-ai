import type { Category, KeyField, LineItem, ReadingTrace, Role, TripStatus } from '@demo/shared';
import { boolean, customType, date, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').$type<Role>().notNull(),
  job: text('job').notNull(),
  passwordHash: text('password_hash').notNull(),
});

/** Each browser gets one: its own copy of the sample trips, shared by everyone who signs in from it. */
export const sandboxes = pgTable('sandboxes', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: createdAt(),
}, (t) => [index('sandboxes_created_at').on(t.createdAt)]);

export const sessions = pgTable('sessions', {
  /** SHA-256 of the cookie, so reading this table doesn't let anyone in. */
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sandboxId: uuid('sandbox_id').notNull().references(() => sandboxes.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const signInFailures = pgTable('sign_in_failures', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** The email and the address it was tried from. */
  key: text('key').notNull(),
  createdAt: createdAt(),
}, (t) => [index('sign_in_failures_key').on(t.key, t.createdAt)]);

export const trips = pgTable('trips', {
  id: uuid('id').primaryKey().defaultRandom(),
  sandboxId: uuid('sandbox_id').notNull().references(() => sandboxes.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  employeeId: uuid('employee_id').notNull().references(() => users.id),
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
