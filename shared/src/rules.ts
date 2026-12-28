import { formatMoney } from './money.ts';
import { KEY_FIELDS, needsConfirmation, type ItemKind, type Receipt, type TripDates } from './domain.ts';

/**
 * The policy engine. The model only reads what a receipt says; everything that decides money is here, so it is
 * predictable and testable. The browser runs it for instant feedback and the server runs it again to decide.
 */

export type RuleId = 'incomplete' | 'outside-trip' | 'not-covered' | 'meal-limit' | 'duplicate';
export type Effect = 'block' | 'warn' | 'deduct';

export interface Finding {
  rule: RuleId;
  effect: Effect;
  message: string;
  /** Cents taken off, only when the effect is `deduct`. */
  amount: number;
}

export interface ReceiptResult {
  findings: Finding[];
  deducted: number;
  status: 'ok' | 'warn' | 'deduct' | 'block';
}

export interface TripInput extends TripDates {
  /** In the order they were added: the later receipt is the duplicate, and the one that goes over a limit. */
  receipts: Receipt[];
}

export interface TripResult {
  receipts: Record<string, ReceiptResult>;
  totals: { claimed: number; deducted: number; reimburse: number; onHold: number };
  canSubmit: boolean;
}

export interface Policy {
  mealLimitPerDay: number;
  notCovered: readonly ItemKind[];
}

export const POLICY: Policy = { mealLimitPerDay: 60_00, notCovered: ['alcohol', 'tobacco', 'personal'] };

const FIELD_LABEL = { merchant: 'merchant', date: 'date', total: 'total', number: 'receipt number' } as const;

const finding = (rule: RuleId, effect: Effect, message: string, amount = 0): Finding => ({ rule, effect, message, amount });
const listed = (words: string[]) => new Intl.ListFormat('en-US').format(words);
const same = (text: string | null) => (text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function incomplete(r: Receipt): Finding[] {
  if (!r.legible) return [finding('incomplete', 'block', 'This photo can’t be read. Remove it and add a clearer one.')];
  const missing = (['merchant', 'date', 'total'] as const).filter((f) => r[f] === null || r[f] === '');
  if (missing.length) return [finding('incomplete', 'block', `Add the ${listed(missing.map((f) => FIELD_LABEL[f]))} to continue.`)];
  const doubtful = KEY_FIELDS.filter((f) => needsConfirmation(r, f));
  if (doubtful.length) return [finding('incomplete', 'warn', `Check the ${listed(doubtful.map((f) => FIELD_LABEL[f]))} against the photo.`)];
  return [];
}

function outsideTrip(r: Receipt, trip: TripDates): Finding[] {
  if (!r.date || (r.date >= trip.startDate && r.date <= trip.endDate)) return [];
  return [finding('outside-trip', 'warn', 'The date is outside the trip. The approver will see this.')];
}

function notCovered(r: Receipt, policy: Policy): Finding[] {
  const items = r.items.filter((i) => policy.notCovered.includes(i.kind));
  const amount = Math.min(items.reduce((sum, i) => sum + i.amount, 0), r.total ?? 0);
  if (amount === 0) return [];
  return [finding('not-covered', 'deduct', `Not covered by the policy: ${listed(items.map((i) => i.description))}.`, amount)];
}

function duplicate(r: Receipt, earlier: Receipt[]): Finding[] {
  const sameMerchant = earlier.filter((e) => r.merchant && same(e.merchant) === same(r.merchant));
  if (sameMerchant.some((e) => same(r.number) && same(e.number) === same(r.number))) {
    return [finding('duplicate', 'block', 'This receipt is already in the trip.')];
  }
  const alike = sameMerchant.some((e) => (!same(r.number) || !same(e.number)) && r.date && e.date === r.date && e.total === r.total);
  return alike ? [finding('duplicate', 'warn', 'Another receipt has the same merchant, date and total.')] : [];
}

const isBlocked = (findings: Finding[]) => findings.some((f) => f.effect === 'block');
const deductions = (findings: Finding[]) => findings.reduce((sum, f) => sum + f.amount, 0);

function statusOf(findings: Finding[]): ReceiptResult['status'] {
  return (['block', 'deduct', 'warn'] as const).find((effect) => findings.some((f) => f.effect === effect)) ?? 'ok';
}

/** Always evaluates the whole trip, because one receipt can change the result of another. */
export function evaluateTrip(trip: TripInput, policy: Policy = POLICY): TripResult {
  const findings = new Map<string, Finding[]>();
  trip.receipts.forEach((r, i) => {
    const own = incomplete(r);
    findings.set(r.id, isBlocked(own) ? own : [...own, ...outsideTrip(r, trip), ...duplicate(r, trip.receipts.slice(0, i)), ...notCovered(r, policy)]);
  });

  // The meal limit goes last: it applies to what is left of each day after the other deductions.
  const mealsByDay = new Map<string, number>();
  for (const r of trip.receipts) {
    const own = findings.get(r.id)!;
    if (r.category !== 'meal' || !r.date || isBlocked(own)) continue;
    const before = mealsByDay.get(r.date) ?? 0;
    const after = before + (r.total ?? 0) - deductions(own);
    mealsByDay.set(r.date, after);
    const excess = after - Math.max(before, policy.mealLimitPerDay);
    if (excess > 0) own.push(finding('meal-limit', 'deduct', `Meals this day go over the ${formatMoney(policy.mealLimitPerDay)} limit.`, excess));
  }

  const totals = { claimed: 0, deducted: 0, reimburse: 0, onHold: 0 };
  const receipts: TripResult['receipts'] = {};
  for (const r of trip.receipts) {
    const own = findings.get(r.id)!;
    const blocked = isBlocked(own);
    const deducted = blocked ? 0 : deductions(own);
    receipts[r.id] = { findings: own, deducted, status: statusOf(own) };
    if (blocked) totals.onHold += r.total ?? 0;
    else {
      totals.claimed += r.total ?? 0;
      totals.deducted += deducted;
    }
  }
  totals.reimburse = totals.claimed - totals.deducted;
  return { receipts, totals, canSubmit: trip.receipts.length > 0 && Object.values(receipts).every((r) => r.status !== 'block') };
}
