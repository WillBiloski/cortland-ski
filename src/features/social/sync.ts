import { useSyncExternalStore } from 'react';
import { ANALYSIS } from '@/features/tracking/analyze';
import {
  clearPendingDelete, hasSession, isYours, markBackedUp, markSynced, pendingDeletes, readFixes, refreshOldSessions,
  restoreSession, savedSessions,
} from '@/features/tracking/db';
import { packTrack, unpackTrack } from '@/features/tracking/pack';
import type { Session } from '@/features/tracking/types';
import { client, ok, type MyProfile } from './api';
import { testServer } from './client';
import { sharedDay } from './share';

/**
 * Keeps this phone and the server in step. Two separate copies go up: totals
 * and times that friends can see, and a full backup that only you can read.
 *
 * Nothing on the phone is ever deleted because it's missing from the server.
 */

export interface Restoring { done: number; total: number }
let restoring: Restoring | null = null;
const listeners = new Set<() => void>();
function setRestoring(next: Restoring | null) {
  restoring = next;
  listeners.forEach(l => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};
/** Set while days are coming back from a backup. */
export const useRestoring = () => useSyncExternalStore(subscribe, () => restoring);

/** Runs every job, then reports the first failure. One bad day must not hold up the others. */
async function each<T>(items: readonly T[], job: (item: T) => Promise<void>) {
  let failed: unknown = null;
  for (const item of items) {
    try {
      await job(item);
    } catch (e) {
      failed ??= e;
    }
  }
  if (failed) throw failed;
}

async function sendDeletes(me: string) {
  await each(pendingDeletes(me), async id => {
    for (const table of ['ski_sessions', 'backups']) {
      const { error } = await client().from(table).delete().eq('id', id);
      if (error) throw error;
    }
    clearPendingDelete(id);
  });
}

/** Days recorded under another account on this phone aren't yours to send. */
const mineToSend = (me: string) => savedSessions().filter(s => isYours(s, me));

async function shareDays(me: string) {
  await each(mineToSend(me).filter(s => !s.synced && s.session.runs.length), async ({ id, session }) => {
    const { error } = await client().from('ski_sessions').upsert({ ...sharedDay(id, session), user_id: me });
    if (error) throw error;
    markSynced(id, me);
  });
}

async function sendBackups(me: string) {
  await each(mineToSend(me).filter(s => !s.backedUp), async ({ id, session }) => {
    const { error } = await client().from('backups').upsert({
      user_id: me, id, started_at: new Date(session.start).toISOString(),
      analysis: ANALYSIS, summary: session, track: packTrack(readFixes(id)),
    });
    if (error) throw error;
    markBackedUp(id, me);
  });
}

async function restoreMissing(me: string) {
  const there = ok(await client().from('backups').select('id').order('started_at', { ascending: false })) as { id: string }[];
  const missing = there.filter(b => !hasSession(b.id));
  if (!missing.length) return;
  let done = 0;
  setRestoring({ done, total: missing.length });
  try {
    await each(missing, async ({ id }) => {
      const row = ok(await client().from('backups').select('summary, analysis, track').eq('id', id).single()) as
        { summary: Session; analysis: number; track: string };
      restoreSession(id, me, row.summary, row.analysis, unpackTrack(row.track));
      setRestoring({ done: ++done, total: missing.length });
    });
  } finally {
    setRestoring(null);
  }
  await refreshOldSessions();
}

let syncing: Promise<void> | null = null;
let again = false;
/** Whoever is signed in, with the settings they have now rather than when the sync began. */
let latest: MyProfile;

async function run() {
  let failed: unknown = null;
  do {
    again = false;
    const { id, keeps_backup } = latest;
    // Days you record while trying a test profile stay yours, and wait for your own account.
    const jobs = testServer?.active() ? [sendDeletes, restoreMissing]
      : [sendDeletes, shareDays, ...(keeps_backup ? [sendBackups, restoreMissing] : [])];
    failed = await each(jobs, job => job(id)).then(() => null, e => e);
  } while (again);
  if (failed) throw failed;
}

/** Finishes when everything is in step, including a sync that was already under way. */
export function syncDays(profile: MyProfile): Promise<void> {
  if (syncing && (latest.id !== profile.id || latest.keeps_backup !== profile.keeps_backup || pendingWork(profile))) again = true;
  latest = profile;
  syncing ??= run().finally(() => { syncing = null; });
  return syncing;
}

/** Whether something arrived since the sync under way began. */
const pendingWork = ({ id, keeps_backup }: MyProfile) => pendingDeletes(id).length > 0
  || mineToSend(id).some(s => (!s.synced && s.session.runs.length > 0) || (keeps_backup && !s.backedUp));
