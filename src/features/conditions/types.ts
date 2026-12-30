import type { Level } from '@/features/mountain';

/** What the app shows for anything the resort hasn't told us. */
export const NA = 'NA';

export type Status = 'open' | 'closed' | 'na';

export interface TrailReport {
  /** Name as the resort spells it. */
  name: string;
  level: Level;
  day: Status;
  night: Status;
  surface: string;
  groomed: boolean;
  snowmaking: boolean;
  park: boolean;
}

export interface LiftReport {
  name: string;
  day: Status;
  night: Status;
  /** Opening and closing times as the resort writes them. */
  opens: string;
  closes: string;
  /** The same times in minutes after midnight, Eastern. */
  opensAt: number | null;
  closesAt: number | null;
}

export interface Snow {
  natural: string;
  snowmaking: string;
  new24h: string;
  weather: string;
  surface: string;
  daysOpen: string;
  inspected: string;
}

export interface Conditions {
  snow: Snow;
  lifts: LiftReport[];
  trails: TrailReport[];
  updated: { snow: string; lifts: string; trails: string };
  trailMapUrl: string | null;
}
