import { formatMoney, type DecisionBody, type Role, type TripResult, type TripView } from '@demo/shared';
import { useId, useState } from 'react';
import { Button } from './ui.tsx';

interface Props {
  trip: TripView;
  result: TripResult;
  role: Role;
  busy: boolean;
  onSubmit: () => void;
  onDecide: (body: DecisionBody) => void;
  onRole: (role: Role) => void;
}

function Total({ label, amount, tone = '' }: { label: string; amount: string; tone?: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft sm:text-sm">{label}</dt>
      <dd className={`figures font-semibold sm:text-lg ${tone}`}>{amount}</dd>
    </div>
  );
}

export function ActionBar({ trip, result, role, busy, onSubmit, onDecide, onRole }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const noteId = useId();
  const { claimed, deducted, reimburse, onHold } = result.totals;
  const blocked = Object.values(result.receipts).filter((r) => r.status === 'block').length;
  const canEdit = role === 'employee' && (trip.status === 'draft' || trip.status === 'returned');
  const canDecide = role === 'approver' && trip.status === 'submitted';

  return (
    <section aria-label="Totals and actions" className="sticky bottom-0 z-10 border-t border-line-strong bg-sheet shadow-[0_-6px_18px_rgb(23_33_43/0.08)]">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        {canDecide && note !== null && (
          <form
            className="mb-3 border-b border-line pb-4"
            onSubmit={(e) => {
              e.preventDefault();
              onDecide({ decision: 'return', note: note.trim() });
            }}
          >
            <label htmlFor={noteId} className="text-sm font-semibold">
              What does {trip.employee.split(' ')[0]} need to fix?
            </label>
            <div className="mt-1 flex flex-col gap-3 sm:flex-row">
              <input id={noteId} autoFocus required minLength={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="h-11 rounded-control sm:flex-1 border border-line-strong px-3 hover:border-pen" />
              <div className="flex gap-3">
                <Button type="submit" look="primary" disabled={busy || note.trim().length < 3}>
                  Return trip
                </Button>
                <Button onClick={() => setNote(null)}>Cancel</Button>
              </div>
            </div>
          </form>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <dl className="flex justify-between gap-4 sm:justify-start sm:gap-8">
            <Total label="Claimed" amount={formatMoney(claimed)} />
            {deducted > 0 && <Total label="Deducted" amount={`−${formatMoney(deducted)}`} tone="text-pencil" />}
            {onHold > 0 && <Total label="Blocked" amount={formatMoney(onHold)} tone="text-ink-soft" />}
            <Total label="To reimburse" amount={formatMoney(reimburse)} />
          </dl>
          {canEdit && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              {blocked > 0 && <p className="text-sm text-pencil sm:max-w-56 sm:text-right">Fix or remove {blocked === 1 ? 'the blocked receipt' : `the ${blocked} blocked receipts`} to submit.</p>}
              <Button look="primary" disabled={busy || !result.canSubmit} onClick={onSubmit}>
                {trip.status === 'returned' ? 'Submit again' : 'Submit for approval'}
              </Button>
            </div>
          )}
          {role === 'employee' && trip.status === 'submitted' && (
            <Button look="primary" disabled={busy} onClick={() => onRole('approver')}>
              Continue as the approver
            </Button>
          )}
          {canDecide && note === null && (
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <Button disabled={busy} onClick={() => setNote('')}>
                Return
              </Button>
              <Button look="primary" disabled={busy} onClick={() => onDecide({ decision: 'approve' })}>
                Approve {formatMoney(reimburse)}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
