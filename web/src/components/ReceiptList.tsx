import { formatMoney, type TripResult, type TripView } from '@demo/shared';
import { CATEGORY_LABEL, formatDay } from '../format.ts';
import { Mark } from './ui.tsx';

interface Props {
  trip: TripView;
  result: TripResult;
  selected: string | null;
  onSelect: (id: string) => void;
}

export function ReceiptList({ trip, result, selected, onSelect }: Props) {
  if (!trip.receipts.length) {
    return <p className="px-4 py-8 text-ink-soft">This trip has no receipts yet. Add one of the samples below and see what the AI reads from the photo.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {trip.receipts.map((r) => {
        const { status, deducted } = result.receipts[r.id]!;
        const current = r.id === selected;
        return (
          <li key={r.id}>
            <button
              type="button"
              aria-current={current || undefined}
              onClick={() => onSelect(r.id)}
              className={`grid w-full grid-cols-[2.75rem_1fr_auto] items-center gap-x-3 px-4 py-3 text-left transition-colors duration-150 focus-visible:-outline-offset-2 ${current ? 'lg:bg-pen-wash' : 'hover:bg-desk/60'}`}
            >
              <img src={r.imageUrl} alt="" width={44} height={52} className="h-13 w-11 rounded-[3px] object-cover" />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{r.merchant ?? 'Unreadable receipt'}</span>
                <span className="block text-sm text-ink-soft">
                  {formatDay(r.date)}, {CATEGORY_LABEL[r.category].toLowerCase()}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="figures font-semibold">{r.total === null ? 'No total' : formatMoney(r.total)}</span>
                <Mark status={status} deducted={deducted} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
