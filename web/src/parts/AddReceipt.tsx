import type { AddReceiptBody, SampleView } from '@demo/shared';
import { ImageUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Dialog } from '../plano/index.ts';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_BYTES = 5 * 1024 * 1024;

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

interface Props {
  open: boolean;
  samples: SampleView[];
  liveReading: boolean;
  busy: boolean;
  onAdd: (body: AddReceiptBody) => void;
  onClose: () => void;
}

export function AddReceipt({ open, samples, liveReading, busy, onAdd, onClose }: Props) {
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
    <Dialog open={open} side="wide" title="Add a receipt" onClose={onClose}>
      <p className="-mt-3 mb-5 text-ink-soft">Pick one of the sample photos. Each one gives the policy something different to check.</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {samples.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAdd({ sampleId: s.id })}
              className="group block w-full overflow-hidden rounded-control border border-line text-left transition-colors duration-150 hover:border-accent disabled:cursor-wait"
            >
              <span className="block h-32 overflow-hidden bg-deep">
                <img src={s.imageUrl} alt="" className="size-full object-cover object-top transition-transform duration-300 ease-settle group-hover:scale-[1.04]" />
              </span>
              <span className="block px-3 py-2.5">
                <span className="block text-sm font-semibold">{s.label}</span>
                <span className="block text-sm text-ink-soft">{s.hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {liveReading && (
        <div className="mt-5">
          <input ref={input} type="file" accept={TYPES.join(',')} className="sr-only" tabIndex={-1} aria-label="Receipt photo" onChange={(e) => void upload(e.target.files?.[0]).then(() => input.current && (input.current.value = ''))} />
          <Button disabled={busy} onClick={() => input.current?.click()}>
            <ImageUp size={18} aria-hidden /> {busy ? 'Reading the photo…' : 'Upload your own photo'}
          </Button>
          {problem && <p className="mt-2 text-sm text-bad">{problem}</p>}
        </div>
      )}
    </Dialog>
  );
}
