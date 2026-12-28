import type { ReactNode } from 'react';
import { AUTHOR, SHEETS, THEMES, type Theme } from './sheets.ts';

function Cell({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`px-3 py-2 ${className}`}>
      <dt className="text-xs text-on-deep-soft">{label}</dt>
      <dd className="font-mono text-sm text-on-deep">{children}</dd>
    </div>
  );
}

/** The signature of the set: every app carries one, in the corner where a drawing has it. Sits on `deep`. */
export function TitleBlock({ theme, revision, className = '' }: { theme: Theme; revision: string; className?: string }) {
  return (
    <dl className={`grid grid-cols-3 border border-deep-line ${className}`}>
      <Cell label="Sheet">
        {THEMES.indexOf(theme) + 1} of {THEMES.length}
      </Cell>
      <Cell label="No." className="border-l border-deep-line">{SHEETS[theme].code}</Cell>
      <Cell label="Rev." className="border-l border-deep-line">{revision}</Cell>
      <Cell label="Drawn by" className="col-span-3 border-t border-deep-line">
        <a href={AUTHOR.url} target="_blank" rel="noreferrer" className="underline decoration-deep-line underline-offset-4 hover:decoration-current">
          {AUTHOR.name}
        </a>
      </Cell>
    </dl>
  );
}
