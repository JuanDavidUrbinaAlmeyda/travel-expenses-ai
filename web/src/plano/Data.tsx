import { useEffect, useRef, useState, type ReactNode } from 'react';

/** A number that counts to its new value, so a change is seen where it happens. */
export function Figure({ value, format = (n) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / 420);
      from.current = t === 1 ? value : start + (value - start) * (1 - (1 - t) ** 3);
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="figures">{format(shown)}</span>;
}

/** Progress as a ring, with its figure inside. On `deep` it takes the bright color. */
export function Ring({ value, total, label, size = 72, on = 'surface', children }: { value: number; total: number; label: string; size?: number; on?: 'surface' | 'deep'; children: ReactNode }) {
  const share = total ? Math.min(1, value / total) : 0;
  return (
    <div role="img" aria-label={label} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="7">
        <circle cx="36" cy="36" r="32" className={on === 'deep' ? 'stroke-deep-line' : 'stroke-line'} />
        {share > 0 && <circle cx="36" cy="36" r="32" pathLength="100" strokeDasharray={`${share * 100} 100`} className={`transition-[stroke-dasharray] duration-500 ease-settle ${on === 'deep' ? 'stroke-spark' : 'stroke-accent'}`} />}
      </svg>
      <span aria-hidden className="wide figures text-base leading-none">
        {children}
      </span>
    </div>
  );
}

/** Progress against a limit. What goes over is drawn in red, after the tick of the limit. */
export function Meter({ value, limit, label, className = '' }: { value: number; limit: number; label: string; className?: string }) {
  const scale = Math.max(value, limit) * 1.08 || 1;
  const width = (n: number) => `${(n / scale) * 100}%`;
  return (
    <div role="img" aria-label={label} className={`relative h-2 rounded-full bg-line ${className}`}>
      <span className="absolute inset-y-0 left-0 rounded-l-full bg-accent" style={{ width: width(Math.min(value, limit)) }} />
      {value > limit && <span className="absolute inset-y-0 rounded-r-full bg-bad" style={{ left: width(limit), width: width(value - limit) }} />}
      <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: width(limit) }} />
    </div>
  );
}

const SHARE = ['bg-accent', 'bg-accent/65', 'bg-accent/40', 'bg-accent/20', 'bg-line-strong/50'];

/** Parts of a whole: one bar, with its legend as text. */
export function ShareBar({ parts, format }: { parts: { label: string; value: number }[]; format: (n: number) => string }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0) || 1;
  return (
    <div>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p, i) => (
          <span key={p.label} className={`transition-[flex-grow] duration-500 ease-settle ${SHARE[i % SHARE.length]}`} style={{ flexGrow: p.value / total }} />
        ))}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {parts.map((p, i) => (
          <div key={p.label} className="flex items-center gap-2">
            <span aria-hidden className={`size-2.5 rounded-[3px] ${SHARE[i % SHARE.length]}`} />
            <dt className="text-ink-soft">{p.label}</dt>
            <dd className="figures font-semibold">{format(p.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export interface Stage {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  /** `done` is filled, `now` is ringed, `next` is empty. */
  state: 'done' | 'now' | 'next';
}

const DOT = { done: 'border-accent bg-accent', now: 'border-accent bg-surface ring-4 ring-accent-wash', next: 'border-line-strong bg-surface' } as const;

/** The stages something goes through, in order, joined by a line. */
export function StageTrack({ stages, label }: { stages: Stage[]; label: string }) {
  return (
    <ol aria-label={label} className="flex">
      {stages.map((s, i) => (
        <li key={s.label} aria-current={s.state === 'now' ? 'step' : undefined} className="relative flex-1 px-1 text-center">
          {i > 0 && <span aria-hidden className={`absolute top-2 right-1/2 h-0.5 w-full -translate-y-1/2 ${s.state === 'next' || stages[i - 1]!.state === 'next' ? 'bg-line' : 'bg-accent'}`} />}
          <span aria-hidden className={`relative z-10 mx-auto block size-4 rounded-full border-[3px] ${DOT[s.state]}`} />
          <span className="wide figures mt-3 block text-xl leading-tight sm:text-2xl">{s.value}</span>
          <span className="mt-0.5 block text-sm text-ink-soft">{s.label}</span>
          {s.note && <span className="mt-1 block text-sm font-semibold">{s.note}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Facts in ruled cells, like the notes strip of a drawing. */
export function Facts({ items, className = '' }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={`flex flex-wrap overflow-hidden rounded-control border border-line ${className}`}>
      {items.map((f) => (
        <div key={f.label} className="-mb-px -ml-px flex-1 basis-32 border-b border-l border-line px-3 py-2.5">
          <dt className="text-xs text-ink-soft">{f.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const STAMP = { good: 'border-good text-good', bad: 'border-bad text-bad' } as const;

/** The end of a process. One per screen. */
export function Stamp({ tone = 'good', note, children, className = '' }: { tone?: keyof typeof STAMP; note?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`stamped inline-flex -rotate-6 flex-col items-center rounded-control border-[3px] px-4 py-2 leading-tight mix-blend-multiply ${STAMP[tone]} ${className}`}>
      <span className="wide text-xl">{children}</span>
      {note && <span className="font-mono text-xs">{note}</span>}
    </span>
  );
}
