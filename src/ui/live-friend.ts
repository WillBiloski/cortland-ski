import { getLift, getTrail } from '@/features/mountain';
import { featuresNear } from '@/features/mountain/pick';
import type { LiveFriend } from '@/features/social/live';
import { ago } from '@/lib/format';

/** "On Lift 2, just now" or "Near Odyssey, 4 min ago". */
export function whereabouts(f: LiveFriend, now: number): string {
  const near = featuresNear([f.lat, f.lon], 60, 60)[0];
  const place = !near ? 'At the mountain'
    : near.kind === 'lift' ? `On or near ${getLift(near.id)?.name}`
      : near.kind === 'trail' ? `Near ${getTrail(near.id)?.name}` : `Near ${near.id}`;
  return `${place}, ${ago(f.at, now)}`;
}
