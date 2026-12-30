import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time, kept moving. Screens must use this and not Date.now():
 * React Compiler caches what it works out while drawing, so a time read there would stand still.
 */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, everyMs);
    const app = AppState.addEventListener('change', s => { if (s === 'active') tick(); });
    return () => { clearInterval(timer); app.remove(); };
  }, [everyMs]);
  return now;
}
