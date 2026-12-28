import { formatMoney, type ReceiptResult, type TripStatus } from '@demo/shared';
import { Ban, Check, Highlighter, PencilLine } from 'lucide-react';
import { STATUS_LABEL } from '../format.ts';
import { Tag, type Tone } from '../plano/index.ts';

const STATUS_TONE: Record<TripStatus, Tone> = { draft: 'neutral', submitted: 'accent', returned: 'bad', approved: 'good' };

export const StatusTag = ({ status }: { status: TripStatus }) => <Tag tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Tag>;

/** How the policy marked a receipt. */
export function Mark({ status, deducted }: Pick<ReceiptResult, 'status' | 'deducted'>) {
  if (status === 'ok') return <Tag tone="good" icon={<Check size={13} strokeWidth={2.5} aria-hidden />}>OK</Tag>;
  if (status === 'warn') return <Tag tone="mark" icon={<Highlighter size={13} aria-hidden />}>Check</Tag>;
  if (status === 'block') return <Tag tone="bad" icon={<Ban size={13} strokeWidth={2.5} aria-hidden />}>Blocked</Tag>;
  return (
    <Tag tone="bad" icon={<PencilLine size={13} aria-hidden />}>
      <span className="sr-only">Deduction</span> −{formatMoney(deducted)}
    </Tag>
  );
}
