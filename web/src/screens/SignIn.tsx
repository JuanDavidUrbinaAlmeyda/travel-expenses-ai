import { DEMO_PASSWORD, DEMO_PEOPLE, type SignInBody } from '@demo/shared';
import { ArrowRight } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar, Button, Notice, SignInLayout, TextField } from '../plano/index.ts';
import { REVISION } from '../revision.ts';

const DOES = { employee: 'Adds receipts and submits the trip', approver: 'Approves it or sends it back' } as const;

const PAPERS = [
  { id: 'boise-dinner', place: 'right-[30%] top-[34%] w-[34%] rotate-[-11deg]' },
  { id: 'taxi', place: 'right-[-3%] top-[6%] w-[30%] rotate-[9deg]' },
  { id: 'chicago-train', place: 'right-[-7%] top-[50%] w-[31%] rotate-[-5deg]' },
  { id: 'dinner', place: 'right-[13%] top-[40%] w-[34%] rotate-[5deg]' },
];

export function SignIn({ busy, error, onSignIn }: { busy: boolean; error: string | null; onSignIn: (body: SignInBody) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSignIn({ email, password });
  };

  return (
    <SignInLayout
      theme="expenses"
      revision={REVISION}
      headline="Receipts read by AI, settled by rules"
      visual={
        // On a phone the papers start lower, so the headline stays clear.
        <div className="absolute inset-x-0 top-20 -bottom-28 lg:inset-0">
          {PAPERS.map((p) => (
            <img key={p.id} src={`/samples/${p.id}.webp`} alt="" className={`arrive absolute min-w-28 rounded-[2px] shadow-2xl ${p.place}`} />
          ))}
        </div>
      }
    >
      <h2 className="wide text-2xl">Travel expenses</h2>
      <p className="mt-2 text-ink-soft">This is a demo with invented data. Pick a side to start.</p>

      <ul className="mt-6 space-y-3">
        {DEMO_PEOPLE.slice(0, 2).map((p) => (
          <li key={p.email}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSignIn({ email: p.email, password: DEMO_PASSWORD })}
              className="group flex w-full items-center gap-3 rounded-control border border-line-strong p-3 text-left transition-colors duration-150 hover:border-accent hover:bg-accent-wash disabled:cursor-wait"
            >
              <Avatar name={p.name} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {p.name}, {p.role}
                </span>
                <span className="block text-sm text-ink-soft">{DOES[p.role]}</span>
              </span>
              <ArrowRight size={18} aria-hidden className="text-accent transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="mt-8 space-y-4 border-t border-line pt-6">
        <h3 className="font-semibold">Or sign in with an account</h3>
        <div aria-live="polite">{error && <Notice tone="bad">{error}</Notice>}</div>
        <TextField id="email" label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={
            <>
              Try {DEMO_PEOPLE[2]!.email} with the password <span className="font-mono whitespace-nowrap">{DEMO_PASSWORD}</span>
            </>
          }
        />
        <Button type="submit" look="primary" className="w-full" disabled={busy}>
          Sign in
        </Button>
      </form>
    </SignInLayout>
  );
}
