const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('');

export function Avatar({ name, on = 'surface', size = 36 }: { name: string; on?: 'surface' | 'deep'; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${on === 'deep' ? 'bg-deep-raised text-on-deep' : 'bg-accent-wash text-accent-strong'}`}
    >
      {initials(name)}
    </span>
  );
}
