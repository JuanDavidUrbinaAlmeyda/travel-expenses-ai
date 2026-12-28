import {
  evaluateTrip,
  formatMoney,
  type AppState,
  type DecisionBody,
  type EditReceiptBody,
  type KeyField,
  type Receipt,
  type ReceiptView,
  type Role,
  type TripStatus,
} from '@demo/shared';
import { and, asc, desc, eq, inArray, lt, max, sql } from 'drizzle-orm';
import type { Visitor } from './auth.ts';
import type { Db } from './db.ts';
import { UserError } from './errors.ts';
import type { ImageType, ReadingResult } from './reading/reader.ts';
import { recordedReading, SAMPLES } from './samples.ts';
import { events, receipts, sandboxes, trips, users } from './schema.ts';

const MAX_RECEIPTS = 20;
const EDITABLE: TripStatus[] = ['draft', 'returned'];

type Sandbox = typeof sandboxes.$inferSelect;
type Trip = typeof trips.$inferSelect;
type ReceiptRow = typeof receipts.$inferSelect;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export interface NewReceipt extends ReadingResult {
  sampleId?: string;
  image?: Uint8Array;
  mediaType?: ImageType;
}

export async function createSandbox(db: Db): Promise<Sandbox> {
  await db.delete(sandboxes).where(lt(sandboxes.createdAt, sql`now() - interval '24 hours'`));
  return db.transaction(async (tx) => {
    const [sandbox] = await tx.insert(sandboxes).values({}).returning();
    await seed(tx, sandbox!.id);
    return sandbox!;
  });
}

export async function findSandbox(db: Db, id: string): Promise<Sandbox | undefined> {
  const [sandbox] = await db.select().from(sandboxes).where(eq(sandboxes.id, id));
  return sandbox;
}

export async function resetSandbox(db: Db, { sandboxId }: Visitor) {
  await db.transaction(async (tx) => {
    await tx.delete(trips).where(eq(trips.sandboxId, sandboxId));
    await seed(tx, sandboxId);
  });
}

interface SeedTrip {
  title: string;
  by: string;
  dates: [string, string];
  receipts: string[];
  status: TripStatus;
  note?: string;
  log: [actor: string, at: string, text: string][];
}

const SEED: SeedTrip[] = [
  {
    title: 'Site visit, Denver',
    by: 'Maya Torres',
    dates: ['2026-03-03', '2026-03-06'],
    receipts: ['taxi', 'prints', 'hotel'],
    status: 'draft',
    log: [['Maya Torres', '2026-03-06T17:20:00Z', 'Opened the trip']],
  },
  {
    title: 'Client workshop, Portland',
    by: 'Maya Torres',
    dates: ['2026-02-17', '2026-02-18'],
    receipts: ['portland-lunch', 'portland-ride'],
    status: 'returned',
    note: 'The ride is from February 9, before this trip. Is it from another one?',
    log: [
      ['Maya Torres', '2026-02-19T15:02:00Z', 'Submitted the trip'],
      ['Daniel Okafor', '2026-02-20T14:41:00Z', 'Returned the trip: The ride is from February 9, before this trip. Is it from another one?'],
    ],
  },
  {
    title: 'Trade fair, Chicago',
    by: 'Maya Torres',
    dates: ['2026-01-20', '2026-01-22'],
    receipts: ['chicago-train', 'chicago-hotel'],
    status: 'approved',
    log: [
      ['Maya Torres', '2026-01-23T16:10:00Z', 'Submitted the trip'],
      ['Daniel Okafor', '2026-01-26T13:35:00Z', 'Approved $388.00'],
    ],
  },
  {
    title: 'Supplier audit, Austin',
    by: 'Priya Nair',
    dates: ['2026-02-10', '2026-02-12'],
    receipts: ['breakfast', 'fuel', 'austin-hotel'],
    status: 'submitted',
    log: [['Priya Nair', '2026-02-13T18:25:00Z', 'Submitted the trip']],
  },
  {
    title: 'Land survey, Boise',
    by: 'Tomás Lind',
    dates: ['2026-03-10', '2026-03-11'],
    receipts: ['boise-dinner', 'boise-hotel'],
    status: 'submitted',
    log: [['Tomás Lind', '2026-03-12T15:48:00Z', 'Submitted the trip']],
  },
];

async function seed(tx: Tx, sandboxId: string) {
  const ids = new Map((await tx.select({ id: users.id, name: users.name }).from(users)).map((u) => [u.name, u.id]));
  for (const { title, by, dates, receipts: samples, status, note, log: entries } of SEED) {
    const [trip] = await tx.insert(trips).values({ sandboxId, title, employeeId: ids.get(by)!, startDate: dates[0], endDate: dates[1], status, note: note ?? null }).returning();
    await tx.insert(receipts).values(
      samples.map((sampleId, i) => {
        const { reading, trace } = recordedReading(sampleId);
        return { ...reading, trace, tripId: trip!.id, sampleId, position: i + 1 };
      }),
    );
    await tx.insert(events).values(entries.map(([actor, at, text]) => ({ tripId: trip!.id, actor, text, createdAt: new Date(at) })));
  }
}

const toReceipt = (r: ReceiptRow): Receipt => ({
  id: r.id,
  legible: r.legible,
  merchant: r.merchant,
  date: r.date,
  total: r.total,
  number: r.number,
  category: r.category,
  items: r.items,
  confidence: r.confidence,
  confirmed: r.confirmed,
});

const toView = (r: Omit<ReceiptRow, 'image'>): ReceiptView => ({
  ...toReceipt(r as ReceiptRow),
  sampleId: r.sampleId,
  imageUrl: r.sampleId ? `/samples/${r.sampleId}.jpg` : `/api/receipts/${r.id}/image`,
  trace: r.trace,
});

/** An employee sees their own trips. The approver sees every trip that has been submitted at some point. */
const visibleTo = ({ user, sandboxId }: Visitor) =>
  and(eq(trips.sandboxId, sandboxId), user.role === 'employee' ? eq(trips.employeeId, user.id) : inArray(trips.status, ['submitted', 'returned', 'approved']));

export async function getState(db: Db, visitor: Visitor, liveReading: boolean): Promise<AppState> {
  const visible = await db.select({ trip: trips, employee: users.name }).from(trips).innerJoin(users, eq(users.id, trips.employeeId)).where(visibleTo(visitor)).orderBy(desc(trips.startDate));
  const ids = visible.map((v) => v.trip.id);
  const { email, name, role, job } = visitor.user;
  const [receiptRows, eventRows] = ids.length
    ? await Promise.all([
        db.select().from(receipts).where(inArray(receipts.tripId, ids)).orderBy(asc(receipts.position)),
        db.select().from(events).where(inArray(events.tripId, ids)).orderBy(asc(events.createdAt)),
      ])
    : [[], []];
  return {
    user: { email, name, role, job },
    liveReading,
    samples: SAMPLES,
    trips: visible.map(({ trip: { sandboxId: _sandbox, employeeId: _employee, ...trip }, employee }) => ({
      ...trip,
      employee,
      receipts: receiptRows.filter((r) => r.tripId === trip.id).map(toView),
      events: eventRows.filter((e) => e.tripId === trip.id).map((e) => ({ id: e.id, at: e.createdAt.toISOString(), actor: e.actor, text: e.text })),
    })),
  };
}

function requireRole({ user }: Visitor, role: Role) {
  if (user.role !== role) throw new UserError(403, `Only the ${role} can do this.`);
}

/** Locks the trip, so two requests at the same time are handled one after the other. */
async function lockTrip(tx: Tx, visitor: Visitor, tripId: string): Promise<Trip> {
  const [trip] = await tx.select().from(trips).where(and(eq(trips.id, tripId), visibleTo(visitor))).for('update');
  if (!trip) throw new UserError(404, 'That trip doesn’t exist.');
  return trip;
}

async function lockEditable(tx: Tx, visitor: Visitor, tripId: string): Promise<Trip> {
  requireRole(visitor, 'employee');
  const trip = await lockTrip(tx, visitor, tripId);
  if (!EDITABLE.includes(trip.status)) throw new UserError(409, 'This trip was already submitted, so it can’t be changed.');
  return trip;
}

async function lockReceipt(tx: Tx, visitor: Visitor, receiptId: string): Promise<ReceiptRow> {
  const [row] = await tx.select().from(receipts).where(eq(receipts.id, receiptId));
  if (!row) throw new UserError(404, 'That receipt doesn’t exist.');
  await lockEditable(tx, visitor, row.tripId);
  // Read again now that the trip is locked: another request may have changed it while this one waited.
  const [current] = await tx.select().from(receipts).where(eq(receipts.id, receiptId));
  if (!current) throw new UserError(404, 'That receipt doesn’t exist.');
  return current;
}

const log = (tx: Tx, tripId: string, { user }: Visitor, text: string) => tx.insert(events).values({ tripId, actor: user.name, text });

/** Checked before reading a photo, so a request that will be refused never costs a model call. */
export async function assertCanAdd(db: Db, visitor: Visitor, tripId: string) {
  await db.transaction((tx) => lockEditable(tx, visitor, tripId));
}

export async function addReceipt(db: Db, visitor: Visitor, tripId: string, r: NewReceipt) {
  await db.transaction(async (tx) => {
    await lockEditable(tx, visitor, tripId);
    const [last] = await tx.select({ position: max(receipts.position), count: sql<number>`count(*)::int` }).from(receipts).where(eq(receipts.tripId, tripId));
    if ((last?.count ?? 0) >= MAX_RECEIPTS) throw new UserError(409, `A trip can have up to ${MAX_RECEIPTS} receipts.`);
    await tx.insert(receipts).values({
      ...r.reading,
      trace: r.trace,
      tripId,
      position: (last?.position ?? 0) + 1,
      sampleId: r.sampleId ?? null,
      image: r.image ?? null,
      mediaType: r.mediaType ?? null,
    });
    await log(tx, tripId, visitor, `Added ${r.reading.merchant ?? 'a receipt that couldn’t be read'}`);
  });
}

export async function editReceipt(db: Db, visitor: Visitor, receiptId: string, body: EditReceiptBody) {
  await db.transaction(async (tx) => {
    const row = await lockReceipt(tx, visitor, receiptId);
    if (!row.legible) throw new UserError(409, 'This photo can’t be read. Remove it and add a clearer one.');
    const { confirm = [], ...fields } = body;
    const next = { ...fields, ...(fields.number === undefined ? {} : { number: fields.number || null }) };
    const changed = (Object.keys(next) as (keyof typeof next)[]).filter((f) => next[f] !== row[f]);
    const confirmed = [...new Set([...row.confirmed, ...confirm, ...changed.filter((f): f is KeyField => f !== 'category')])];
    if (changed.length === 0 && confirmed.length === row.confirmed.length) return;
    await tx.update(receipts).set({ ...next, confirmed }).where(eq(receipts.id, receiptId));
    const show = (f: string, v: unknown) => (v === null ? 'empty' : f === 'total' ? formatMoney(v as number) : String(v));
    const name = next.merchant ?? row.merchant ?? 'a receipt';
    const text = changed.length
      ? `Changed ${name}: ${changed.map((f) => `${f} from ${show(f, row[f])} to ${show(f, next[f])}`).join(', ')}`
      : `Confirmed the ${confirm.join(', ')} of ${name}`;
    await log(tx, row.tripId, visitor, text);
  });
}

export async function removeReceipt(db: Db, visitor: Visitor, receiptId: string) {
  await db.transaction(async (tx) => {
    const row = await lockReceipt(tx, visitor, receiptId);
    await tx.delete(receipts).where(eq(receipts.id, receiptId));
    await log(tx, row.tripId, visitor, `Removed ${row.merchant ?? 'a receipt that couldn’t be read'}`);
  });
}

export async function submitTrip(db: Db, visitor: Visitor, tripId: string) {
  await db.transaction(async (tx) => {
    const trip = await lockEditable(tx, visitor, tripId);
    const rows = await tx.select().from(receipts).where(eq(receipts.tripId, tripId)).orderBy(asc(receipts.position));
    if (!rows.length) throw new UserError(409, 'Add at least one receipt before submitting.');
    if (!evaluateTrip({ ...trip, receipts: rows.map(toReceipt) }).canSubmit) throw new UserError(409, 'Fix or remove the blocked receipts before submitting.');
    await tx.update(trips).set({ status: 'submitted', note: null }).where(eq(trips.id, tripId));
    await log(tx, tripId, visitor, trip.status === 'returned' ? 'Submitted the trip again' : 'Submitted the trip');
  });
}

export async function decideTrip(db: Db, visitor: Visitor, tripId: string, body: DecisionBody) {
  requireRole(visitor, 'approver');
  await db.transaction(async (tx) => {
    const trip = await lockTrip(tx, visitor, tripId);
    if (trip.status !== 'submitted') throw new UserError(409, 'This trip isn’t waiting for a decision.');
    if (body.decision === 'approve') {
      const rows = await tx.select().from(receipts).where(eq(receipts.tripId, tripId)).orderBy(asc(receipts.position));
      const { totals } = evaluateTrip({ ...trip, receipts: rows.map(toReceipt) });
      await tx.update(trips).set({ status: 'approved', note: null }).where(eq(trips.id, tripId));
      await log(tx, tripId, visitor, `Approved ${formatMoney(totals.reimburse)}`);
    } else {
      await tx.update(trips).set({ status: 'returned', note: body.note }).where(eq(trips.id, tripId));
      await log(tx, tripId, visitor, `Returned the trip: ${body.note}`);
    }
  });
}

export async function getImage(db: Db, visitor: Visitor, receiptId: string) {
  const [row] = await db
    .select({ image: receipts.image, mediaType: receipts.mediaType })
    .from(receipts)
    .innerJoin(trips, eq(trips.id, receipts.tripId))
    .where(and(eq(receipts.id, receiptId), visibleTo(visitor)));
  if (!row?.image) throw new UserError(404, 'That image doesn’t exist.');
  return { image: row.image, mediaType: row.mediaType! };
}
