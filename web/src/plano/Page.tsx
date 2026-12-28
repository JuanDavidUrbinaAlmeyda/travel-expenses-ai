import type { HTMLAttributes, ReactNode } from 'react';

/** The axes of a plan: lettered bubbles with a line down through the sheet. */
export function Axes({ className = '' }: { className?: string }) {
  const at = [40, 200, 300, 520, 680];
  return (
    <svg aria-hidden viewBox="0 0 720 400" preserveAspectRatio="xMaxYMin slice" className={className} fill="none" stroke="currentColor">
      {at.map((x, i) => (
        <g key={x}>
          <path d={`M${x} 52V400`} strokeDasharray="14 5 3 5" />
          <circle cx={x} cy="34" r="17" />
          <text x={x} y="39.5" textAnchor="middle" fill="currentColor" stroke="none" fontSize="15" className="font-mono">
            {'ABCDE'[i]}
          </text>
        </g>
      ))}
      <path d="M0 250H720M0 330H720" strokeDasharray="14 5 3 5" />
    </svg>
  );
}

/** The band behind a page's title. It joins the sidebar, and the first cards of the page rest on its edge. */
export function PageBand({ title, before, meta, aside }: { title: string; before?: ReactNode; meta?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="on-deep drafting relative isolate overflow-hidden bg-deep px-4 pt-6 pb-24 text-on-deep sm:px-8 lg:pt-10">
      <Axes className="absolute inset-y-0 right-0 -z-10 hidden h-full w-[45rem] max-w-full text-white/15 sm:block" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-6 gap-y-6">
        <div className="min-w-0 flex-1 basis-56">
          {before}
          <h1 className="wide text-3xl leading-[1.08] sm:text-4xl">{title}</h1>
          {meta && <div className="mt-3 text-on-deep-soft">{meta}</div>}
        </div>
        {aside}
      </div>
    </header>
  );
}

export function PageBody({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className="arrive relative -mt-16 px-4 pb-8 sm:px-8 lg:pb-12">
      <div className={`mx-auto max-w-6xl ${className}`} {...props} />
    </div>
  );
}

export function Panel({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-panel bg-surface shadow-lifted ${className}`} {...props} />;
}
