import type { ReactNode } from 'react';

const TONE = { accent: 'bg-accent-wash', good: 'bg-good-wash', bad: 'bg-bad-wash', mark: 'bg-mark-wash' } as const;

/** Something the person has to know before going on. */
export function Notice({ tone = 'accent', icon, action, children, className = '' }: { tone?: keyof typeof TONE; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control px-4 py-3 text-sm ${TONE[tone]} ${className}`}>
      {icon}
      <div className="min-w-0 flex-1 basis-48">{children}</div>
      {action}
    </div>
  );
}
