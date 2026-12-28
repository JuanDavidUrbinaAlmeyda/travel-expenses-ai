import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

const SIDE = {
  center: 'open:arrive m-0 mt-auto max-h-[88dvh] w-full rounded-t-panel sm:m-auto sm:max-w-lg sm:rounded-panel',
  wide: 'open:arrive m-0 mt-auto max-h-[88dvh] w-full rounded-t-panel sm:m-auto sm:max-w-3xl sm:rounded-panel',
  /** A drawer: the page behind stays in sight. */
  right: 'open:slide-in m-0 ml-auto h-dvh max-h-none w-full sm:max-w-md sm:rounded-l-panel',
} as const;

/** The browser's own dialog, so focus, Escape and the backdrop already work. */
export function Dialog({ open, title, onClose, side = 'center', children }: { open: boolean; title: string; onClose: () => void; side?: keyof typeof SIDE; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} className={`max-w-none overflow-y-auto bg-surface text-ink shadow-lifted ${SIDE[side]}`}>
      {open && (
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id="dialog-title" className="wide text-xl">
              {title}
            </h2>
            <button type="button" aria-label="Close" onClick={onClose} className="-m-2 grid size-11 shrink-0 place-items-center rounded-control hover:bg-canvas">
              <X size={20} aria-hidden />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
