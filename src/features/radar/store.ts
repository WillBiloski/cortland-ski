import { createResource } from '@/lib/resource';
import { loadRadar } from './frames';

export const radar = createResource({
  key: 'radar.v3',
  load: loadRadar,
  freshMs: 4 * 60_000,
  keepMs: 30 * 60_000,
});
