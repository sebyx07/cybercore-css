import { useCallback, useEffect, useState } from 'react';

type Outcome = 'copied' | 'failed';

/** Copies text and reports the outcome for two seconds. */
export function useCopy(text: string): [Outcome | 'idle', () => void] {
  // An object, so that a second copy starts the two seconds again
  const [last, setLast] = useState<{ outcome: Outcome }>();

  // They count from when the outcome is on the screen: a page that is busy for longer would skip it
  useEffect(() => {
    if (!last) return;
    const timer = window.setTimeout(() => setLast(undefined), 2000);
    return () => window.clearTimeout(timer);
  }, [last]);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(
      () => setLast({ outcome: 'copied' }),
      () => setLast({ outcome: 'failed' })
    );
  }, [text]);

  return [last?.outcome ?? 'idle', copy];
}
