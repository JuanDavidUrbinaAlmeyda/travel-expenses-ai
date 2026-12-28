import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';

const LOOK = {
  primary: 'bg-accent text-white hover:bg-accent-strong disabled:bg-line disabled:text-ink-soft',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-wash disabled:border-line disabled:bg-surface disabled:text-ink-soft',
  quiet: 'text-accent hover:bg-accent-wash disabled:bg-transparent disabled:text-ink-soft',
  danger: 'text-bad hover:bg-bad-wash disabled:text-ink-soft',
} as const;

const SIZE = { md: 'min-h-11 px-4', sm: 'min-h-9 px-3' } as const;

interface Look {
  look?: keyof typeof LOOK;
  size?: keyof typeof SIZE;
}

const style = ({ look = 'secondary', size = 'md' }: Look, extra = '') =>
  `inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${SIZE[size]} ${LOOK[look]} ${extra}`;

export function Button({ look, size, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & Look) {
  return <button type="button" className={style({ look, size }, className)} {...props} />;
}

export function LinkButton({ look, size, className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & Look) {
  return <a className={style({ look, size }, className)} {...props} />;
}
