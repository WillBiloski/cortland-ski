import { useMemo } from 'react';
import { resort } from '@/features/resort/store';
import { resortClock } from '@/lib/resort-time';
import { useResource } from '@/lib/resource';
import { useNow } from '@/lib/use-now';
import { datesShown, openState, week } from './hours';
import { venues } from './parse';

/** Every place to eat, with today's hours worked out for right now. */
export function useDining() {
  const now = useNow();
  const hours = useResource(resort.hours);
  const pages = useResource(resort.dining);
  const { date } = resortClock(now);
  const all = useMemo(() => {
    if (!hours.data) return [];
    const dates = datesShown(hours.data.through, date);
    return venues(hours.data.groups, pages.data ?? []).map(v => ({ ...v, week: week(v.hours, dates) }));
  }, [hours.data, pages.data, date]);
  return {
    venues: all.map(v => ({ ...v, state: openState(v.hours, v.week, now) })),
    today: date,
    updated: hours.data?.updated ?? null,
    loading: hours.loading || pages.loading,
    known: !!hours.data,
    error: hours.error,
    refresh: async () => { await Promise.all([hours.refresh(), pages.refresh()]); },
  };
}

export type OpenVenue = ReturnType<typeof useDining>['venues'][number];
