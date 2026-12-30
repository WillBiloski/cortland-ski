import { useSyncExternalStore } from 'react';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import { account } from '@/features/social/account';
import { client, SocialError } from '@/features/social/api';
import { supabase } from '@/features/social/client';
import { canNotify } from '@/lib/notify';

/** What this phone wants to be told about. The server keeps a copy, because it does the telling. */
export interface Alerts {
  /** Tell me at this many inches of new snow. Null is off. */
  snow: number | null;
  trails: string[];
  lifts: string[];
}

const KEY = 'alerts.v1';
const NONE: Alerts = { snow: null, trails: [], lifts: [] };
const PROJECT = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;

/** Alerts need a server to notice changes and an Expo project to send them through. */
export const ALERTS_READY = !!supabase && !!PROJECT;

let state: Alerts | null = null;
let token: string | null = null;
const listeners = new Set<() => void>();

function get(): Alerts {
  if (!state) {
    try {
      const saved = Storage.getItemSync(KEY);
      state = saved ? { ...NONE, ...JSON.parse(saved) } : NONE;
    } catch {
      state = NONE;
    }
  }
  return state!;
}

function put(next: Alerts) {
  state = next;
  Storage.setItemSync(KEY, JSON.stringify(next));
  listeners.forEach(l => l());
}

const any = (a: Alerts) => a.snow !== null || a.trails.length + a.lifts.length > 0;

async function send(a: Alerts, ask: boolean) {
  if (!any(a)) {
    if (!token) return;
    const { error } = await client().from('alerts').delete().eq('token', token);
    if (error) throw error;
    return;
  }
  if (!await canNotify(ask)) throw new SocialError('Notifications are off for Cortland Ski. Turn them on in Settings.');
  token = (await Notifications.getExpoPushTokenAsync({ projectId: PROJECT })).data;
  const { error } = await client().rpc('save_alerts', { p_token: token, p_snow_inches: a.snow, p_trails: a.trails, p_lifts: a.lifts });
  if (error) throw error;
}

export const alerts = {
  get,
  /** Saves a change here and on the server, and undoes it if the server doesn't get it. */
  async change(next: Partial<Alerts>) {
    const before = get();
    put({ ...before, ...next });
    try {
      await send(get(), true);
    } catch (e) {
      put(before);
      throw e;
    }
  },
  toggle(kind: 'trails' | 'lifts', id: string) {
    const list = get()[kind];
    return this.change({ [kind]: list.includes(id) ? list.filter(x => x !== id) : [...list, id] });
  },
  /** A phone's address can change, so give the server the current one now and then. */
  async refresh() {
    if (ALERTS_READY && account.get().status === 'ready' && any(get())) await send(get(), false);
  },
};

// Alerts belong to an account, so they stop when it signs out.
account.onSignOut(async () => {
  if (!any(get())) return;
  put(NONE);
  if (!token && ALERTS_READY) token = (await Notifications.getExpoPushTokenAsync({ projectId: PROJECT })).data;
  await send(NONE, false);
});

export const useAlerts = () => useSyncExternalStore(
  l => { listeners.add(l); return () => { listeners.delete(l); }; },
  get,
);
