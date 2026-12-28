import { describe, expect, it } from 'vitest';
import type { Receipt } from './domain.ts';
import { formatMoney, parseMoney } from './money.ts';
import { evaluateTrip } from './rules.ts';

const dates = { startDate: '2026-03-03', endDate: '2026-03-06' };
let next = 0;
const receipt = (over: Partial<Receipt> = {}): Receipt => ({
  id: `r${++next}`,
  legible: true,
  merchant: `Merchant ${next}`,
  date: '2026-03-04',
  total: 20_00,
  number: `N-${next}`,
  category: 'transport',
  items: [],
  confidence: { merchant: 0.99, date: 0.99, total: 0.99, number: 0.99 },
  confirmed: [],
  ...over,
});
const run = (...receipts: Receipt[]) => evaluateTrip({ ...dates, receipts });
const found = (result: ReturnType<typeof run>, r: Receipt) => result.receipts[r.id]!.findings.map((f) => `${f.rule}:${f.effect}`);

describe('incomplete', () => {
  it('blocks a receipt that cannot be read', () => {
    const r = receipt({ legible: false, merchant: null, date: null, total: null, number: null });
    expect(found(run(r), r)).toEqual(['incomplete:block']);
  });
  it.each(['merchant', 'date', 'total'] as const)('blocks when %s is missing', (field) => {
    const r = receipt({ [field]: null });
    expect(found(run(r), r)).toEqual(['incomplete:block']);
  });
  it('warns about a low-confidence field until a person confirms it', () => {
    const confidence = { merchant: 0.99, date: 0.99, total: 0.99, number: 0.84 };
    const doubtful = receipt({ confidence });
    expect(found(run(doubtful), doubtful)).toEqual(['incomplete:warn']);
    const confirmed = receipt({ confidence, confirmed: ['number'] });
    expect(found(run(confirmed), confirmed)).toEqual([]);
  });
  it('accepts a confidence exactly at the threshold', () => {
    const r = receipt({ confidence: { merchant: 0.85, date: 0.85, total: 0.85, number: 0.85 } });
    expect(found(run(r), r)).toEqual([]);
  });
});

describe('outside-trip', () => {
  it.each([
    ['2026-03-02', ['outside-trip:warn']],
    ['2026-03-03', []],
    ['2026-03-06', []],
    ['2026-03-07', ['outside-trip:warn']],
  ])('checks %s against March 3 to 6', (date, expected) => {
    const r = receipt({ date });
    expect(found(run(r), r)).toEqual(expected);
  });
});

describe('not-covered', () => {
  it('deducts only the items the policy does not cover', () => {
    const r = receipt({
      category: 'meal',
      total: 64_00,
      items: [
        { description: 'Dinner', amount: 50_00, kind: 'standard' },
        { description: 'Wine', amount: 14_00, kind: 'alcohol' },
      ],
    });
    expect(run(r).receipts[r.id]).toMatchObject({ deducted: 14_00, status: 'deduct' });
  });
  it('never deducts more than the receipt is worth', () => {
    const r = receipt({ total: 10_00, items: [{ description: 'Wine', amount: 14_00, kind: 'alcohol' }] });
    expect(run(r).receipts[r.id]!.deducted).toBe(10_00);
  });
});

describe('meal-limit', () => {
  it('takes the excess of the day from the later receipt', () => {
    const lunch = receipt({ category: 'meal', total: 25_00 });
    const dinner = receipt({ category: 'meal', total: 45_00 });
    const result = run(lunch, dinner);
    expect(result.receipts[lunch.id]!.deducted).toBe(0);
    expect(result.receipts[dinner.id]!.deducted).toBe(10_00);
  });
  it('applies after items that are not covered, and counts each day on its own', () => {
    const dinner = receipt({ category: 'meal', total: 74_00, items: [{ description: 'Beer', amount: 14_00, kind: 'alcohol' }] });
    const nextDay = receipt({ category: 'meal', total: 60_00, date: '2026-03-05' });
    const result = run(dinner, nextDay);
    expect(found(result, dinner)).toEqual(['not-covered:deduct']);
    expect(found(result, nextDay)).toEqual([]);
  });
  it('ignores blocked receipts', () => {
    const blocked = receipt({ category: 'meal', total: 60_00, merchant: null });
    const dinner = receipt({ category: 'meal', total: 60_00 });
    expect(run(blocked, dinner).receipts[dinner.id]!.deducted).toBe(0);
  });
});

describe('duplicate', () => {
  it('blocks the later receipt, whatever the spacing and case of the number', () => {
    const first = receipt({ merchant: 'Harbor Grill', number: 'A-1043' });
    const second = receipt({ merchant: 'HARBOR GRILL ', number: 'a 1043' });
    const result = run(first, second);
    expect(found(result, first)).toEqual([]);
    expect(found(result, second)).toEqual(['duplicate:block']);
  });
  it('only warns when a number is missing but everything else matches', () => {
    const first = receipt({ merchant: 'City Taxi' });
    const second = receipt({ merchant: 'City Taxi', number: null });
    expect(found(run(first, second), second)).toEqual(['duplicate:warn']);
  });
  it('accepts two purchases at the same place with different numbers', () => {
    const second = receipt({ merchant: 'City Taxi' });
    expect(found(run(receipt({ merchant: 'City Taxi' }), second), second)).toEqual([]);
  });
});

describe('totals', () => {
  it('keeps blocked receipts out of the claim', () => {
    const ok = receipt({ total: 18_50 });
    const wine = receipt({ total: 64_00, items: [{ description: 'Wine', amount: 14_00, kind: 'alcohol' }] });
    const blocked = receipt({ total: 30_00, date: null });
    const result = run(ok, wine, blocked);
    expect(result.totals).toEqual({ claimed: 82_50, deducted: 14_00, reimburse: 68_50, onHold: 30_00 });
    expect(result.canSubmit).toBe(false);
  });
  it('needs at least one receipt to submit', () => {
    expect(run().canSubmit).toBe(false);
    expect(run(receipt()).canSubmit).toBe(true);
  });
});

describe('money', () => {
  it.each([
    ['64', 64_00],
    ['64.5', 64_50],
    ['$64.00', 64_00],
    [' 1,204.99 ', 1204_99],
    ['-5', null],
    ['12.345', null],
    ['1,2', null],
    ['ten', null],
    ['', null],
  ])('reads %j', (text, expected) => expect(parseMoney(text)).toBe(expected));
  it('formats cents', () => expect(formatMoney(1204_99)).toBe('$1,204.99'));
});
