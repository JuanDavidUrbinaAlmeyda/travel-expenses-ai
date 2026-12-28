import { formatMoney, type ReceiptResult, type TripStatus } from '@demo/shared';
import { Ban, Check, Highlighter, PencilLine } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { STATUS_LABEL } from '../format.ts';

const BUTTON = {
  primary: 'bg-pen text-white hover:bg-pen-dark active:bg-ink disabled:bg-line disabled:text-ink-soft',
  secondary: 'border border-line-strong bg-sheet text-ink hover:border-pen hover:text-pen active:bg-pen-wash disabled:border-line disabled:text-ink-soft',
  quiet: 'text-pen underline decoration-line-strong underline-offset-4 hover:decoration-pen disabled:text-ink-soft disabled:no-underline',
} as const;

export function Button({ look = 'secondary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof BUTTON }) {
  const size = look === 'quiet' ? 'min-h-8' : 'min-h-11 px-4';
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed ${size} ${BUTTON[look]} ${className}`}
      {...props}
    />
  );
}

const MARK = {
  ok: { icon: Check, label: 'OK', style: 'text-stamp' },
  warn: { icon: Highlighter, label: 'Check', style: 'px-2 text-ink marked' },
  deduct: { icon: PencilLine, label: 'Deduction', style: 'text-pencil' },
  block: { icon: Ban, label: 'Blocked', style: 'px-2 bg-pencil text-white rounded-[4px]' },
} as const;

/** How the policy marked a receipt. Always an icon with a word or an amount, never color alone. */
export function Mark({ status, deducted }: Pick<ReceiptResult, 'status' | 'deducted'>) {
  const { icon: Icon, label, style } = MARK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}>
      <Icon size={14} strokeWidth={2.25} aria-hidden />
      {status === 'deduct' ? (
        <span className="figures">
          <span className="sr-only">{label} </span>−{formatMoney(deducted)}
        </span>
      ) : (
        label
      )}
    </span>
  );
}

const STATUS_STYLE: Record<TripStatus, string> = {
  draft: 'border-line-strong text-ink-soft',
  submitted: 'border-pen bg-pen-wash text-pen',
  returned: 'border-pencil bg-pencil-wash text-pencil',
  approved: 'border-stamp bg-stamp-wash text-stamp',
};

export function StatusTag({ status }: { status: TripStatus }) {
  return <span className={`inline-block rounded-control border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}
