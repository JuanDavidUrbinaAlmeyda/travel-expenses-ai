/**
 * Reads every sample receipt with the real models and saves the results the public demo shows.
 * It makes paid API calls: `npm run readings:record -w api`, with ANTHROPIC_API_KEY set or in .env.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { claudeReader } from '../src/reading/claude.ts';
import type { ReadingResult } from '../src/reading/reader.ts';

const env = path.resolve(import.meta.dirname, '../../.env');
if (existsSync(env)) process.loadEnvFile(env);

const samples = path.resolve(import.meta.dirname, '../../web/public/samples');
const output = path.resolve(import.meta.dirname, '../src/reading/readings.json');
const reader = claudeReader();

const files = (await readdir(samples)).filter((f) => f.endsWith('.jpg')).sort();
const entries = await Promise.all(
  files.map(async (file): Promise<[string, ReadingResult]> => {
    const { reading, trace } = await reader.read(await readFile(path.join(samples, file)), 'image/jpeg');
    return [path.basename(file, '.jpg'), { reading, trace: { ...trace, source: 'recorded' } }];
  }),
);
await writeFile(output, `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`);
for (const [id, { reading, trace }] of entries) {
  console.log(id.padEnd(14), reading.merchant, reading.date, reading.total, reading.number, trace.steps.map((s) => `${s.model} $${s.costUsd.toFixed(4)}`).join(' + '));
}
