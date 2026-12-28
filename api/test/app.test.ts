import type { AppState, TripView } from '@demo/shared';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { openEmbedded, type Db } from '../src/db.ts';
import type { ReceiptReader } from '../src/reading/reader.ts';
import { recordedReading } from '../src/samples.ts';
import { sandboxes } from '../src/schema.ts';

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await openEmbedded()));
afterAll(() => close());

const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex').toString('base64');

/** A visitor with their own cookie. */
async function visitor(liveReader?: ReceiptReader) {
  const app = buildApp({ db, liveReader });
  const first = await app.inject({ url: '/api/state' });
  const id = first.cookies[0]!.value;
  const send = async (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) => {
    const response = await app.inject({ method, url: `/api${url}`, cookies: { sandbox: id }, ...(payload ? { payload } : {}) });
    return { status: response.statusCode, body: response.json() as AppState & { message: string } };
  };
  const state = first.json() as AppState;
  const trip = state.trips[0]!;
  return {
    id,
    state,
    trip,
    send,
    add: (sampleId: string) => send('POST', `/trips/${trip.id}/receipts`, { sampleId }),
    submit: () => send('POST', `/trips/${trip.id}/submit`),
    as: (role: string) => send('POST', '/role', { role }),
    decide: (payload: object) => send('POST', `/trips/${trip.id}/decision`, payload),
  };
}
const find = (state: AppState, id: string) => state.trips.find((t) => t.id === id) as TripView;

describe('a visit', () => {
  it('starts with the employee’s own trip', async () => {
    const { state } = await visitor();
    expect(state.role).toBe('employee');
    expect(state.trips.map((t) => [t.title, t.status, t.receipts.length])).toEqual([['Site visit, Denver', 'draft', 2]]);
  });

  it('goes from adding a receipt to approval, and logs each step', async () => {
    const v = await visitor();
    const added = await v.add('dinner');
    expect(find(added.body, v.trip.id).receipts.at(-1)).toMatchObject({ merchant: 'Harbor Lantern Grill', total: 64_00 });
    expect(find((await v.submit()).body, v.trip.id).status).toBe('submitted');
    await v.as('approver');
    const approved = find((await v.decide({ decision: 'approve' })).body, v.trip.id);
    expect(approved.status).toBe('approved');
    expect(approved.events.map((e) => e.text)).toEqual(['Opened the trip', 'Added Harbor Lantern Grill', 'Submitted the trip', 'Approved $280.50']);
  });

  it('can be returned with a note, corrected and submitted again', async () => {
    const v = await visitor();
    await v.submit();
    await v.as('approver');
    expect((await v.decide({ decision: 'return', note: '' })).status).toBe(400);
    expect(find((await v.decide({ decision: 'return', note: 'Check the hotel number' })).body, v.trip.id)).toMatchObject({ status: 'returned', note: 'Check the hotel number' });
    await v.as('employee');
    expect(find((await v.submit()).body, v.trip.id)).toMatchObject({ status: 'submitted', note: null });
  });

  it('can start over', async () => {
    const v = await visitor();
    await v.add('dinner');
    await v.as('approver');
    const { body } = await v.send('POST', '/reset');
    expect(body.role).toBe('employee');
    expect(body.trips[0]!.receipts).toHaveLength(2);
  });
});

describe('editing a receipt', () => {
  it('saves a correction and counts the field as confirmed', async () => {
    const v = await visitor();
    const hotel = v.trip.receipts[1]!;
    const { body } = await v.send('PATCH', `/receipts/${hotel.id}`, { number: 'F-220918' });
    const trip = find(body, v.trip.id);
    expect(trip.receipts[1]).toMatchObject({ number: 'F-220918', confirmed: ['number'] });
    expect(trip.events.at(-1)!.text).toBe('Changed The Quaking Aspen Inn: number from F-220917 to F-220918');
  });

  it('confirms a field without changing it, and only logs it once', async () => {
    const v = await visitor();
    const hotel = v.trip.receipts[1]!;
    await v.send('PATCH', `/receipts/${hotel.id}`, { confirm: ['number'] });
    const { body } = await v.send('PATCH', `/receipts/${hotel.id}`, { confirm: ['number'] });
    expect(find(body, v.trip.id).events).toHaveLength(2);
  });

  it.each([{ total: -5 }, { total: 0 }, { total: 12.5 }, { date: '2026-02-31' }, { merchant: '  ' }, { status: 'approved' }])('rejects %j', async (payload) => {
    const v = await visitor();
    expect((await v.send('PATCH', `/receipts/${v.trip.receipts[0]!.id}`, payload)).status).toBe(400);
  });

  it('refuses to edit a photo that can’t be read', async () => {
    const v = await visitor();
    const faded = find((await v.add('faded')).body, v.trip.id).receipts.at(-1)!;
    expect((await v.send('PATCH', `/receipts/${faded.id}`, { total: 10_25 })).status).toBe(409);
  });
});

describe('what the server refuses', () => {
  it('submitting with a blocked receipt, until it is removed', async () => {
    const v = await visitor();
    await v.add('dinner');
    const twice = find((await v.add('dinner-again')).body, v.trip.id).receipts.at(-1)!;
    expect(await v.submit()).toMatchObject({ status: 409, body: { message: 'Fix or remove the blocked receipts before submitting.' } });
    await v.send('DELETE', `/receipts/${twice.id}`);
    expect((await v.submit()).status).toBe(200);
  });

  it('changes after submitting', async () => {
    const v = await visitor();
    await v.submit();
    expect((await v.add('lunch')).status).toBe(409);
    expect((await v.send('PATCH', `/receipts/${v.trip.receipts[0]!.id}`, { total: 1 })).status).toBe(409);
    expect((await v.send('DELETE', `/receipts/${v.trip.receipts[0]!.id}`)).status).toBe(409);
  });

  it('actions of the other role', async () => {
    const v = await visitor();
    await v.submit();
    expect((await v.decide({ decision: 'approve' })).status).toBe(403);
    await v.as('approver');
    expect((await v.submit()).status).toBe(403);
    expect((await v.add('lunch')).status).toBe(403);
  });

  it('the second of two simultaneous submissions or decisions', async () => {
    const v = await visitor();
    expect((await Promise.all([v.submit(), v.submit()])).map((r) => r.status).sort()).toEqual([200, 409]);
    await v.as('approver');
    const decisions = await Promise.all([v.decide({ decision: 'approve' }), v.decide({ decision: 'return', note: 'Wait' })]);
    expect(decisions.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('an empty trip', async () => {
    const v = await visitor();
    for (const r of v.trip.receipts) await v.send('DELETE', `/receipts/${r.id}`);
    expect(await v.submit()).toMatchObject({ status: 409, body: { message: 'Add at least one receipt before submitting.' } });
  });
});

describe('sandboxes', () => {
  it('keep visitors apart', async () => {
    const [a, b] = await Promise.all([visitor(), visitor()]);
    const theirs = b.trip.receipts[0]!.id;
    expect((await a.send('PATCH', `/receipts/${theirs}`, { total: 1 })).status).toBe(404);
    expect((await a.send('DELETE', `/receipts/${theirs}`)).status).toBe(404);
    expect((await a.send('POST', `/trips/${b.trip.id}/submit`)).status).toBe(404);
    expect((await a.send('POST', `/trips/${b.trip.id}/receipts`, { sampleId: 'lunch' })).status).toBe(404);
    await a.add('dinner');
    expect((await b.send('GET', '/state')).body.trips[0]!.receipts).toHaveLength(2);
  });

  it('are removed after 24 hours', async () => {
    const [old, recent] = await Promise.all([visitor(), visitor()]);
    await db.update(sandboxes).set({ createdAt: sql`now() - interval '25 hours'` }).where(eq(sandboxes.id, old.id));
    await visitor();
    expect((await old.send('POST', '/role', { role: 'approver' })).status).toBe(404);
    expect((await recent.send('POST', '/role', { role: 'approver' })).status).toBe(200);
  });
});

describe('live reading', () => {
  const upload = (v: Awaited<ReturnType<typeof visitor>>, payload = { image: PNG, mediaType: 'image/png' }) => v.send('POST', `/trips/${v.trip.id}/receipts`, payload);

  it('is off by default', async () => {
    expect((await upload(await visitor())).status).toBe(403);
  });

  it('reads and stores the photo when it is on', async () => {
    const reader = { read: vi.fn(async () => recordedReading('lunch')) };
    const v = await visitor(reader);
    const { status, body } = await upload(v);
    expect(status).toBe(200);
    expect(find(body, v.trip.id).receipts.at(-1)!.imageUrl).toMatch(/^\/api\/receipts\/.+\/image$/);
  });

  it('does not pay for a reading that would be refused', async () => {
    const reader = { read: vi.fn(async () => recordedReading('lunch')) };
    const v = await visitor(reader);
    expect((await upload(v, { image: Buffer.from('<svg/>').toString('base64'), mediaType: 'image/png' })).status).toBe(400);
    await v.submit();
    expect((await upload(v)).status).toBe(409);
    expect(reader.read).not.toHaveBeenCalled();
  });
});
