import { useMemo, useSyncExternalStore } from 'react';
import { useAccount } from '@/features/social/account';
import { useNow } from '@/lib/use-now';
import { isYours, savedSessions, subscribeSessions } from './db';
import { seasonOf, totals } from './stats';

/** Your days on this phone. When someone else has signed in here too, theirs are left out. Signed out, it's all of them. */
export function useSessions() {
  const all = useSyncExternalStore(subscribeSessions, savedSessions);
  const { id } = useAccount();
  return useMemo(() => (id ? all.filter(s => isYours(s, id)) : all), [all, id]);
}

/** This season's sessions and what they add up to. */
export function useSeason() {
  const saved = useSessions();
  const season = seasonOf(useNow());
  return useMemo(() => {
    const current = saved.filter(s => seasonOf(s.session.start) === season).map(s => s.session);
    const all = saved.map(s => s.session);
    return { season, saved, all, current, totals: totals(current), allTime: totals(all) };
  }, [saved, season]);
}
