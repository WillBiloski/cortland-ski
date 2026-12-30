import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

export interface ResourceState<T> {
  data: T | null;
  /** When `data` was downloaded, in milliseconds. */
  fetchedAt: number | null;
  loading: boolean;
  /** Why the last download failed. Older data stays visible alongside it. */
  error: string | null;
}

export interface Resource<T> {
  get(): ResourceState<T>;
  subscribe(listener: () => void): () => void;
  /** Downloads again. Without `force`, does nothing while the data is still fresh. */
  refresh(force?: boolean): Promise<void>;
}

const TIMEOUT_MS = 20_000;

/** Something downloaded from the web and kept on the phone. */
export function createResource<T>(options: {
  /** Change this when the shape of T changes. */
  key: string;
  load: (signal: AbortSignal) => Promise<T>;
  /** How long before it is worth downloading again. */
  freshMs: number;
  /** How old saved data may be before it is dropped instead of shown. */
  keepMs: number;
}): Resource<T> {
  const { key, load, freshMs, keepMs } = options;
  const listeners = new Set<() => void>();
  let running: Promise<void> | null = null;
  let state: ResourceState<T> | null = null;

  function restore(): ResourceState<T> {
    const empty = { data: null, fetchedAt: null, loading: false, error: null };
    try {
      const saved = Storage.getItemSync(key);
      if (!saved) return empty;
      const { data, fetchedAt } = JSON.parse(saved) as { data: T; fetchedAt: number };
      return Date.now() - fetchedAt < keepMs ? { ...empty, data, fetchedAt } : empty;
    } catch {
      return empty;
    }
  }

  function set(next: Partial<ResourceState<T>>) {
    state = { ...get(), ...next };
    listeners.forEach(l => l());
  }

  function get(): ResourceState<T> {
    state ??= restore();
    return state;
  }

  async function run() {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    set({ loading: true });
    try {
      const data = await load(abort.signal);
      const fetchedAt = Date.now();
      set({ data, fetchedAt, loading: false, error: null });
      Storage.setItem(key, JSON.stringify({ data, fetchedAt })).catch(() => {});
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Something went wrong';
      const error = abort.signal.aborted ? 'The download took too long'
        : /network request failed|fetch failed/i.test(message) ? 'No connection' : message;
      const { fetchedAt } = get();
      const expired = fetchedAt !== null && Date.now() - fetchedAt >= keepMs;
      set({ loading: false, error, ...(expired ? { data: null, fetchedAt: null } : {}) });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    get,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh(force = false) {
      const { fetchedAt } = get();
      if (!force && fetchedAt !== null && Date.now() - fetchedAt < freshMs) return Promise.resolve();
      running ??= run().finally(() => { running = null; });
      return running;
    },
  };
}

/** Reads a resource and keeps it fresh while the screen is mounted and the app is open. */
export function useResource<T>(resource: Resource<T>): ResourceState<T> & { refresh: () => Promise<void> } {
  const state = useSyncExternalStore(resource.subscribe, resource.get);
  useEffect(() => {
    const check = () => { if (AppState.currentState === 'active') void resource.refresh(); };
    check();
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', check);
    return () => { clearInterval(timer); sub.remove(); };
  }, [resource]);
  return { ...state, refresh: () => resource.refresh(true) };
}
