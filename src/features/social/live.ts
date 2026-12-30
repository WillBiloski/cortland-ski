import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { recorder } from '@/features/tracking/recorder';
import type { Fix } from '@/features/tracking/types';
import { account } from './account';
import { client, me, ok } from './api';

/**
 * Shows you to friends on the map while you record. Off at the start of every
 * day, and off again when it finishes. Only your latest position is sent, and
 * the server refuses any that isn't at the resort.
 */

const EVERY_MS = 20_000;
/** Which recording sharing was turned on for, so a restarted app carries on but a new day doesn't. */
const ON = 'live.on';
/** Set until the server confirms your last position is gone. */
const CLEAR = 'live.clear';

let on = false;
let restored = false;
let latest: Fix | null = null;
let sentAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Requests go one at a time, so a late position can't arrive after "stop". */
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

const read = (key: string) => { try { return Storage.getItemSync(key); } catch { return null; } };

function setOn(next: boolean) {
  on = next;
  if (on) Storage.setItemSync(ON, String(recorder.get().startedAt));
  else Storage.removeItemSync(ON);
  listeners.forEach(l => l());
}

function send() {
  if (timer) clearTimeout(timer);
  timer = null;
  queue = queue.then(async () => {
    const fix = latest;
    if (!on || !fix) return;
    latest = null;
    sentAt = Date.now();
    const { error } = await client().rpc('share_position', {
      p_lat: fix.lat, p_lon: fix.lon, p_seconds_ago: Math.max(0, Math.round((Date.now() - fix.t) / 1000)),
    });
    if (error) latest ??= fix; // no signal: go again with the next reading
  }).catch(() => {});
}

async function clear() {
  // Still set from a day that ended with the app closed? Then it needs clearing too.
  if (on || (read(CLEAR) !== '1' && !read(ON))) return;
  if (read(ON) === String(recorder.get().startedAt)) return;
  const { error } = await client().from('live_positions').delete().eq('user_id', await me());
  if (!error) { Storage.removeItemSync(CLEAR); Storage.removeItemSync(ON); }
}

recorder.onFix(fix => {
  if (!restored) {
    restored = true;
    if (read(ON) && read(ON) === String(recorder.get().startedAt)) setOn(true);
  }
  if (!fix) { if (on) live.stop(); return; }
  if (!on) return;
  latest = fix;
  const wait = sentAt + EVERY_MS - Date.now();
  if (wait <= 0) send();
  else timer ??= setTimeout(send, wait);
});

// If there was no signal when you stopped, try again until the server hears.
AppState.addEventListener('change', s => { if (s === 'active' && !on) void clear().catch(() => {}); });
account.onSignOut(async () => { if (on) live.stop(); await queue; });

export const live = {
  start() {
    setOn(true);
    const { last, here } = recorder.get();
    if (last && here) { latest = last; send(); }
  },
  stop() {
    Storage.setItemSync(CLEAR, '1');
    setOn(false);
    latest = null;
    if (timer) clearTimeout(timer);
    timer = null;
    queue = queue.then(clear).catch(() => {});
  },
  clear,
};

export const useSharingLive = () => useSyncExternalStore(
  l => { listeners.add(l); return () => { listeners.delete(l); }; },
  () => on,
);

export interface LiveFriend { id: string; name: string; lat: number; lon: number; at: number }

async function friendsLive(): Promise<LiveFriend[]> {
  const rows = ok(await client().rpc('friends_live')) as { user_id: string; display_name: string; lat: number; lon: number; at: string }[];
  return rows.map(r => ({ id: r.user_id, name: r.display_name, lat: r.lat, lon: r.lon, at: Date.parse(r.at) }));
}

const HOUR = 3_600_000;

/** Friends on the mountain, checked every 20 seconds while `active`. */
export function useFriendsLive(active: boolean): LiveFriend[] {
  const [friends, setFriends] = useState<LiveFriend[]>([]);
  const load = useCallback(async () => {
    if (AppState.currentState !== 'active') return;
    try {
      setFriends(await friendsLive());
    } catch {
      // Keep the last known positions: each one shows its age. Drop them once they're old.
      setFriends(f => f.filter(x => Date.now() - x.at < HOUR));
    }
  }, []);
  useEffect(() => {
    if (!active) return;
    const first = setTimeout(load, 0);
    const repeat = setInterval(load, EVERY_MS);
    return () => { clearTimeout(first); clearInterval(repeat); };
  }, [active, load]);
  return friends;
}
