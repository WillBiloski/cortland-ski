import type { LiftState } from '@/features/conditions/parse';
import { NA, type LiftReport } from '@/features/conditions/types';
import { Pill } from './kit';

export function LiftPill({ lift, state }: { lift: LiftReport; state: LiftState }) {
  switch (state) {
    case 'running': return <Pill text="Running" tone="open" />;
    case 'later': return <Pill text={`Opens ${lift.opens}`} tone="warn" />;
    case 'done': return <Pill text="Done for today" />;
    case 'closed': return <Pill text="Closed" />;
    case 'na': return <Pill text={NA} />;
  }
}

/** "8:30 AM to 9:00 PM", or as much of it as the resort gives. */
export function liftHours({ opens, closes }: LiftReport): string | undefined {
  if (opens !== NA && closes !== NA) return `${opens} to ${closes}`;
  if (opens !== NA) return `From ${opens}`;
  return closes !== NA ? `Until ${closes}` : undefined;
}
