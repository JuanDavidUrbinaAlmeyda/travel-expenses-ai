import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { claudeReader } from '../src/reading/claude.ts';

const output = (number = 0.99) => ({
  legible: true,
  merchant: 'Bean & Barrow Cafe',
  date: '2026-03-04',
  total: 16.4,
  number: '009314',
  category: 'meal',
  items: [{ description: 'Iced tea', amount: 3.75, kind: 'standard' }],
  confidence: { merchant: 0.99, date: 0.99, total: 0.99, number },
});
const reply = (parsed_output: unknown, stop_reason = 'end_turn') => ({ stop_reason, parsed_output, usage: { input_tokens: 2000, output_tokens: 400 } });

function readerWith(...replies: unknown[]) {
  const parse = vi.fn();
  replies.forEach((r) => (r instanceof Error ? parse.mockRejectedValueOnce(r) : parse.mockResolvedValueOnce(r)));
  const read = () => claudeReader({ beta: { messages: { parse } } } as unknown as Anthropic).read(new Uint8Array([1]), 'image/png');
  return { read, models: () => parse.mock.calls.map(([request]) => request.model) };
}

describe('claudeReader', () => {
  it('stops at the first model when it is sure', async () => {
    const { read, models } = readerWith(reply(output()));
    const { reading, trace } = await read();
    expect(models()).toEqual(['claude-haiku-5-5']);
    expect(reading).toMatchObject({ total: 16_40, items: [{ amount: 3_75 }] });
    expect(trace.steps[0]!.costUsd).toBeCloseTo(0.0004, 6);
  });

  it('asks the stronger model when a key field is doubtful', async () => {
    const { read, models } = readerWith(reply(output(0.6)), reply(output(0.95)));
    const { reading, trace } = await read();
    expect(models()).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-6']);
    expect(reading.confidence.number).toBe(0.95);
    expect(trace.steps).toHaveLength(2);
  });

  it.each([['a cut-off answer', reply(null, 'max_tokens')], ['a failed request', new Error('overloaded')]])('gives a clear message after %s', async (_name, first) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(readerWith(first).read()).rejects.toMatchObject({ status: 502 });
  });
});
