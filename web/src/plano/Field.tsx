import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface Shell {
  id: string;
  label: string;
  /** Under the control. An error replaces it. */
  hint?: ReactNode;
  error?: string | null | undefined;
  /** At the end of the label's line. */
  aside?: ReactNode;
  /** Highlights the control: a person has to look at this. */
  marked?: boolean;
}

const control = (marked = false, error?: string | null) =>
  `w-full rounded-control border px-3 text-base font-medium transition-colors duration-150 placeholder:font-normal placeholder:text-ink-soft [&[readonly]]:border-line [&[readonly]]:bg-canvas disabled:border-line disabled:bg-canvas disabled:text-ink disabled:opacity-100 ${error ? 'border-bad' : 'border-line-strong enabled:hover:border-accent'} ${marked ? 'bg-mark' : 'bg-surface'}`;

function FieldShell({ id, label, hint, error, aside, children }: Shell & { children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex min-h-7 items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-bad' : 'text-ink-soft'}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

const described = ({ id, hint, error }: Shell) => ({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error || hint ? `${id}-note` : undefined });

export function TextField({ id, label, hint, error, aside, marked, ...props }: Shell & InputHTMLAttributes<HTMLInputElement>) {
  const shell = { id, label, hint, error, aside };
  return (
    <FieldShell {...shell}>
      <input {...props} {...described(shell)} className={`h-11 ${control(marked, error)}`} />
    </FieldShell>
  );
}

export function SelectField({ id, label, hint, error, aside, marked, ...props }: Shell & SelectHTMLAttributes<HTMLSelectElement>) {
  const shell = { id, label, hint, error, aside };
  return (
    <FieldShell {...shell}>
      <select {...props} {...described(shell)} className={`h-11 ${control(marked, error)}`} />
    </FieldShell>
  );
}

export function TextareaField({ id, label, hint, error, aside, marked, ...props }: Shell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const shell = { id, label, hint, error, aside };
  return (
    <FieldShell {...shell}>
      <textarea rows={3} {...props} {...described(shell)} className={`py-2.5 ${control(marked, error)}`} />
    </FieldShell>
  );
}
