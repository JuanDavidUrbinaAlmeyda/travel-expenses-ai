import { existsSync } from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import { buildApp } from './app.ts';
import { seedPeople } from './auth.ts';
import { openEmbedded, openPostgres } from './db.ts';
import { claudeReader } from './reading/claude.ts';

const root = path.resolve(import.meta.dirname, '../..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

async function openDatabase() {
  if (!process.env.DATABASE_URL) return (await openEmbedded(process.env.DATA_DIR === 'memory' ? undefined : path.join(root, 'api/.data'))).db;
  const { db, migrate } = openPostgres(process.env.DATABASE_URL);
  await migrate();
  return db;
}

const liveReading = process.env.LIVE_READING === 'true';
const db = await openDatabase();
await seedPeople(db);
const app = buildApp({ db, liveReader: liveReading ? claudeReader() : undefined });

// After `npm run build`, this server also serves the screens.
const dist = path.join(root, 'web/dist');
if (existsSync(dist)) {
  app.register(fastifyStatic, { root: dist });
  // Every screen has its own address, and the browser draws them all.
  app.setNotFoundHandler((request, reply) =>
    request.method === 'GET' && !request.url.startsWith('/api/') ? reply.sendFile('index.html') : reply.code(404).send({ message: 'That address doesn’t exist.' }),
  );
}

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: '127.0.0.1' });
console.log(`API on http://127.0.0.1:${port} · ${liveReading ? 'reading receipts with Claude' : 'sample receipts only'}`);
