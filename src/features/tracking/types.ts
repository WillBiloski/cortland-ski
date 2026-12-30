/** One GPS reading. */
export interface Fix {
  t: number;
  lat: number;
  lon: number;
  /** Metres per second from the GPS chip, or null when it didn't know. */
  speed: number | null;
  /** Radius the true position is probably within, in metres. */
  acc: number | null;
}

/**
 * One go down a trail, timed over the middle of it. People join and leave a
 * trail in different places, so the ends would make times impossible to compare.
 */
export interface Timing {
  /** When you crossed the first mark. */
  start: number;
  /** Seconds between the marks, stops included. */
  seconds: number;
  topMps: number;
  /** Distance skied between the marks. Wide turns make it longer than the trail. */
  distM: number;
  /** Seconds spent standing still. */
  stoppedS: number;
  /** Seconds since the first mark at evenly spaced points, from 0 up to `seconds`. */
  splits: number[];
}

export interface TrailPart {
  /** Trail id, or null for ground that isn't a mapped trail. */
  trail: string | null;
  distM: number;
  topMps: number;
  /** Which part of the trail was skied, from 0 at the top to 1 at the bottom. */
  from: number;
  to: number;
  /** Set when the whole timed stretch was skied without losing GPS. */
  timing?: Timing;
}

export interface Run {
  start: number;
  end: number;
  /** Time spent moving, in seconds. */
  movingS: number;
  dropM: number;
  distM: number;
  topMps: number;
  avgMps: number;
  /** The lift taken just before, if any. */
  lift: string | null;
  parts: TrailPart[];
}

export interface Ride {
  /** Lift id, or null when it was clearly a lift but not clear which. */
  lift: string | null;
  start: number;
  end: number;
  riseM: number;
}

export interface Session {
  start: number;
  end: number;
  runs: Run[];
  rides: Ride[];
  /** Metres climbed under your own power. */
  hikedM: number;
  dropM: number;
  distM: number;
  topMps: number;
  avgMps: number;
  movingS: number;
  liftS: number;
  /** Trails skied for at least a third of their length, over the whole session. */
  collected: string[];
}
