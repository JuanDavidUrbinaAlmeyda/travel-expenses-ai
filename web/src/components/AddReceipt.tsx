import type { AddReceiptBody, SampleView } from '@demo/shared';
import { ImageUp, Plus } from 'lucide-react';
import { useRef, useState } from 'react';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_BYTES = 5 * 1024 * 1024;

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export function AddReceipt({ samples, liveReading, busy, onAdd }: { samples: SampleView[]; liveReading: boolean; busy: boolean; onAdd: (body: AddReceiptBody) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    const mediaType = TYPES.find((t) => t === file.type);
    if (!mediaType) return setProblem('Choose a JPEG, PNG or WebP photo.');
    if (file.size > MAX_BYTES) return setProblem('That photo is too large. The limit is 5 MB.');
    setProblem(null);
    onAdd({ image: await toBase64(file), mediaType });
  }

  return (
    <section aria-labelledby="add-title" className="border-t border-line px-4 pt-5 pb-4">
      <h3 id="add-title" className="font-semibold">
        Add a receipt
      </h3>
      <ul className="mt-2">
        {samples.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAdd({ sampleId: s.id })}
              className="group flex min-h-14 w-full items-center gap-3 rounded-control py-1 text-left transition-colors duration-150 disabled:cursor-wait"
            >
              <img src={s.imageUrl} alt="" width={36} height={44} className="h-11 w-9 rounded-[3px] object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold group-hover:text-pen">{s.label}</span>
                <span className="block text-sm text-ink-soft">{s.hint}</span>
              </span>
              <Plus size={18} aria-hidden className="mr-1 text-pen" />
            </button>
          </li>
        ))}
      </ul>
      {liveReading && (
        <>
          <input ref={input} type="file" accept={TYPES.join(',')} className="sr-only" tabIndex={-1} aria-label="Receipt photo" onChange={(e) => void upload(e.target.files?.[0]).then(() => input.current && (input.current.value = ''))} />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-pen">
            <ImageUp size={18} aria-hidden /> {busy ? 'Reading the photo…' : 'Upload your own photo'}
          </button>
          {problem && <p className="mt-1 text-sm text-pencil">{problem}</p>}
        </>
      )}
    </section>
  );
}
