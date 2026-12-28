import { existsSync } from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import { buildApp } from './app.ts';
import { openEmbedded, openPostgres } from './db.ts';
import { claudeReader } from './reading/claude.ts';

const root = path.resolve(import.meta.dirname, '../..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

async function openDatabase() {
  if (!process.env.DATABASE_URL) return (await openEmbedded(process.env.DATA_DIR === 'memory' ? undefined : path.join(root, '.data'))).db;
  const { db, migrate } = openPostgres(process.env.DATABASE_URL);
  await migrate();
  return db;
}

const liveReading = process.env.LIVE_READING === 'true';
const app = buildApp({ db: await openDatabase(), liveReader: liveReading ? claudeReader() : undefined });

// After `npm run build`, this server also serves the screens.
const dist = path.join(root, 'web/dist');
if (existsSync(dist)) app.register(fastifyStatic, { root: dist });

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: '127.0.0.1' });
console.log(`API on http://127.0.0.1:${port} · ${liveReading ? 'reading receipts with Claude' : 'sample receipts only'}`);
