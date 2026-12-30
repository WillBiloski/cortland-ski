import { useCallback, useMemo } from 'react';
import { account, useAccount } from '@/features/social/account';
import { useSessions } from '@/features/tracking/hooks';
import { useRemote } from '@/lib/use-remote';
import { myTimes, rank } from './board';
import { serverBests } from './remote';

/**
 * Every trail's board for a season, or for all time. Your times come from this
 * phone, so they're there without an account or a signal. Friends' are added.
 */
export function useTrailTimes(season: string | null) {
  const saved = useSessions();
  const { status, profile } = useAccount();
  const me = profile?.id ?? null;
  const { data, error, loading, reload } = useRemote(useCallback(async () => {
    if (status !== 'ready') return null;
    await account.sync().catch(() => {}); // your newest times first, so friends see them too
    return { season, ...await serverBests(season) };
  }, [status, season]));
  // Until the new season's answer is here, the last one is for the wrong season.
  const friends = data?.season === season ? data : null;
  const mine = useMemo(() => myTimes(saved, me, season), [saved, me, season]);
  const boards = useMemo(() => rank([...mine, ...(friends?.entries ?? [])]), [mine, friends]);
  return { boards, mine, error, stale: friends?.stale ?? false, loading, reload, signedIn: status === 'ready' };
}
