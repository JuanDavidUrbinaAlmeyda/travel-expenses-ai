import { CATEGORIES, formatMoney, type RuleId, type TripResult, type TripView } from '@demo/shared';
import type { ReactNode } from 'react';
import { CATEGORY_LABEL, formatFullDay } from '../format.ts';
import { Figure, Stamp } from '../plano/index.ts';

const REASON: Partial<Record<RuleId, string>> = { 'not-covered': 'Not covered', 'meal-limit': 'Over the meal limit' };

function Line({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-4 ${className}`}>
      <dt>{label}</dt>
      <dd className="figures">{children}</dd>
    </div>
  );
}

const Rule = () => <div aria-hidden className="my-3 border-t border-dashed border-line-strong" />;

/** The settlement, printed like one more receipt. It is recalculated with every change. */
export function Slip({ trip, result }: { trip: TripView; result: TripResult }) {
  const { totals } = result;
  const counted = trip.receipts.filter((r) => result.receipts[r.id]!.status !== 'block');
  const byCategory = CATEGORIES.map((c) => ({ c, amount: counted.filter((r) => r.category === c).reduce((sum, r) => sum + (r.total ?? 0), 0) })).filter((x) => x.amount > 0);
  const byReason = new Map<RuleId, number>();
  for (const r of counted) for (const f of result.receipts[r.id]!.findings) if (f.amount) byReason.set(f.rule, (byReason.get(f.rule) ?? 0) + f.amount);
  const approved = trip.status === 'approved' ? trip.events.findLast((e) => e.text.startsWith('Approved')) : undefined;

  return (
    <div className="relative drop-shadow-[0_10px_18px_rgb(21_25_29/0.2)]">
      <section aria-labelledby="slip-title" className="torn bg-[#fdfcf7] px-5 pt-6 pb-9 font-mono text-sm">
        <h2 id="slip-title" className="text-center text-base font-semibold">
          Settlement
        </h2>
        <p className="text-center text-ink-soft">{trip.employee}</p>
        <Rule />
        <dl className="space-y-1.5">
          {byCategory.map(({ c, amount }) => (
            <Line key={c} label={CATEGORY_LABEL[c]}>
              {formatMoney(amount)}
            </Line>
          ))}
          {!byCategory.length && <Line label="No receipts yet">{formatMoney(0)}</Line>}
        </dl>
        {byReason.size > 0 && (
          <>
            <Rule />
            <dl className="space-y-1.5 text-bad">
              {[...byReason].map(([rule, amount]) => (
                <Line key={rule} label={REASON[rule] ?? rule}>
                  −{formatMoney(amount)}
                </Line>
              ))}
            </dl>
          </>
        )}
        <Rule />
        <dl>
          <Line label="To reimburse" className="items-baseline font-semibold">
            <span className="text-2xl">
              <Figure value={totals.reimburse} format={(n) => formatMoney(Math.round(n))} />
            </span>
          </Line>
          {totals.onHold > 0 && (
            <Line label="Blocked, not counted" className="mt-1.5 text-ink-soft">
              {formatMoney(totals.onHold)}
            </Line>
          )}
        </dl>
        {approved && (
          <div className="mt-5 text-center">
            <Stamp note={formatFullDay(approved.at)}>Approved</Stamp>
          </div>
        )}
      </section>
    </div>
  );
}
