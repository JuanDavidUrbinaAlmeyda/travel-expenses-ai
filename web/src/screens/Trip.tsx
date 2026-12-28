import { DEMO_PASSWORD, DEMO_PEOPLE, evaluateTrip, formatMoney, POLICY, type AppState, type ReceiptView, type TripResult, type TripView } from '@demo/shared';
import { ArrowLeft, ArrowRight, Check, ChevronRight, History, Plus, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { api } from '../api.ts';
import { CATEGORY_LABEL, daysOf, firstName, formatDay, formatRange, formatShortWeekday, formatTime, formatWeekday, plural } from '../format.ts';
import { AddReceipt } from '../parts/AddReceipt.tsx';
import { paperUrl } from '../parts/Papers.tsx';
import { Slip } from '../parts/Slip.tsx';
import { Mark, StatusTag } from '../parts/status.tsx';
import { Button, Dialog, Figure, Meter, Notice, PageBand, PageBody, Panel, TextareaField } from '../plano/index.ts';
import type { Run } from '../useDemo.ts';

interface Group {
  key: string;
  title: string;
  hint?: string;
  receipts: ReceiptView[];
}

/** A trip is read day by day. What doesn't belong to a day goes at the end. */
function groupByDay(trip: TripView): Group[] {
  const days = daysOf(trip.startDate, trip.endDate).map((d) => ({ key: d, title: formatWeekday(d), receipts: trip.receipts.filter((r) => r.date === d) }));
  const outside = trip.receipts.filter((r) => r.date && (r.date < trip.startDate || r.date > trip.endDate));
  const undated = trip.receipts.filter((r) => !r.date);
  return [
    ...days,
    { key: 'outside', title: 'Outside the trip', hint: 'Dated before it started or after it ended', receipts: outside },
    { key: 'undated', title: 'Without a date', hint: 'The photo can’t be read', receipts: undated },
  ].filter((g) => g.receipts.length > 0);
}

function DayStrip({ trip }: { trip: TripView }) {
  return (
    <Panel className="overflow-hidden">
      <ol aria-label="Days of the trip" className="flex divide-x divide-line overflow-x-auto">
        {daysOf(trip.startDate, trip.endDate).map((d) => {
          const own = trip.receipts.filter((r) => r.date === d);
          const spent = own.reduce((sum, r) => sum + (r.total ?? 0), 0);
          return (
            <li key={d} className="min-w-20 flex-1 px-3 py-4 sm:px-5">
              <span className="block text-sm text-ink-soft">{formatShortWeekday(d)}</span>
              <span className={`wide block text-xl sm:text-2xl ${own.length ? '' : 'text-ink-soft'}`}>{formatDay(d).split(' ')[1]}</span>
              <span className={`figures mt-1 block text-sm ${own.length ? 'font-semibold' : 'text-ink-soft'}`}>{own.length ? formatMoney(spent) : 'Nothing'}</span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function ReceiptRow({ trip, receipt, result }: { trip: TripView; receipt: ReceiptView; result: TripResult }) {
  const own = result.receipts[receipt.id]!;
  const blocked = own.status === 'block';
  return (
    <li>
      <Link href={`/trips/${trip.id}/receipts/${receipt.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-accent-wash sm:px-6">
        <span className="h-20 w-16 shrink-0 overflow-hidden rounded-[3px] border border-line bg-canvas">
          <img src={paperUrl(receipt)} alt="" className="w-full transition-transform duration-300 ease-settle group-hover:-translate-y-1" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{receipt.merchant ?? 'Unreadable receipt'}</span>
          <span className="block text-sm text-ink-soft">
            {CATEGORY_LABEL[receipt.category]}
            {receipt.number && <span className="font-mono"> {receipt.number}</span>}
          </span>
          {own.findings.map((f) => (
            <span key={f.rule} className={`mt-1 block text-sm ${f.effect === 'warn' ? '' : 'text-bad'}`}>
              {f.message}
            </span>
          ))}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-2">
          <span className={`figures font-semibold ${blocked ? 'struck' : ''}`}>{receipt.total === null ? 'No total' : formatMoney(receipt.total)}</span>
          <Mark {...own} />
        </span>
        <ChevronRight size={18} aria-hidden className="hidden shrink-0 text-ink-soft sm:block" />
      </Link>
    </li>
  );
}

function DayPanel({ trip, group, result }: { trip: TripView; group: Group; result: TripResult }) {
  // Against the daily limit counts what is left of each meal after the items that aren't covered.
  const meals = group.receipts
    .filter((r) => r.category === 'meal' && result.receipts[r.id]!.status !== 'block')
    .reduce((sum, r) => sum + (r.total ?? 0) - (result.receipts[r.id]!.findings.find((f) => f.rule === 'not-covered')?.amount ?? 0), 0);
  const limit = `${formatMoney(meals)} of ${formatMoney(POLICY.mealLimitPerDay)}`;
  return (
    <Panel aria-labelledby={`day-${group.key}`} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 id={`day-${group.key}`} className="wide text-lg">
            {group.title}
          </h2>
          {group.hint && <p className="text-sm text-ink-soft">{group.hint}</p>}
        </div>
        {meals > 0 && (
          <div className="w-52 text-sm">
            <p className="mb-2 flex justify-between gap-3">
              <span className="text-ink-soft">Meals</span> <span className="figures">{limit}</span>
            </p>
            <Meter value={meals} limit={POLICY.mealLimitPerDay} label={`Meals: ${limit} allowed for the day`} />
          </div>
        )}
      </div>
      <ul className="divide-y divide-line">
        {group.receipts.map((r) => (
          <ReceiptRow key={r.id} {...{ trip, result }} receipt={r} />
        ))}
      </ul>
    </Panel>
  );
}

function ReturnForm({ name, busy, onReturn, onCancel }: { name: string; busy: boolean; onReturn: (note: string) => void; onCancel: () => void }) {
  const [note, setNote] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onReturn(note);
  };
  return (
    <form onSubmit={submit}>
      <TextareaField id="note" label={`What does ${name} need to fix?`} required minLength={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mt-5 flex justify-end gap-3">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" look="primary" disabled={busy || note.trim().length < 3}>
          Return trip
        </Button>
      </div>
    </form>
  );
}

export function Trip({ state, trip, busy, run }: { state: AppState; trip: TripView; busy: boolean; run: Run }) {
  const [, navigate] = useLocation();
  const [open, setOpen] = useState<'add' | 'history' | 'return' | null>(null);
  const result = evaluateTrip(trip);
  const { totals } = result;
  const isEmployee = state.user.role === 'employee';
  const editable = isEmployee && (trip.status === 'draft' || trip.status === 'returned');
  const blocked = Object.values(result.receipts).filter((r) => r.status === 'block').length;
  const name = firstName(trip.employee);

  /** The same browser can play both sides, so the visitor can follow the trip to the other one. */
  const other = isEmployee ? DEMO_PEOPLE.find((p) => p.role === 'approver')! : DEMO_PEOPLE.find((p) => p.name === trip.employee);
  const switchSides = other && (
    <Button className="w-full" disabled={busy} onClick={() => void run(() => api.signIn({ email: other.email, password: DEMO_PASSWORD }))}>
      Continue as {firstName(other.name)}, the {other.role} <ArrowRight size={16} aria-hidden />
    </Button>
  );

  return (
    <>
      <PageBand
        title={trip.title}
        before={
          <Link href="/" className="mb-3 inline-flex min-h-8 items-center gap-2 rounded-control text-sm font-semibold text-on-deep-soft hover:text-on-deep">
            <ArrowLeft size={16} aria-hidden /> {isEmployee ? 'All trips' : 'Approvals'}
          </Link>
        }
        meta={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <StatusTag status={trip.status} />
            {formatRange(trip.startDate, trip.endDate)}
            {!isEmployee && <span>{trip.employee}</span>}
          </span>
        }
        aside={
          // On a wide screen the settlement is already in sight.
          <p className="lg:hidden">
            <span className="block text-sm text-on-deep-soft">To reimburse</span>
            <span className="wide text-3xl sm:text-4xl">
              <Figure value={totals.reimburse} format={(n) => formatMoney(Math.round(n))} />
            </span>
          </p>
        }
      />
      <PageBody className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <DayStrip trip={trip} />
          {trip.note && (
            <Notice tone="bad" icon={<Undo2 size={18} aria-hidden className="text-bad" />}>
              <span className="font-semibold">Daniel returned this trip:</span> {trip.note}
            </Notice>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-ink-soft">{plural(trip.receipts.length, 'receipt')}</p>
            <div className="flex gap-2">
              <Button look="quiet" onClick={() => setOpen('history')}>
                <History size={18} aria-hidden /> History
              </Button>
              {editable && (
                <Button look="primary" onClick={() => setOpen('add')}>
                  <Plus size={18} aria-hidden /> Add receipt
                </Button>
              )}
            </div>
          </div>
          {groupByDay(trip).map((g) => (
            <DayPanel key={g.key} group={g} {...{ trip, result }} />
          ))}
          {trip.receipts.length === 0 && (
            <Panel className="p-6 sm:p-8">
              <h2 className="wide text-xl">Start with a receipt</h2>
              <p className="mt-2 text-ink-soft">The photo is read for you, and the policy checks it right away.</p>
            </Panel>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          <Slip trip={trip} result={result} />
          {editable && (
            <>
              {blocked > 0 && <Notice tone="bad">{plural(blocked, 'receipt is', 'receipts are')} blocked. Fix or remove {blocked === 1 ? 'it' : 'them'} to submit.</Notice>}
              <Button look="primary" className="w-full" disabled={busy || !result.canSubmit} onClick={() => void run(() => api.submit(trip.id))}>
                {trip.status === 'returned' ? 'Submit again' : 'Submit for approval'}
              </Button>
            </>
          )}
          {isEmployee && trip.status === 'submitted' && (
            <>
              <Notice>Daniel has to approve it now. It can’t be changed during the review.</Notice>
              {switchSides}
            </>
          )}
          {!isEmployee && trip.status === 'submitted' && (
            <>
              <Button look="primary" className="w-full" disabled={busy} onClick={() => void run(() => api.decide(trip.id, { decision: 'approve' }))}>
                <Check size={18} aria-hidden /> Approve {formatMoney(totals.reimburse)}
              </Button>
              <Button className="w-full" disabled={busy} onClick={() => setOpen('return')}>
                <Undo2 size={18} aria-hidden /> Return to {name}
              </Button>
            </>
          )}
          {!isEmployee && trip.status !== 'submitted' && switchSides}
        </div>
      </PageBody>

      <AddReceipt
        open={open === 'add'}
        samples={state.samples}
        liveReading={state.liveReading}
        busy={busy}
        onClose={() => setOpen(null)}
        onAdd={(body) =>
          void run(() => api.add(trip.id, body)).then((next) => {
            setOpen(null);
            const added = next?.trips.find((t) => t.id === trip.id)?.receipts.at(-1);
            if (added) navigate(`/trips/${trip.id}/receipts/${added.id}`, { state: { fresh: true } });
          })
        }
      />
      <Dialog open={open === 'return'} title="Return the trip" onClose={() => setOpen(null)}>
        <ReturnForm name={name} busy={busy} onCancel={() => setOpen(null)} onReturn={(note) => void run(() => api.decide(trip.id, { decision: 'return', note })).then(() => setOpen(null))} />
      </Dialog>
      <Dialog open={open === 'history'} side="right" title="History" onClose={() => setOpen(null)}>
        <ol className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-0.5 before:bg-line">
          {trip.events.toReversed().map((e) => (
            <li key={e.id} className="relative pl-7">
              <span aria-hidden className="absolute top-1.5 left-0 size-3 rounded-full border-[3px] border-accent bg-surface" />
              <p className="text-sm">
                <span className="font-semibold">{e.actor}</span> {e.text.charAt(0).toLowerCase() + e.text.slice(1)}
              </p>
              <time dateTime={e.at} className="text-sm text-ink-soft">
                {formatTime(e.at)}
              </time>
            </li>
          ))}
        </ol>
      </Dialog>
    </>
  );
}
