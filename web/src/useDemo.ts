import type { AppState } from '@demo/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type Answer } from './api.ts';

export type Run = (action: () => Promise<Answer>) => Promise<AppState | null>;

/**
 * Holds the server's state. Changes run one at a time and in order: leaving a field saves it, so a click on
 * "Submit" right after typing has to wait for that save.
 */
export function useDemo() {
  const [state, setState] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run: Run = useCallback((action) => {
    setPending((n) => n + 1);
    const result = queue.current.then(async () => {
      try {
        const next = await action();
        setState(next);
        setError(null);
        return next.user ? next : null;
      } catch (cause) {
        // The session ended: back to the sign-in page, with the reason.
        if (cause instanceof ApiError && cause.status === 401) setState({ user: null });
        setError((cause as Error).message);
        return null;
      } finally {
        setPending((n) => n - 1);
      }
    });
    queue.current = result;
    return result;
  }, []);

  useEffect(() => void run(api.state), [run]);

  return { state, error, busy: pending > 0, run, dismissError: useCallback(() => setError(null), []) };
}
