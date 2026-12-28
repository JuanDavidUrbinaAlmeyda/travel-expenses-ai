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
import { and, asc, eq, inArray, lt, max, sql } from 'drizzle-orm';
import type { Db } from './db.ts';
import { UserError } from './errors.ts';
import type { ImageType, ReadingResult } from './reading/reader.ts';
import { recordedReading, SAMPLES } from './samples.ts';
import { events, receipts, sandboxes, trips } from './schema.ts';

export const PEOPLE: Record<Role, string> = { employee: 'Maya Torres', approver: 'Daniel Okafor' };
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

export async function resetSandbox(db: Db, sandbox: Sandbox) {
  await db.transaction(async (tx) => {
    await tx.delete(trips).where(eq(trips.sandboxId, sandbox.id));
    await tx.update(sandboxes).set({ role: 'employee' }).where(eq(sandboxes.id, sandbox.id));
    await seed(tx, sandbox.id);
  });
}

export async function setRole(db: Db, sandbox: Sandbox, role: Role) {
  await db.update(sandboxes).set({ role }).where(eq(sandboxes.id, sandbox.id));
}

async function seed(tx: Tx, sandboxId: string) {
  const [denver, austin] = await tx
    .insert(trips)
    .values([
      { sandboxId, title: 'Site visit, Denver', employee: PEOPLE.employee, startDate: '2026-03-03', endDate: '2026-03-06' },
      { sandboxId, title: 'Supplier audit, Austin', employee: 'Priya Nair', startDate: '2026-02-10', endDate: '2026-02-12', status: 'submitted' },
    ])
    .returning();
  const row = (tripId: string, sampleId: string, position: number) => {
    const { reading, trace } = recordedReading(sampleId);
    return { ...reading, trace, tripId, sampleId, position };
  };
  await tx.insert(receipts).values([row(denver!.id, 'taxi', 1), row(denver!.id, 'hotel', 2), row(austin!.id, 'breakfast', 1), row(austin!.id, 'fuel', 2)]);
  await tx.insert(events).values([
    { tripId: denver!.id, actor: PEOPLE.employee, text: 'Opened the trip' },
    { tripId: austin!.id, actor: 'Priya Nair', text: 'Submitted the trip' },
  ]);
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
const visibleTo = (sandbox: Sandbox) =>
  and(
    eq(trips.sandboxId, sandbox.id),
    sandbox.role === 'employee' ? eq(trips.employee, PEOPLE.employee) : inArray(trips.status, ['submitted', 'returned', 'approved']),
  );

export async function getState(db: Db, sandbox: Sandbox, liveReading: boolean): Promise<AppState> {
  const visible = await db.select().from(trips).where(visibleTo(sandbox)).orderBy(asc(trips.startDate));
  const ids = visible.map((t) => t.id);
  const [receiptRows, eventRows] = ids.length
    ? await Promise.all([
        db.select().from(receipts).where(inArray(receipts.tripId, ids)).orderBy(asc(receipts.position)),
        db.select().from(events).where(inArray(events.tripId, ids)).orderBy(asc(events.createdAt)),
      ])
    : [[], []];
  return {
    role: sandbox.role,
    liveReading,
    samples: SAMPLES,
    trips: visible.map(({ sandboxId: _, ...trip }) => ({
      ...trip,
      receipts: receiptRows.filter((r) => r.tripId === trip.id).map(toView),
      events: eventRows.filter((e) => e.tripId === trip.id).map((e) => ({ id: e.id, at: e.createdAt.toISOString(), actor: e.actor, text: e.text })),
    })),
  };
}

function requireRole(sandbox: Sandbox, role: Role) {
  if (sandbox.role !== role) throw new UserError(403, `Only the ${role} can do this.`);
}

/** Locks the trip, so two requests at the same time are handled one after the other. */
async function lockTrip(tx: Tx, sandbox: Sandbox, tripId: string): Promise<Trip> {
  const [trip] = await tx.select().from(trips).where(and(eq(trips.id, tripId), visibleTo(sandbox))).for('update');
  if (!trip) throw new UserError(404, 'That trip doesn’t exist.');
  return trip;
}

async function lockEditable(tx: Tx, sandbox: Sandbox, tripId: string): Promise<Trip> {
  requireRole(sandbox, 'employee');
  const trip = await lockTrip(tx, sandbox, tripId);
  if (!EDITABLE.includes(trip.status)) throw new UserError(409, 'This trip was already submitted, so it can’t be changed.');
  return trip;
}

async function lockReceipt(tx: Tx, sandbox: Sandbox, receiptId: string): Promise<ReceiptRow> {
  const [row] = await tx.select().from(receipts).where(eq(receipts.id, receiptId));
  if (!row) throw new UserError(404, 'That receipt doesn’t exist.');
  await lockEditable(tx, sandbox, row.tripId);
  // Read again now that the trip is locked: another request may have changed it while this one waited.
  const [current] = await tx.select().from(receipts).where(eq(receipts.id, receiptId));
  if (!current) throw new UserError(404, 'That receipt doesn’t exist.');
  return current;
}

const log = (tx: Tx, tripId: string, role: Role, text: string) => tx.insert(events).values({ tripId, actor: PEOPLE[role], text });

/** Checked before reading a photo, so a request that will be refused never costs a model call. */
export async function assertCanAdd(db: Db, sandbox: Sandbox, tripId: string) {
  await db.transaction((tx) => lockEditable(tx, sandbox, tripId));
}

export async function addReceipt(db: Db, sandbox: Sandbox, tripId: string, r: NewReceipt) {
  await db.transaction(async (tx) => {
    await lockEditable(tx, sandbox, tripId);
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
    await log(tx, tripId, 'employee', `Added ${r.reading.merchant ?? 'a receipt that couldn’t be read'}`);
  });
}

export async function editReceipt(db: Db, sandbox: Sandbox, receiptId: string, body: EditReceiptBody) {
  await db.transaction(async (tx) => {
    const row = await lockReceipt(tx, sandbox, receiptId);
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
    await log(tx, row.tripId, 'employee', text);
  });
}

export async function removeReceipt(db: Db, sandbox: Sandbox, receiptId: string) {
  await db.transaction(async (tx) => {
    const row = await lockReceipt(tx, sandbox, receiptId);
    await tx.delete(receipts).where(eq(receipts.id, receiptId));
    await log(tx, row.tripId, 'employee', `Removed ${row.merchant ?? 'a receipt that couldn’t be read'}`);
  });
}

export async function submitTrip(db: Db, sandbox: Sandbox, tripId: string) {
  await db.transaction(async (tx) => {
    const trip = await lockEditable(tx, sandbox, tripId);
    const rows = await tx.select().from(receipts).where(eq(receipts.tripId, tripId)).orderBy(asc(receipts.position));
    if (!rows.length) throw new UserError(409, 'Add at least one receipt before submitting.');
    if (!evaluateTrip({ ...trip, receipts: rows.map(toReceipt) }).canSubmit) throw new UserError(409, 'Fix or remove the blocked receipts before submitting.');
    await tx.update(trips).set({ status: 'submitted', note: null }).where(eq(trips.id, tripId));
    await log(tx, tripId, 'employee', trip.status === 'returned' ? 'Submitted the trip again' : 'Submitted the trip');
  });
}

export async function decideTrip(db: Db, sandbox: Sandbox, tripId: string, body: DecisionBody) {
  requireRole(sandbox, 'approver');
  await db.transaction(async (tx) => {
    const trip = await lockTrip(tx, sandbox, tripId);
    if (trip.status !== 'submitted') throw new UserError(409, 'This trip isn’t waiting for a decision.');
    if (body.decision === 'approve') {
      const rows = await tx.select().from(receipts).where(eq(receipts.tripId, tripId)).orderBy(asc(receipts.position));
      const { totals } = evaluateTrip({ ...trip, receipts: rows.map(toReceipt) });
      await tx.update(trips).set({ status: 'approved', note: null }).where(eq(trips.id, tripId));
      await log(tx, tripId, 'approver', `Approved ${formatMoney(totals.reimburse)}`);
    } else {
      await tx.update(trips).set({ status: 'returned', note: body.note }).where(eq(trips.id, tripId));
      await log(tx, tripId, 'approver', `Returned the trip: ${body.note}`);
    }
  });
}

export async function getImage(db: Db, sandbox: Sandbox, receiptId: string) {
  const [row] = await db
    .select({ image: receipts.image, mediaType: receipts.mediaType })
    .from(receipts)
    .innerJoin(trips, eq(trips.id, receipts.tripId))
    .where(and(eq(receipts.id, receiptId), visibleTo(sandbox)));
  if (!row?.image) throw new UserError(404, 'That image doesn’t exist.');
  return { image: row.image, mediaType: row.mediaType! };
}
