import { evaluateTrip, formatMoney, type AppState, type TripView } from '@demo/shared';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'wouter';
import { firstName, formatRange, plural } from '../format.ts';
import { Fan } from '../parts/Papers.tsx';
import { StatusTag } from '../parts/status.tsx';
import { Avatar, Facts, PageBand, PageBody, Panel, Ring, StageTrack } from '../plano/index.ts';

const reimburse = (t: TripView) => evaluateTrip(t).totals.reimburse;
const total = (trips: TripView[]) => trips.reduce((sum, t) => sum + reimburse(t), 0);

/** In words, what a person will find when opening the trip. */
function attention(trip: TripView) {
  const results = Object.values(evaluateTrip(trip).receipts);
  const count = (status: string) => results.filter((r) => r.status === status).length;
  const parts = [count('block') && `${count('block')} blocked`, count('warn') && `${count('warn')} to check`, count('deduct') && plural(count('deduct'), 'deduction')].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Nothing';
}

function TripCard({ trip, featured = false, person = false }: { trip: TripView; featured?: boolean; person?: boolean }) {
  return (
    <Panel className={`group relative overflow-hidden ${featured ? 'md:grid md:grid-cols-[2fr_3fr]' : ''}`}>
      <Fan receipts={trip.receipts} className={featured ? 'h-44 md:h-full md:min-h-60' : 'h-36'} />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusTag status={trip.status} />
          <span className="text-sm text-ink-soft">{formatRange(trip.startDate, trip.endDate)}</span>
        </div>
        <h2 className={`wide mt-4 leading-tight ${featured ? 'text-2xl' : 'text-xl'}`}>
          <Link href={`/trips/${trip.id}`} className="after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">
            {trip.title}
          </Link>
        </h2>
        {person && (
          <p className="mt-3 flex items-center gap-2 text-sm">
            <Avatar name={trip.employee} size={28} /> {trip.employee}
          </p>
        )}
        {trip.note && (
          <p className="mt-3 text-sm">
            <span className="font-semibold text-bad">Daniel wrote:</span> {trip.note}
          </p>
        )}
        <Facts
          className="mt-5"
          items={[
            { label: 'To reimburse', value: <span className="figures">{formatMoney(reimburse(trip))}</span> },
            { label: 'Receipts', value: trip.receipts.length },
            { label: 'Needs attention', value: attention(trip) },
          ]}
        />
        {featured && (
          <p aria-hidden className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent">
            {trip.status === 'submitted' ? 'Review' : trip.status === 'approved' ? 'Open' : 'Continue'} <ArrowRight size={16} className="transition-transform duration-150 group-hover:translate-x-0.5" />
          </p>
        )}
      </div>
    </Panel>
  );
}

function EmployeeHome({ state }: { state: AppState }) {
  const { trips, user } = state;
  const mine = trips.filter((t) => t.status === 'draft' || t.status === 'returned');
  const waiting = trips.filter((t) => t.status === 'submitted');
  const approved = trips.filter((t) => t.status === 'approved');
  const returned = trips.filter((t) => t.status === 'returned').length;
  const [first, ...rest] = [...mine, ...waiting, ...approved];
  return (
    <>
      <PageBand title={`${firstName(user.name)}’s trips`} meta={mine.length ? `${plural(mine.length, 'trip needs', 'trips need')} something from you` : 'Nothing is waiting for you'} />
      <PageBody className="space-y-6">
        <Panel className="px-2 py-6 sm:px-6">
          <StageTrack
            label="Where the money is"
            stages={[
              { label: 'With you', value: formatMoney(total(mine)), state: mine.length ? 'now' : 'done', note: returned ? `${returned} returned` : undefined },
              { label: 'Waiting for approval', value: formatMoney(total(waiting)), state: waiting.length ? 'now' : 'next' },
              { label: 'Approved', value: formatMoney(total(approved)), state: approved.length ? 'done' : 'next' },
            ]}
          />
        </Panel>
        {first && <TripCard trip={first} featured />}
        <div className="grid gap-6 md:grid-cols-2">
          {rest.map((t) => (
            <TripCard key={t.id} trip={t} />
          ))}
        </div>
      </PageBody>
    </>
  );
}

function ApproverHome({ state }: { state: AppState }) {
  const waiting = state.trips.filter((t) => t.status === 'submitted');
  const decided = state.trips.filter((t) => t.status !== 'submitted');
  return (
    <>
      <PageBand
        title="Approvals"
        meta={waiting.length ? `${plural(waiting.length, 'trip is', 'trips are')} waiting for you, ${formatMoney(total(waiting))} in total` : 'You’re up to date'}
        aside={
          <Ring on="deep" size={84} value={decided.length} total={state.trips.length} label={`${decided.length} of ${state.trips.length} trips decided`}>
            {decided.length}/{state.trips.length}
          </Ring>
        }
      />
      <PageBody>
        {waiting.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2">
            {waiting.map((t) => (
              <TripCard key={t.id} trip={t} person />
            ))}
          </div>
        ) : (
          <Panel className="p-6 sm:p-8">
            <h2 className="wide text-xl">Every trip has an answer</h2>
            <p className="mt-2 text-ink-soft">New trips show up here as soon as someone submits them.</p>
          </Panel>
        )}
        {decided.length > 0 && (
          <section aria-labelledby="decided-title" className="mt-10">
            <h2 id="decided-title" className="wide mb-4 text-lg">
              Decided
            </h2>
            <Panel>
              <ul className="divide-y divide-line">
                {decided.map((t) => (
                  <li key={t.id}>
                    <Link href={`/trips/${t.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-accent-wash">
                      <Avatar name={t.employee} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{t.title}</span>
                        <span className="block text-sm text-ink-soft">{t.employee}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-5">
                        <StatusTag status={t.status} />
                        <span className="figures font-semibold sm:w-24 sm:text-right">{formatMoney(reimburse(t))}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden className="hidden text-ink-soft sm:block" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          </section>
        )}
      </PageBody>
    </>
  );
}

export const Home = ({ state }: { state: AppState }) => (state.user.role === 'approver' ? <ApproverHome state={state} /> : <EmployeeHome state={state} />);
