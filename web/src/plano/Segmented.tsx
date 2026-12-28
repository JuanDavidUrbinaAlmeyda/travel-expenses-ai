/** One choice out of a few, always in sight. */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string; count?: number }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-lifted">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`flex min-h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${o.value === value ? 'bg-accent text-white' : 'text-ink-soft hover:bg-accent-wash hover:text-ink'}`}
        >
          {o.label}
          {o.count !== undefined && <span className="figures">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
