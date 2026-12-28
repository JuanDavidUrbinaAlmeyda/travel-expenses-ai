import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzleLite } from 'drizzle-orm/pglite';
import { migrate as migrateLite } from 'drizzle-orm/pglite/migrator';
import pg from 'pg';

export type Db = PgDatabase<PgQueryResultHKT>;

const migrationsFolder = path.resolve(import.meta.dirname, '../drizzle');

/** PostgreSQL inside the process: nothing to install on a laptop, and a clean database for every test file. */
export async function openEmbedded(dataDir?: string): Promise<{ db: Db; close: () => Promise<void> }> {
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzleLite(client);
  await migrateLite(db, { migrationsFolder });
  return { db, close: () => client.close() };
}

export function openPostgres(connectionString: string): { db: Db; migrate: () => Promise<void>; close: () => Promise<void> } {
  const pool = new pg.Pool({ connectionString, max: 5 });
  const db = drizzlePg(pool);
  return { db, migrate: () => migratePg(db, { migrationsFolder }), close: () => pool.end() };
}
