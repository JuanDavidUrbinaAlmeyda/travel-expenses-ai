import type { ReceiptView } from '@demo/shared';

/** The paper on its own, without the table it was photographed on. Uploaded photos only have the photo. */
export const paperUrl = (r: Pick<ReceiptView, 'sampleId' | 'imageUrl'>) => (r.sampleId ? `/samples/${r.sampleId}.webp` : r.imageUrl);

const FAN = ['rotate-[-9deg]', 'rotate-[3deg]', 'rotate-[10deg]', 'rotate-[-3deg]'];

/** The receipts of a trip, spread on the desk. */
export function Fan({ receipts, className = '' }: { receipts: ReceiptView[]; className?: string }) {
  const shown = receipts.slice(0, 4);
  return (
    <div aria-hidden className={`on-deep drafting relative flex justify-center overflow-hidden bg-accent pt-7 ${className}`}>
      {shown.map((r, i) => (
        <img
          key={r.id}
          src={paperUrl(r)}
          alt=""
          className={`w-28 self-start rounded-[2px] shadow-lifted transition-transform duration-300 ease-settle group-hover:-translate-y-2 ${FAN[i]} ${i ? '-ml-11' : ''}`}
          style={{ marginTop: i % 2 ? 14 : 0, transitionDelay: `${i * 35}ms` }}
        />
      ))}
      {shown.length === 0 && <p className="self-center pb-7 text-sm text-on-deep-soft">No receipts yet</p>}
    </div>
  );
}
