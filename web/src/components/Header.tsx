import type { Role } from '@demo/shared';
import { RotateCcw } from 'lucide-react';

const PEOPLE = [
  { role: 'employee', name: 'Maya', job: 'Employee' },
  { role: 'approver', name: 'Daniel', job: 'Approver' },
] as const;

export function Header({ role, busy, onRole, onReset }: { role: Role; busy: boolean; onRole: (role: Role) => void; onReset: () => void }) {
  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 sm:gap-x-6 py-3 sm:px-6">
        <div className="mr-auto min-w-0 flex-1">
          <p className="font-semibold">Northvale Expenses</p>
          <p className="text-sm text-[#b9c6d2]">Demo with fictional data</p>
        </div>
        <fieldset disabled={busy} className="order-last w-full sm:order-none sm:w-auto">
          <legend className="sr-only">View as</legend>
          <div className="grid grid-cols-2 gap-1 rounded-control bg-[#2c3946] p-1">
            {PEOPLE.map((p) => (
              <label
                key={p.role}
                className="flex min-h-10 cursor-pointer items-center justify-center rounded-[4px] px-4 text-sm font-semibold text-[#d5dee6] transition-colors duration-150 hover:text-white has-checked:bg-white has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marker"
              >
                <input type="radio" name="role" className="sr-only" checked={role === p.role} onChange={() => onRole(p.role)} />
                {p.job} <span className="ml-1.5 font-normal">({p.name})</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          className="inline-flex min-h-10 items-center gap-2 rounded-control px-2 text-sm font-semibold text-[#d5dee6] transition-colors duration-150 hover:text-white focus-visible:outline-marker"
        >
          <RotateCcw size={16} aria-hidden /> Start over
        </button>
      </div>
    </header>
  );
}
