import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { friendly } from '@/features/social/api';

/**
 * Loads something each time the screen comes into view, keeping the last answer while reloading.
 * `load` must keep the same identity between draws: wrap it in useCallback.
 */
export function useRemote<T>(load: () => Promise<T>) {
  const [state, set] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const reload = useCallback(async () => {
    set(s => ({ ...s, loading: true }));
    try {
      const data = await load();
      set({ data, error: null, loading: false });
    } catch (e) {
      set(s => ({ ...s, error: friendly(e), loading: false }));
    }
  }, [load]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  return { ...state, reload };
}
