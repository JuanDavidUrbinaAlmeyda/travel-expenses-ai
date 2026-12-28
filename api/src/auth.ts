import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DEMO_PASSWORD, DEMO_PEOPLE, type SignInBody } from '@demo/shared';
import { and, count, eq, gt, lt, sql } from 'drizzle-orm';
import type { Db } from './db.ts';
import { UserError } from './errors.ts';
import { sandboxes, sessions, signInFailures, users } from './schema.ts';

export const SESSION_HOURS = 8;
const MAX_FAILURES = 5;
const WINDOW = sql`now() - interval '5 minutes'`;

const derive = promisify(scrypt) as (password: string, salt: string, length: number) => Promise<Buffer>;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt, 32)).toString('hex')}`;
}

async function matches(password: string, stored: string) {
  const [salt = '', hash = ''] = stored.split(':');
  return timingSafeEqual(await derive(password, salt, 32), Buffer.from(hash, 'hex'));
}

/** Compared when the email doesn't exist, so the answer takes the same time either way. */
const decoy = hashPassword(randomBytes(16).toString('hex'));

/** Safe to run on every start: people who already exist are left alone. */
export async function seedPeople(db: Db) {
  const existing = new Set((await db.select({ email: users.email }).from(users)).map((u) => u.email));
  const missing = DEMO_PEOPLE.filter((p) => !existing.has(p.email));
  if (!missing.length) return;
  const rows = await Promise.all(missing.map(async (p) => ({ ...p, passwordHash: await hashPassword(DEMO_PASSWORD) })));
  await db.insert(users).values(rows).onConflictDoNothing();
}

/** Checks the password. Too many failures for one email from one address close the door for a few minutes. */
export async function checkPassword(db: Db, { email, password }: SignInBody, address: string) {
  const key = `${email} ${address}`;
  await db.delete(signInFailures).where(lt(signInFailures.createdAt, WINDOW));
  const [failures] = await db.select({ n: count() }).from(signInFailures).where(and(eq(signInFailures.key, key), gt(signInFailures.createdAt, WINDOW)));
  if ((failures?.n ?? 0) >= MAX_FAILURES) throw new UserError(429, 'Too many attempts. Wait five minutes and try again.');
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const ok = await matches(password, user?.passwordHash ?? (await decoy));
  if (!user || !ok) {
    await db.insert(signInFailures).values({ key });
    throw new UserError(401, 'The email or the password isn’t right.');
  }
  await db.delete(signInFailures).where(eq(signInFailures.key, key));
  const { passwordHash: _, ...person } = user;
  return person;
}

/** Returns the token for the cookie. Only its hash is stored. */
export async function startSession(db: Db, userId: string, sandboxId: string) {
  const token = randomBytes(32).toString('base64url');
  await db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, sandboxId, expiresAt: new Date(Date.now() + SESSION_HOURS * 3_600_000) });
  return token;
}

export async function findSession(db: Db, token: string | undefined) {
  if (!token) return undefined;
  const [row] = await db
    .select({ user: { id: users.id, email: users.email, name: users.name, role: users.role, job: users.job }, sandboxId: sandboxes.id })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(sandboxes, eq(sandboxes.id, sessions.sandboxId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`now()`)));
  return row;
}

/** Who is asking and which copy of the data is theirs. */
export type Visitor = NonNullable<Awaited<ReturnType<typeof findSession>>>;

export async function endSession(db: Db, token: string | undefined) {
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
