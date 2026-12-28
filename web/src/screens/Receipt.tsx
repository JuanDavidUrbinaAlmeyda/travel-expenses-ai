import {
  CATEGORIES,
  evaluateTrip,
  formatMoney,
  KEY_FIELDS,
  needsConfirmation,
  parseMoney,
  POLICY,
  type AppState,
  type Category,
  type EditReceiptBody,
  type KeyField,
  type ReadingTrace,
  type ReceiptView,
  type TripView,
} from '@demo/shared';
import { ArrowLeft, ArrowRight, Check, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';
import { api } from '../api.ts';
import { CATEGORY_LABEL, formatFullDay, modelLabel } from '../format.ts';
import { Mark } from '../parts/status.tsx';
import { Button, Notice, PageBand, PageBody, Panel, SelectField, TextField } from '../plano/index.ts';
import sampleFields from '../sample-fields.json';
import type { Run } from '../useDemo.ts';

const FIELDS: { name: KeyField; label: string; type?: string; inputMode?: 'decimal' }[] = [
  { name: 'merchant', label: 'Merchant' },
  { name: 'total', label: 'Total', inputMode: 'decimal' },
  { name: 'date', label: 'Date', type: 'date' },
  { name: 'number', label: 'Receipt number' },
];

const toText = (r: ReceiptView, field: KeyField) => (field === 'total' ? (r.total === null ? '' : (r.total / 100).toFixed(2)) : (r[field] ?? ''));

/** Turns what was typed into a change, or explains why it can't be saved. */
function parse(field: KeyField, text: string): { change: EditReceiptBody } | { problem: string } {
  if (field === 'total') {
    const total = parseMoney(text);
    return total ? { change: { total } } : { problem: 'Enter an amount like 64.00.' };
  }
  if (field === 'date') return text ? { change: { date: text } } : { problem: 'Enter the date on the receipt.' };
  if (field === 'merchant') return text.trim() ? { change: { merchant: text.trim() } } : { problem: 'Enter the merchant’s name.' };
  return { change: { number: text.trim() } };
}

interface FieldProps {
  field: (typeof FIELDS)[number];
  receipt: ReceiptView;
  editable: boolean;
  onFocus: (field: KeyField | null) => void;
  onDraft: (changes: EditReceiptBody) => void;
  onSave: (changes: EditReceiptBody) => void;
}

function Field({ field, receipt, editable, onFocus, onDraft, onSave }: FieldProps) {
  const { name, label, type = 'text', inputMode } = field;
  const saved = toText(receipt, name);
  const [text, setText] = useState(saved);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => setText(saved), [saved]);
  const doubtful = needsConfirmation(receipt, name);

  function change(next: string) {
    setText(next);
    setProblem(null);
    const parsed = parse(name, next);
    onDraft('change' in parsed ? parsed.change : {});
  }
  function save() {
    onFocus(null);
    if (text === saved) return;
    const parsed = parse(name, text);
    if ('problem' in parsed) return setProblem(parsed.problem);
    onSave(parsed.change);
  }

  return (
    <TextField
      id={`field-${name}`}
      label={label}
      type={type}
      inputMode={inputMode}
      value={text}
      readOnly={!editable}
      maxLength={80}
      marked={doubtful}
      error={problem}
      hint={doubtful ? `The reading is ${Math.round(receipt.confidence[name] * 100)}% sure. Compare it with the photo.` : undefined}
      aside={
        doubtful && editable ? (
          <Button look="quiet" size="sm" className="-mr-3" onClick={() => onSave({ confirm: [name] })}>
            <Check size={16} aria-hidden /> It’s right
          </Button>
        ) : receipt.confirmed.includes(name) ? (
          <span className="text-sm text-good">Checked by hand</span>
        ) : name === 'date' && receipt.date ? (
          // The browser writes the date in the visitor's own format, which can differ from the receipt's.
          <span className="text-sm text-ink-soft">{formatFullDay(receipt.date)}</span>
        ) : null
      }
      onFocus={() => onFocus(name)}
      onChange={(e) => change(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

type Boxes = Record<string, { boxes: Record<KeyField, { x: number; y: number; w: number; h: number }> }>;
const pct = (n: number) => `${n * 100}%`;

/** The photo, with the highlighter over the field in use. A receipt that was just added gets all four, one by one. */
function Photo({ receipt, field, fresh }: { receipt: ReceiptView; field: KeyField | null; fresh: boolean }) {
  const boxes = receipt.sampleId && receipt.legible ? (sampleFields as Boxes)[receipt.sampleId]?.boxes : undefined;
  const lit = field ? [field] : fresh ? KEY_FIELDS : KEY_FIELDS.filter((f) => needsConfirmation(receipt, f));
  return (
    <div className="relative">
      <img src={receipt.imageUrl} alt={`Photo of the receipt${receipt.merchant ? ` from ${receipt.merchant}` : ''}`} className="block w-full" />
      {boxes &&
        lit.map((f, i) => {
          const { x, y, w, h } = boxes[f];
          return <span key={f} aria-hidden className="read absolute rounded-[3px] bg-mark mix-blend-multiply" style={{ left: pct(x), top: pct(y), width: pct(w), height: pct(h), animationDelay: field ? '0ms' : `${250 + i * 260}ms` }} />;
        })}
    </div>
  );
}

function Trace({ trace }: { trace: ReadingTrace }) {
  if (trace.source === 'simulated') return <p>Simulated reading. This demo shows prepared results and doesn’t call the AI.</p>;
  const cost = trace.steps.reduce((sum, s) => sum + s.costUsd, 0);
  const seconds = trace.steps.reduce((sum, s) => sum + s.ms, 0) / 1000;
  const [first, second] = trace.steps;
  return (
    <p>
      {first && `Read by ${modelLabel(first.model)}`}
      {second && `, then again by ${modelLabel(second.model)} because the first reading was unsure`}. It took {seconds.toFixed(1)} s and cost ${cost.toFixed(4)}.
      {trace.source === 'recorded' && ' This is a recorded result of a real run.'}
    </p>
  );
}

export function Receipt({ state, trip, receipt: saved, busy, run }: { state: AppState; trip: TripView; receipt: ReceiptView; busy: boolean; run: Run }) {
  const [, navigate] = useLocation();
  const fresh = Boolean((useHistoryState() as { fresh?: boolean } | null)?.fresh);
  const [field, setField] = useState<KeyField | null>(null);
  const [draft, setDraft] = useState<EditReceiptBody>({});

  // What is being typed counts right away in the marks and the totals, before it is saved.
  const receipt = { ...saved, ...draft, number: draft.number ?? saved.number };
  const evaluated = evaluateTrip({ ...trip, receipts: trip.receipts.map((r) => (r.id === saved.id ? receipt : r)) });
  const result = evaluated.receipts[saved.id]!;
  const editable = state.user.role === 'employee' && (trip.status === 'draft' || trip.status === 'returned');

  const at = trip.receipts.findIndex((r) => r.id === saved.id);
  const sibling = (offset: number) => trip.receipts[at + offset];
  const go = (r: ReceiptView) => `/trips/${trip.id}/receipts/${r.id}`;
  const save = (changes: EditReceiptBody) => void run(() => api.edit(saved.id, changes)).then(() => setDraft({}));
  const step = 'grid size-10 place-items-center rounded-control border border-deep-line text-on-deep hover:bg-deep-raised';

  return (
    <>
      <PageBand
        title={receipt.merchant ?? 'Unreadable receipt'}
        before={
          <Link href={`/trips/${trip.id}`} className="mb-3 inline-flex min-h-8 items-center gap-2 rounded-control text-sm font-semibold text-on-deep-soft hover:text-on-deep">
            <ArrowLeft size={16} aria-hidden /> {trip.title}
          </Link>
        }
        aside={
          <nav aria-label="Receipts" className="flex items-center gap-3 text-sm">
            {sibling(-1) && (
              <Link href={go(sibling(-1)!)} aria-label="Previous receipt" className={step}>
                <ArrowLeft size={18} aria-hidden />
              </Link>
            )}
            <span className="figures">
              {at + 1} of {trip.receipts.length}
            </span>
            {sibling(1) && (
              <Link href={go(sibling(1)!)} aria-label="Next receipt" className={step}>
                <ArrowRight size={18} aria-hidden />
              </Link>
            )}
          </nav>
        }
      />
      <PageBody className="grid items-start gap-6 lg:grid-cols-2">
        <Panel className="overflow-hidden lg:sticky lg:top-6">
          <Photo receipt={saved} field={field} fresh={fresh} />
        </Panel>

        <div className="space-y-6">
          <Panel className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="wide text-lg">What it says</h2>
              <Mark {...result} />
            </div>

            {result.findings.length > 0 && (
              <ul className="mt-4 space-y-2">
                {result.findings.map((f) => (
                  <li key={f.rule}>
                    <Notice tone={f.effect === 'warn' ? 'mark' : 'bad'} action={f.amount > 0 && <span className="figures font-semibold text-bad">−{formatMoney(f.amount)}</span>}>
                      {f.message}
                    </Notice>
                  </li>
                ))}
              </ul>
            )}

            {saved.legible && (
              <div className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <Field key={f.name} field={f} receipt={saved} editable={editable} onFocus={setField} onDraft={setDraft} onSave={save} />
                ))}
                <SelectField id="field-category" label="Category" disabled={!editable} value={saved.category} onChange={(e) => save({ category: e.target.value as Category })}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABEL[c]}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}

            {editable && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <Button look="danger" className="-ml-4" disabled={busy} onClick={() => void run(() => api.remove(saved.id)).then((next) => next && navigate(`/trips/${trip.id}`))}>
                  <Trash2 size={18} aria-hidden /> Remove
                </Button>
                <Button look="primary" onClick={() => navigate(`/trips/${trip.id}`)}>
                  Done
                </Button>
              </div>
            )}
          </Panel>

          {saved.items.length > 0 && (
            <Panel className="p-5 sm:p-6">
              <h2 className="wide text-lg">Items</h2>
              <ul className="mt-3 divide-y divide-line">
                {saved.items.map((item, i) => {
                  const out = POLICY.notCovered.includes(item.kind);
                  return (
                    <li key={i} className="flex justify-between gap-4 py-2.5">
                      <span>
                        <span className={out ? 'struck' : ''}>{item.description}</span>
                        {out && <span className="ml-2 text-sm font-semibold text-bad">Not covered</span>}
                      </span>
                      <span className={`figures ${out ? 'struck' : ''}`}>{formatMoney(item.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
          <div className="px-1 text-sm text-ink-soft">
            <Trace trace={saved.trace} />
          </div>
        </div>
      </PageBody>
    </>
  );
}
