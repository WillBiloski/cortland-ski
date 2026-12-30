/**
 * Makes src/dev/test-profiles.json: made-up ski days for the test profiles.
 * They're simulated along the real lifts and trails and worked out by the app's
 * own code, so they look like recorded ones.
 *
 *   npm run build:test-profiles
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = await mkdtemp(path.join(os.tmpdir(), 'test-profiles-'));
try {
  const outfile = path.join(work, 'make.mjs');
  await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { simulate } from './test/simulate';
        export { analyze } from '@/features/tracking/analyze';
        export { packTrack, unpackTrack } from '@/features/tracking/pack';
        export { sharedDay } from '@/features/social/share';
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true, platform: 'node', format: 'esm', outfile,
  });
  const { simulate, analyze, packTrack, unpackTrack, sharedDay } = await import(pathToFileURL(outfile).href);

  /** Up a lift, down some trails at so many metres a second. */
  const lap = (ride, mps, ...ski) => [{ ride }, { wait: 40 }, { ski, mps }, { wait: 90 }];
  const day = (seed, legs) => {
    const start = Date.UTC(2026, 11, 30, 14, 30);
    // Packing rounds a little. Work from the packed track, so the app gets the same answers from it.
    const track = packTrack(simulate(legs, { seed, start }).map(f => ({ ...f, t: f.t - start })));
    return { start, track, session: analyze(unpackTrack(track).map(f => ({ ...f, t: f.t + start }))) };
  };
  /** Times count from the start of the day, so the app can move it to any date. */
  const shared = ({ start, session, track }) => {
    const { detail, id, season, started_at, ended_at, ...totals } = sharedDay('', session);
    return {
      ...totals,
      start: Date.parse(started_at) - start,
      end: Date.parse(ended_at) - start,
      detail: detail.map(r => ({ ...r, start: r.start - start, times: r.times.map(t => ({ ...t, at: t.at - start })) })),
      track,
    };
  };
  const EVERYWHERE = v => [
    ...lap('visions-express', v, 'elysian-fields', 'stoic', 'platonic'), ...lap('lift-1', v + 1, 'odyssey'),
    ...lap('visions-express', v, 'karyatis-way', 'meadow', 'platonic'), ...lap('lift-1', v + 2, 'olympian'),
    ...lap('visions-express', v, 'als-way'), ...lap('lift-1', v + 2.5, 'odyssey'), ...lap('lift-1', v, 'iliad'),
  ];
  const EASY = v => [
    ...lap('visions-express', v, 'karyatis-way', 'meadow', 'platonic'), ...lap('visions-express', v, 'castor'),
    ...lap('visions-express', v + 0.5, 'elysian-fields', 'stoic', 'platonic'), ...lap('visions-express', v + 0.5, 'karyatis-way', 'meadow', 'platonic'),
  ];

  const people = [
    { id: 'test-ben', username: 'test_ben', display_name: 'Ben (test)', days: [[2, 5, EVERYWHERE(12.4)], [5, 6, EVERYWHERE(11.6)], [300, 7, EVERYWHERE(13.5)]] },
    { id: 'test-ana', username: 'test_ana', display_name: 'Ana (test)', days: [[1, 8, EASY(9)], [3, 9, EVERYWHERE(9.5)]] },
    { id: 'test-kai', username: 'test_kai', display_name: 'Kai (test)', days: [[3, 10, EASY(7)]] },
    { id: 'test-max', username: 'test_max', display_name: 'Max (test)', days: [[5, 11, EVERYWHERE(10.5)]] },
    { id: 'test-zoe', username: 'test_zoe', display_name: 'Zoe (test)', days: [[1, 12, EASY(8)]] },
  ].map(p => ({ ...p, days: p.days.map(([daysAgo, seed, legs]) => ({ daysAgo, ...shared(day(seed, legs)) })) }));

  await writeFile(path.join(root, 'src/dev/test-profiles.json'), JSON.stringify(people) + '\n');
  for (const p of people) console.log(p.display_name, p.days.map(d => `${d.runs} runs, ${d.detail.flatMap(r => r.times).length} times`).join(' | '));
} finally {
  await rm(work, { recursive: true, force: true });
}
