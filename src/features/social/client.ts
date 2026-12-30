import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Null until the two settings in .env are filled in. Everything but Friends works without it. */
export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, {
      auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

/**
 * People to try the app with, only when it's run from a computer. Metro drops
 * the whole folder from release builds, because __DEV__ is false in them.
 */
export const testServer = __DEV__
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ? (require('@/dev/test-server') as typeof import('@/dev/test-server')).testServer
  : null;

if (supabase) {
  const { auth } = supabase;
  AppState.addEventListener('change', s => {
    if (s === 'active') void auth.startAutoRefresh();
    else void auth.stopAutoRefresh();
  });
}
