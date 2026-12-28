import { DEMO_PASSWORD, type AppState, type TripView } from '@demo/shared';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { seedPeople } from '../src/auth.ts';
import { openEmbedded, type Db } from '../src/db.ts';
import type { ReceiptReader } from '../src/reading/reader.ts';
import { recordedReading } from '../src/samples.ts';
import { sandboxes, sessions, users } from '../src/schema.ts';

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await openEmbedded());
  await seedPeople(db);
});
afterAll(() => close());

const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex').toString('base64');

let visitors = 0;
/** A visitor with their own cookies and address. */
async function visitor(liveReader?: ReceiptReader) {
  const app = buildApp({ db, liveReader });
  const cookies: Record<string, string> = {};
  const remoteAddress = `10.0.0.${++visitors}`;
  const send = async (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) => {
    const response = await app.inject({ method, url: `/api${url}`, remoteAddress, cookies, ...(payload ? { payload } : {}) });
    for (const c of response.cookies) cookies[c.name] = c.value;
    return { status: response.statusCode, body: response.json() as AppState & { message: string } };
  };
  const as = (name: string, password = DEMO_PASSWORD) => send('POST', '/sign-in', { email: `${name}@northvale.example`, password });
  const { body: state } = await as('maya');
  const trip = state.trips[0]!;
  return {
    cookies,
    state,
    trip,
    send,
    add: (sampleId: string) => send('POST', `/trips/${trip.id}/receipts`, { sampleId }),
    submit: () => send('POST', `/trips/${trip.id}/submit`),
    as,
    decide: (payload: object) => send('POST', `/trips/${trip.id}/decision`, payload),
  };
}
const find = (state: AppState, id: string) => state.trips.find((t) => t.id === id) as TripView;

describe('a visit', () => {
  it('starts with the employee’s own trips, newest first', async () => {
    const { state } = await visitor();
    expect(state.user).toEqual({ email: 'maya@northvale.example', name: 'Maya Torres', role: 'employee', job: 'Site engineer' });
    expect(state.trips.map((t) => [t.title, t.status, t.receipts.length])).toEqual([
      ['Site visit, Denver', 'draft', 3],
      ['Client workshop, Portland', 'returned', 2],
      ['Trade fair, Chicago', 'approved', 2],
    ]);
  });

  it('goes from adding a receipt to approval, and logs each step', async () => {
    const v = await visitor();
    const added = await v.add('dinner');
    expect(find(added.body, v.trip.id).receipts.at(-1)).toMatchObject({ merchant: 'Harbor Lantern Grill', total: 64_00 });
    expect(find((await v.submit()).body, v.trip.id).status).toBe('submitted');
    await v.as('daniel');
    const approved = find((await v.decide({ decision: 'approve' })).body, v.trip.id);
    expect(approved.status).toBe('approved');
    expect(approved.events.map((e) => e.text)).toEqual(['Opened the trip', 'Added Harbor Lantern Grill', 'Submitted the trip', 'Approved $303.00']);
  });

  it('can be returned with a note, corrected and submitted again', async () => {
    const v = await visitor();
    await v.submit();
    await v.as('daniel');
    expect((await v.decide({ decision: 'return', note: '' })).status).toBe(400);
    expect(find((await v.decide({ decision: 'return', note: 'Check the hotel number' })).body, v.trip.id)).toMatchObject({ status: 'returned', note: 'Check the hotel number' });
    await v.as('maya');
    expect(find((await v.submit()).body, v.trip.id)).toMatchObject({ status: 'submitted', note: null });
  });

  it('can start over', async () => {
    const v = await visitor();
    await v.add('dinner');
    const { body } = await v.send('POST', '/reset');
    expect(body.trips[0]!.receipts).toHaveLength(3);
  });
});

describe('signing in', () => {
  it('answers nobody before signing in, and refuses every change', async () => {
    const app = buildApp({ db });
    expect((await app.inject({ url: '/api/state' })).json()).toEqual({ user: null });
    expect((await app.inject({ method: 'POST', url: '/api/reset' })).statusCode).toBe(401);
  });

  it('never sends the password hash, and stores neither the password nor the cookie', async () => {
    const v = await visitor();
    expect(JSON.stringify(v.state)).not.toContain('passwordHash');
    expect((await db.select().from(users)).every((u) => !u.passwordHash.includes(DEMO_PASSWORD))).toBe(true);
    expect((await db.select().from(sessions)).some((s) => s.tokenHash === v.cookies.session)).toBe(false);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const v = await visitor();
    const wrong = await v.as('tomas', 'nope');
    const unknown = await v.as('nobody');
    expect(wrong).toEqual(unknown);
    expect(wrong).toMatchObject({ status: 401, body: { message: 'The email or the password isn’t right.' } });
  });

  it('closes the door after five failures, only for that email', async () => {
    const v = await visitor();
    for (let i = 0; i < 5; i++) expect((await v.as('priya', 'nope')).status).toBe(401);
    expect((await v.as('priya')).status).toBe(429);
    expect((await v.as('daniel')).status).toBe(200);
  });

  it('ends the session on the server when signing out', async () => {
    const v = await visitor();
    const { session } = v.cookies;
    await v.send('POST', '/sign-out');
    v.cookies.session = session!;
    expect((await v.send('GET', '/state')).body).toEqual({ user: null });
  });

  it('expires', async () => {
    const v = await visitor();
    await db.update(sessions).set({ expiresAt: sql`now() - interval '1 minute'` }).where(eq(sessions.sandboxId, v.cookies.sandbox!));
    expect((await v.add('lunch')).status).toBe(401);
  });

  it('shows the approver every trip that was submitted, and no drafts', async () => {
    const v = await visitor();
    const { body } = await v.as('daniel');
    expect(body.trips.map((t) => [t.employee, t.status])).toEqual([
      ['Tomás Lind', 'submitted'],
      ['Maya Torres', 'returned'],
      ['Priya Nair', 'submitted'],
      ['Maya Torres', 'approved'],
    ]);
  });

  it('keeps an employee out of a colleague’s trips', async () => {
    const v = await visitor();
    expect((await v.as('priya')).status).toBe(200);
    expect((await v.submit()).status).toBe(404);
    expect((await v.add('lunch')).status).toBe(404);
  });
});

describe('editing a receipt', () => {
  it('saves a correction and counts the field as confirmed', async () => {
    const v = await visitor();
    const hotel = v.trip.receipts[2]!;
    const { body } = await v.send('PATCH', `/receipts/${hotel.id}`, { number: 'F-220918' });
    const trip = find(body, v.trip.id);
    expect(trip.receipts[2]).toMatchObject({ number: 'F-220918', confirmed: ['number'] });
    expect(trip.events.at(-1)!.text).toBe('Changed The Quaking Aspen Inn: number from F-220917 to F-220918');
  });

  it('confirms a field without changing it, and only logs it once', async () => {
    const v = await visitor();
    const hotel = v.trip.receipts[2]!;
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
    await v.as('daniel');
    expect((await v.submit()).status).toBe(403);
    expect((await v.add('lunch')).status).toBe(403);
  });

  it('the second of two simultaneous submissions or decisions', async () => {
    const v = await visitor();
    expect((await Promise.all([v.submit(), v.submit()])).map((r) => r.status).sort()).toEqual([200, 409]);
    await v.as('daniel');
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
    expect((await b.send('GET', '/state')).body.trips[0]!.receipts).toHaveLength(3);
  });

  it('are removed after 24 hours', async () => {
    const [old, recent] = await Promise.all([visitor(), visitor()]);
    await db.update(sandboxes).set({ createdAt: sql`now() - interval '25 hours'` }).where(eq(sandboxes.id, old.cookies.sandbox!));
    await visitor();
    expect((await old.add('lunch')).status).toBe(401);
    expect((await recent.add('lunch')).status).toBe(200);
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
