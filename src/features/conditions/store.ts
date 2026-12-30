import { fetchPage } from '@/lib/html';
import { createResource, useResource } from '@/lib/resource';
import { CONDITIONS_PATH, NA_CONDITIONS, parseConditions } from './parse';

const MIN = 60_000;

/** Downloaded and read on the phone itself. There is no server in between. */
export const conditions = createResource({
  key: 'conditions.v1',
  load: async signal => parseConditions(await fetchPage(CONDITIONS_PATH, signal)),
  freshMs: 10 * MIN,
  // Yesterday's lifts are worse than no answer, so go back to NA.
  keepMs: 18 * 60 * MIN,
});

export function useConditions() {
  const state = useResource(conditions);
  return { ...state, report: state.data ?? NA_CONDITIONS };
}
