import { type AppState } from '@demo/shared';
import { BookOpenCheck, Luggage, Stamp as StampIcon, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, Route, Switch, useLocation } from 'wouter';
import { api } from './api.ts';
import { AppShell, Button, PageBand, PageBody, Panel } from './plano/index.ts';
import { REVISION } from './revision.ts';
import { Home } from './screens/Home.tsx';
import { Policy } from './screens/Policy.tsx';
import { Receipt } from './screens/Receipt.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { Trip } from './screens/Trip.tsx';
import { useDemo, type Run } from './useDemo.ts';

function Loading() {
  return (
    <div aria-busy="true" className="min-h-dvh bg-deep">
      <p className="sr-only">Opening the demo</p>
    </div>
  );
}

function Missing() {
  return (
    <>
      <PageBand title="This page isn’t here" />
      <PageBody>
        <Panel className="p-6">
          <p>The trip or the receipt may have been removed, or it belongs to someone else.</p>
          <Link href="/" className="mt-4 inline-block font-semibold text-accent underline underline-offset-4">
            Go to the start
          </Link>
        </Panel>
      </PageBody>
    </>
  );
}

function Screens({ state, busy, run }: { state: AppState; busy: boolean; run: Run }) {
  const findTrip = (id: string) => state.trips.find((t) => t.id === id);
  return (
    <Switch>
      <Route path="/">
        <Home state={state} />
      </Route>
      <Route path="/policy">
        <Policy busy={busy} run={run} />
      </Route>
      <Route path="/trips/:id">
        {({ id }) => {
          const trip = findTrip(id);
          return trip ? <Trip key={trip.id} {...{ state, trip, busy, run }} /> : <Missing />;
        }}
      </Route>
      <Route path="/trips/:id/receipts/:receiptId">
        {({ id, receiptId }) => {
          const trip = findTrip(id);
          const receipt = trip?.receipts.find((r) => r.id === receiptId);
          return trip && receipt ? <Receipt key={receipt.id} {...{ state, trip, receipt, busy, run }} /> : <Missing />;
        }}
      </Route>
      <Route>
        <Missing />
      </Route>
    </Switch>
  );
}

export function App() {
  const { state, error, busy, run, dismissError } = useDemo();
  const [location, navigate] = useLocation();

  // A new screen starts at the top, and a screen reader starts reading it.
  const last = useRef(location);
  useEffect(() => {
    if (last.current === location) return;
    last.current = location;
    scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
    dismissError();
  }, [location, dismissError]);

  if (!state) {
    if (!error) return <Loading />;
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="wide text-2xl">The demo couldn’t open</h1>
        <p className="mt-2 text-ink-soft">{error}</p>
        <Button look="primary" className="mt-6" disabled={busy} onClick={() => void run(api.state)}>
          Try again
        </Button>
      </main>
    );
  }
  if (!state.user) {
    return <SignIn busy={busy} error={error} onSignIn={(body) => void run(() => api.signIn(body)).then((next) => next && navigate('/'))} />;
  }

  const approver = state.user.role === 'approver';
  const waiting = state.trips.filter((t) => t.status === 'submitted').length;
  return (
    <AppShell
      theme="expenses"
      revision={REVISION}
      user={state.user}
      onNavigate={navigate}
      onSignOut={() => void run(api.signOut).then(() => navigate('/'))}
      nav={[
        { label: approver ? 'Approvals' : 'Trips', href: '/', icon: approver ? StampIcon : Luggage, active: !location.startsWith('/policy'), count: approver ? waiting : 0 },
        { label: 'Policy', href: '/policy', icon: BookOpenCheck, active: location.startsWith('/policy') },
      ]}
    >
      <Screens {...{ state, busy, run }} />
      <div aria-live="assertive" className="fixed inset-x-4 bottom-20 z-30 mx-auto max-w-lg lg:bottom-6">
        {error && (
          <p className="arrive flex items-center justify-between gap-4 rounded-control bg-bad py-1 pr-1 pl-4 text-sm font-semibold text-white shadow-lifted">
            {error}
            <button type="button" aria-label="Dismiss" onClick={dismissError} className="grid size-11 shrink-0 place-items-center rounded-control focus-visible:outline-white">
              <X size={18} aria-hidden />
            </button>
          </p>
        )}
      </div>
    </AppShell>
  );
}
