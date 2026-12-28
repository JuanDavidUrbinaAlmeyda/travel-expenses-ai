import { LogOut } from 'lucide-react';
import type { ComponentType, MouseEvent, ReactNode } from 'react';
import { Avatar } from './Avatar.tsx';
import { SHEETS, type Theme } from './sheets.ts';
import { TitleBlock } from './TitleBlock.tsx';

export interface NavItem {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  active: boolean;
  count?: number;
}

interface Props {
  theme: Theme;
  revision: string;
  nav: NavItem[];
  user: { name: string; job: string };
  onNavigate: (href: string) => void;
  onSignOut: () => void;
  /** Small actions of the app, above the person's name. */
  extra?: ReactNode;
  children: ReactNode;
}

/** A sidebar on a desk, a top bar with bottom tabs on a phone. */
export function AppShell({ theme, revision, nav, user, onNavigate, onSignOut, extra, children }: Props) {
  const follow = (href: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(href);
  };
  const { name } = SHEETS[theme];
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[256px_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-control bg-surface px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>

      <header className="on-deep sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-deep px-4 text-on-deep lg:hidden">
        <span className="wide">{name}</span>
        <div className="flex items-center gap-2">
          <Avatar name={user.name} on="deep" size={32} />
          <button type="button" aria-label="Sign out" onClick={onSignOut} className="-mr-2 grid size-11 place-items-center rounded-control">
            <LogOut size={18} aria-hidden />
          </button>
        </div>
      </header>

      <aside className="on-deep sticky top-0 hidden h-dvh flex-col bg-deep p-4 text-on-deep lg:flex">
        <p className="wide px-3 pt-3 text-xl leading-tight">{name}</p>
        <nav aria-label="Main" className="mt-8">
          <ul className="space-y-1">
            {nav.map(({ label, href, icon: Icon, active, count }) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={follow(href)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors duration-150 ${active ? 'bg-spark text-ink' : 'text-on-deep-soft hover:bg-deep-raised hover:text-on-deep'}`}
                >
                  <Icon size={18} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {count ? <span className={`figures rounded-full px-2 text-xs leading-5 ${active ? 'bg-ink text-white' : 'bg-deep-raised text-on-deep'}`}>{count}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto">
          {extra}
          <div className="mt-3 mb-4 flex items-center gap-3 px-3">
            <Avatar name={user.name} on="deep" />
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-on-deep-soft">{user.job}</p>
            </div>
            <button type="button" aria-label="Sign out" title="Sign out" onClick={onSignOut} className="-mr-2 grid size-9 place-items-center rounded-control text-on-deep-soft hover:bg-deep-raised hover:text-on-deep">
              <LogOut size={18} aria-hidden />
            </button>
          </div>
          <TitleBlock theme={theme} revision={revision} />
        </div>
      </aside>

      <main id="main" tabIndex={-1} className="min-w-0 pb-16 outline-none lg:pb-0">
        {children}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex">
          {nav.map(({ label, href, icon: Icon, active, count }) => (
            <li key={href} className="flex-1">
              <a
                href={href}
                onClick={follow(href)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${active ? 'text-accent' : 'text-ink-soft'}`}
              >
                <Icon size={20} aria-hidden />
                <span>
                  {label}
                  {count ? ` (${count})` : ''}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
