import type { ReactNode } from 'react';
import { type Theme } from './sheets.ts';
import { TitleBlock } from './TitleBlock.tsx';

/** The cover of a sheet: what the app is about on one side, the way in on the other. */
export function SignInLayout({ theme, revision, headline, visual, children }: { theme: Theme; revision: string; headline: string; visual: ReactNode; children: ReactNode }) {
  return (
    <main className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="on-deep drafting relative isolate flex h-72 flex-col justify-between overflow-hidden bg-deep p-5 text-on-deep sm:p-8 lg:h-auto lg:p-12">
        <div className="absolute inset-0 -z-10" aria-hidden>
          {visual}
        </div>
        <h1 className="wide max-w-[13ch] text-3xl leading-[1.02] sm:text-4xl lg:text-5xl">{headline}</h1>
        <TitleBlock theme={theme} revision={revision} className="hidden w-64 bg-deep lg:grid" />
      </section>
      <div className="flex items-center justify-center bg-surface px-5 py-8 sm:px-8 lg:py-12">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}
