import type { Timing } from '@/features/tracking/types';

const SMOOTH_M = 40; // GPS is too rough to say how fast you were over less than this

/** Speeds down the timed stretch, in metres per second, at `at` from 0 at the top to 1 at the bottom. */
export function speeds(t: Pick<Timing, 'splits'>, lengthM: number): { at: number; mps: number }[] {
  const steps = t.splits.length - 1;
  const half = Math.max(1, Math.ceil(SMOOTH_M / (lengthM / steps) / 2));
  return t.splits.map((_, i) => {
    const a = Math.max(0, i - half);
    const b = Math.min(steps, i + half);
    const secs = t.splits[b]! - t.splits[a]!;
    return { at: i / steps, mps: secs > 0 ? (((b - a) / steps) * lengthM) / secs : 0 };
  });
}

/** Seconds spent in the top, middle and bottom third. */
export function thirds({ splits }: Pick<Timing, 'splits'>): [number, number, number] {
  const steps = splits.length - 1;
  const at = (share: number) => {
    const x = share * steps;
    const i = Math.min(steps - 1, Math.floor(x));
    return splits[i]! + (splits[i + 1]! - splits[i]!) * (x - i);
  };
  return [at(1 / 3), at(2 / 3) - at(1 / 3), at(1) - at(2 / 3)];
}
