import type { ReactNode } from 'react';

const TONE = {
  neutral: 'bg-line text-ink',
  accent: 'bg-accent-wash text-accent-strong',
  good: 'bg-good-wash text-good',
  bad: 'bg-bad-wash text-bad',
  mark: 'bg-mark text-ink',
} as const;

export type Tone = keyof typeof TONE;

/** A status. Always a word, never color alone. */
export function Tag({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs leading-none font-semibold whitespace-nowrap ${TONE[tone]}`}>
      {icon ?? <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
