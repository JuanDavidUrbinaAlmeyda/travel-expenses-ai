import {
  CATEGORIES,
  formatMoney,
  needsConfirmation,
  parseMoney,
  POLICY,
  type Category,
  type EditReceiptBody,
  type KeyField,
  type ReadingTrace,
  type ReceiptResult,
  type ReceiptView,
} from '@demo/shared';
import { ArrowLeft, Check, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_LABEL, formatFullDay, modelLabel } from '../format.ts';
import { Button } from './ui.tsx';

interface Props {
  receipt: ReceiptView;
  result: ReceiptResult;
  editable: boolean;
  busy: boolean;
  onDraft: (changes: EditReceiptBody) => void;
  onSave: (changes: EditReceiptBody) => void;
  onRemove: () => void;
  onBack: () => void;
}

const FIELDS: { name: KeyField; label: string; type?: string; inputMode?: 'decimal' }[] = [
  { name: 'merchant', label: 'Merchant' },
  { name: 'date', label: 'Date', type: 'date' },
  { name: 'total', label: 'Total', inputMode: 'decimal' },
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

function Field({ field, receipt, editable, onDraft, onSave }: { field: (typeof FIELDS)[number] } & Pick<Props, 'receipt' | 'editable' | 'onDraft' | 'onSave'>) {
  const { name, label, type = 'text', inputMode } = field;
  const saved = toText(receipt, name);
  const [text, setText] = useState(saved);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => setText(saved), [saved]);

  const doubtful = needsConfirmation(receipt, name);
  const id = `field-${name}`;

  function change(next: string) {
    setText(next);
    setProblem(null);
    const parsed = parse(name, next);
    onDraft('change' in parsed ? parsed.change : {});
  }
  function save() {
    if (text === saved) return;
    const parsed = parse(name, text);
    if ('problem' in parsed) return setProblem(parsed.problem);
    onSave(parsed.change);
  }

  return (
    <div>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {doubtful && editable ? (
          <Button look="quiet" onClick={() => onSave({ confirm: [name] })}>
            <Check size={15} aria-hidden /> It’s right
          </Button>
        ) : receipt.confirmed.includes(name) ? (
          <span className="text-sm text-stamp">Checked by hand</span>
        ) : name === 'date' && receipt.date ? (
          // The browser writes the date in the visitor's own format, which can differ from the receipt's.
          <span className="text-sm text-ink-soft">{formatFullDay(receipt.date)}</span>
        ) : null}
      </div>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        value={text}
        readOnly={!editable}
        maxLength={80}
        aria-invalid={Boolean(problem)}
        aria-describedby={problem || doubtful ? `${id}-note` : undefined}
        onChange={(e) => change(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className={`h-11 w-full rounded-control border px-3 font-medium transition-colors duration-150 read-only:border-line read-only:bg-desk/50 ${problem ? 'border-pencil' : 'border-line-strong hover:border-pen'} ${doubtful ? 'marked' : 'bg-sheet'}`}
      />
      {(problem || doubtful) && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${problem ? 'text-pencil' : 'text-ink-soft'}`}>
          {problem ?? `The AI is ${Math.round(receipt.confidence[name] * 100)}% sure. Compare it with the photo.`}
        </p>
      )}
    </div>
  );
}

function Trace({ trace }: { trace: ReadingTrace }) {
  if (trace.source === 'placeholder') return <p>Placeholder reading, written by hand. No model has read this photo yet.</p>;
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

export function ReceiptReview({ receipt, result, editable, busy, onDraft, onSave, onRemove, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!matchMedia('(min-width: 64rem)').matches) title.current?.focus();
  }, [receipt.id]);

  return (
    <article aria-labelledby="receipt-title" className="p-4 sm:p-6">
      <Button look="quiet" className="mb-3 lg:hidden" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden /> All receipts
      </Button>
      <div className="flex items-start justify-between gap-4">
        <h2 id="receipt-title" ref={title} tabIndex={-1} className="text-xl font-semibold outline-none">
          {receipt.merchant ?? 'Unreadable receipt'}
        </h2>
        {editable && (
          <Button look="quiet" disabled={busy} onClick={onRemove}>
            <Trash2 size={16} aria-hidden /> Remove
          </Button>
        )}
      </div>

      {result.findings.length > 0 && (
        <ul className="mt-3 space-y-2">
          {result.findings.map((f) => (
            <li key={f.rule} className={`flex justify-between gap-4 rounded-control px-3 py-2 text-sm ${f.effect === 'warn' ? 'bg-marker-wash' : 'bg-pencil-wash'}`}>
              <span>{f.message}</span>
              {f.amount > 0 && <span className="figures font-semibold text-pencil">−{formatMoney(f.amount)}</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <a href={receipt.imageUrl} target="_blank" rel="noreferrer" className="block self-start rounded-control" title="Open the photo in a new tab">
          <img src={receipt.imageUrl} alt={`Photo of the receipt${receipt.merchant ? ` from ${receipt.merchant}` : ''}`} className="max-h-[34rem] w-full rounded-control bg-desk object-contain" />
        </a>

        <div>
          {receipt.legible && (
            <div className="space-y-3">
              {FIELDS.map((field) => (
                <Field key={`${receipt.id}-${field.name}`} {...{ field, receipt, editable, onDraft, onSave }} />
              ))}
              <div>
                <label htmlFor="field-category" className="flex min-h-8 items-center text-sm font-semibold">
                  Category
                </label>
                <select
                  id="field-category"
                  disabled={!editable}
                  value={receipt.category}
                  onChange={(e) => onSave({ category: e.target.value as Category })}
                  className="h-11 w-full rounded-control border border-line-strong bg-sheet px-3 font-medium hover:border-pen disabled:cursor-default disabled:border-line disabled:bg-desk/50 disabled:text-ink disabled:opacity-100"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABEL[c]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {receipt.items.length > 0 && (
            <section aria-labelledby="items-title" className="mt-6">
              <h3 id="items-title" className="text-sm font-semibold">
                Items
              </h3>
              <ul className="mt-1 divide-y divide-line text-sm">
                {receipt.items.map((item, i) => {
                  const out = POLICY.notCovered.includes(item.kind);
                  return (
                    <li key={i} className="flex justify-between gap-4 py-2">
                      <span>
                        <span className={out ? 'struck' : ''}>{item.description}</span>
                        {out && <span className="ml-2 font-semibold text-pencil">Not covered</span>}
                      </span>
                      <span className={`figures ${out ? 'struck' : ''}`}>{formatMoney(item.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <div className="mt-6 max-w-prose text-sm text-ink-soft">
            <Trace trace={receipt.trace} />
          </div>
        </div>
      </div>
    </article>
  );
}
