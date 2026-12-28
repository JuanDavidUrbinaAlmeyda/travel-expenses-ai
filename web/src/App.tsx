import { evaluateTrip, formatMoney, type AppState, type EditReceiptBody, type Role, type TripView } from '@demo/shared';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from './api.ts';
import { ActionBar } from './components/ActionBar.tsx';
import { AddReceipt } from './components/AddReceipt.tsx';
import { Header } from './components/Header.tsx';
import { ReceiptList } from './components/ReceiptList.tsx';
import { ReceiptReview } from './components/ReceiptReview.tsx';
import { Button, StatusTag } from './components/ui.tsx';
import { formatRange, formatTime } from './format.ts';
import { useDemo } from './useDemo.ts';

/** The open receipt lives in the address, so the phone's back button returns to the list. */
function useOpenReceipt() {
  const read = () => location.hash.slice(1) || null;
  const [open, setOpen] = useState(read);
  useEffect(() => {
    const update = () => setOpen(read());
    addEventListener('popstate', update);
    return () => removeEventListener('popstate', update);
  }, []);
  const go = (id: string | null) => {
    if (id === read()) return;
    history.pushState(null, '', id ? `#${id}` : location.pathname);
    setOpen(id);
  };
  return [open, go] as const;
}

function Trips({ trips, current, onPick }: { trips: TripView[]; current: string; onPick: (id: string) => void }) {
  return (
    <nav aria-label="Trips" className="mb-6">
      <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {trips.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              aria-current={t.id === current || undefined}
              onClick={() => onPick(t.id)}
              className={`flex w-full items-center justify-between gap-6 rounded-control border bg-sheet px-4 py-2.5 text-left transition-colors duration-150 ${t.id === current ? 'border-pen outline-1 outline-pen' : 'border-line hover:border-pen'}`}
            >
              <span>
                <span className="block font-semibold">{t.title}</span>
                <span className="block text-sm text-ink-soft">
                  {t.employee}, {formatMoney(evaluateTrip(t).totals.reimburse)}
                </span>
              </span>
              <StatusTag status={t.status} />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function History({ trip }: { trip: TripView }) {
  return (
    <details className="mt-6 max-w-3xl">
      <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-pen">History ({trip.events.length})</summary>
      <ol className="mt-1 space-y-2 text-sm">
        {trip.events.map((e) => (
          <li key={e.id} className="grid gap-x-4 sm:grid-cols-[9rem_1fr]">
            <time dateTime={e.at} className="text-ink-soft">
              {formatTime(e.at)}
            </time>
            <span>
              <span className="font-semibold">{e.actor}</span> {e.text.charAt(0).toLowerCase() + e.text.slice(1)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Loading() {
  return (
    <main aria-busy="true" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <p className="sr-only">Opening the demo</p>
      <div className="h-8 w-64 animate-pulse rounded-control bg-line" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[24rem_1fr]">
        <div className="h-96 animate-pulse rounded-sheet bg-sheet" />
        <div className="hidden h-96 animate-pulse rounded-sheet bg-sheet lg:block" />
      </div>
    </main>
  );
}

export function App() {
  const { state, error, busy, run, dismissError } = useDemo();
  const [tripId, setTripId] = useState<string | null>(null);
  const [open, go] = useOpenReceipt();
  const [draft, setDraft] = useState<{ id: string; changes: EditReceiptBody } | null>(null);

  if (!state) {
    if (!error) return <Loading />;
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-2xl font-semibold">The demo couldn’t open</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Button look="primary" className="mt-6" disabled={busy} onClick={() => void run(api.state)}>
          Try again
        </Button>
      </main>
    );
  }

  const trip = state.trips.find((t) => t.id === tripId) ?? state.trips.find((t) => t.status === 'submitted') ?? state.trips[0];
  const changeRole = (role: Role) => {
    go(null);
    // Follow the trip across roles: the approver lands on the one that was just submitted.
    setTripId(state.trips.length === 1 ? (state.trips[0]?.id ?? null) : null);
    void run(() => api.role(role));
  };
  const reset = () => {
    go(null);
    setTripId(null);
    void run(api.reset);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <Header role={state.role} busy={busy} onRole={changeRole} onReset={reset} />
      <div aria-live="polite">
        {error && (
          <div className="bg-pencil text-white">
            <p className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-sm font-semibold sm:px-6">
              {error}
              <button type="button" aria-label="Dismiss" onClick={dismissError} className="grid size-10 place-items-center focus-visible:outline-white">
                <X size={18} aria-hidden />
              </button>
            </p>
          </div>
        )}
      </div>
      {trip ? (
        <Trip key={trip.id} {...{ state, trip, busy, run, open, go, draft, setDraft }} onTrip={setTripId} onRole={changeRole} />
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-16 sm:px-6">
          <h1 className="text-2xl font-semibold">There are no trips here</h1>
          <p className="mt-2 text-ink-soft">Submitted trips show up here for approval.</p>
        </main>
      )}
    </div>
  );
}

interface TripProps extends Pick<ReturnType<typeof useDemo>, 'busy' | 'run'> {
  state: AppState;
  trip: TripView;
  open: string | null;
  go: (id: string | null) => void;
  draft: { id: string; changes: EditReceiptBody } | null;
  setDraft: (draft: { id: string; changes: EditReceiptBody } | null) => void;
  onTrip: (id: string) => void;
  onRole: (role: Role) => void;
}

function Trip({ state, trip, busy, run, open, go, draft, setDraft, onTrip, onRole }: TripProps) {
  // What is being typed counts right away in the marks and the totals, before it is saved.
  const receipts = trip.receipts.map((r) => (r.id === draft?.id ? { ...r, ...draft.changes, number: draft.changes.number ?? r.number } : r));
  const result = evaluateTrip({ ...trip, receipts });
  const live = { ...trip, receipts };

  const editable = state.role === 'employee' && (trip.status === 'draft' || trip.status === 'returned');
  const chosen = trip.receipts.find((r) => r.id === open);
  // On a wide screen something is always open: the first receipt that needs attention.
  const shown = chosen ?? trip.receipts.find((r) => result.receipts[r.id]!.status !== 'ok') ?? trip.receipts[0];

  const save = (id: string, changes: EditReceiptBody) => void run(() => api.edit(id, changes)).then(() => setDraft(null));

  return (
    <>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        {/* On a phone an open receipt replaces the trip's heading, but the page still needs one. */}
        {chosen && <h1 className="sr-only lg:hidden">{trip.title}</h1>}
        <div className={chosen ? 'hidden lg:block' : ''}>
          {state.role === 'approver' && <Trips trips={state.trips} current={trip.id} onPick={(id) => (go(null), onTrip(id))} />}
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-2xl font-semibold">{trip.title}</h1>
            {state.role === 'employee' && <StatusTag status={trip.status} />}
            <p className="w-full text-ink-soft">
              {formatRange(trip.startDate, trip.endDate)}, {trip.employee}
            </p>
          </div>
          {trip.note && (
            <p className="mb-5 max-w-3xl rounded-control bg-pencil-wash px-4 py-3">
              <span className="font-semibold">Daniel returned this trip:</span> {trip.note}
            </p>
          )}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[24rem_1fr]">
          <div className={`rounded-sheet bg-sheet ${chosen ? 'hidden lg:block' : ''}`}>
            <h2 className="px-4 pt-4 pb-1 font-semibold">Receipts</h2>
            <ReceiptList trip={live} result={result} selected={shown?.id ?? null} onSelect={go} />
            {editable && (
              <AddReceipt
                samples={state.samples}
                liveReading={state.liveReading}
                busy={busy}
                onAdd={(body) =>
                  void run(() => api.add(trip.id, body)).then((next) => {
                    const added = next?.trips.find((t) => t.id === trip.id)?.receipts.at(-1);
                    if (added) go(added.id);
                  })
                }
              />
            )}
          </div>
          {shown && (
            <div className={`rounded-sheet bg-sheet ${chosen ? '' : 'hidden lg:block'}`}>
              <ReceiptReview
                key={shown.id}
                receipt={shown}
                result={result.receipts[shown.id]!}
                editable={editable}
                busy={busy}
                onDraft={(changes) => setDraft({ id: shown.id, changes })}
                onSave={(changes) => save(shown.id, changes)}
                onRemove={() => void run(() => api.remove(shown.id)).then((next) => next && go(null))}
                onBack={() => go(null)}
              />
            </div>
          )}
        </div>
        <div className={chosen ? 'hidden lg:block' : ''}>
          <History trip={trip} />
        </div>
      </main>
      <ActionBar
        {...{ trip, result, busy, onRole }}
        role={state.role}
        onSubmit={() => void run(() => api.submit(trip.id)).then((next) => next && go(null))}
        onDecide={(body) => void run(() => api.decide(trip.id, body)).then((next) => next && go(null))}
      />
    </>
  );
}
