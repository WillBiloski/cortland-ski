import { acceptFriend, endLink, friendDays, friendRuns, leaderboard, links, requestFriend, updateProfile } from '@/features/social/api';
import { testServer } from '@/features/social/client';
import { syncDays } from '@/features/social/sync';
import { restoreSession, savedSessions } from '@/features/tracking/db';
import { serverBests, serverTime } from '@/features/times/remote';
import { seasonOf } from '@/features/tracking/stats';

const mockSaved: { id: string }[] = [];
jest.mock('@/features/tracking/db', () => ({
  dropSessions: jest.fn(), clearPendingDelete: jest.fn(), pendingDeletes: () => [], refreshOldSessions: jest.fn(),
  savedSessions: jest.fn(() => []), hasSession: (id: string) => mockSaved.some(s => s.id === id),
  restoreSession: jest.fn((id: string) => { mockSaved.push({ id }); }),
}));
jest.mock('expo-sqlite/kv-store', () => {
  const kept = new Map<string, string>();
  return { __esModule: true, default: {
    getItemSync: (k: string) => kept.get(k) ?? null, setItemSync: (k: string, v: string) => { kept.set(k, v); }, removeItemSync: (k: string) => { kept.delete(k); },
    getItem: async (k: string) => kept.get(k) ?? null, setItem: async (k: string, v: string) => { kept.set(k, v); },
  } };
});

const server = testServer!;
const season = seasonOf(Date.now());
const states = async () => Object.fromEntries((await links()).map(l => [l.person.id, l.state]));

beforeEach(() => { mockSaved.length = 0; jest.clearAllMocks(); server.signIn('test-ben'); });

test('friends, requests and private stats behave like the real server', async () => {
  expect(await states()).toEqual({ 'test-ana': 'friend', 'test-kai': 'friend', 'test-zoe': 'incoming' });
  await acceptFriend('test-zoe');
  await endLink('test-kai');
  expect(await states()).toEqual({ 'test-ana': 'friend', 'test-zoe': 'friend' });

  expect(await requestFriend('Test_Max')).toBe('requested');
  expect((await states())['test-max']).toBe('outgoing');
  const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 6000);
  expect((await states())['test-max']).toBe('friend');
  now.mockRestore();
  await expect(requestFriend('nobody')).rejects.toThrow('not_found');

  await updateProfile({ display_name: 'Benny' });
  expect((await leaderboard(season)).find(s => s.user_id === 'test-ben')?.display_name).toBe('Benny');
});

test('days, boards and times all agree', async () => {
  const days = await friendDays();
  expect(new Set(days.map(d => d.user_id))).toEqual(new Set(['test-ana', 'test-kai']));
  const { day, runs } = await friendRuns(days[0]!.id);
  expect(runs).toHaveLength(day.runs);
  const { entries } = await serverBests(null);
  const theirs = entries.find(e => e.who?.id === 'test-ana')!;
  expect((await serverTime(theirs))?.timing.seconds).toBe(theirs.seconds);
});

test('signing in brings that person’s days back from their backup, and sends nothing of yours', async () => {
  jest.mocked(savedSessions).mockReturnValue([{ id: 'mine', owner: null, synced: false, backedUp: false, session: { runs: [1] } }] as never);
  await syncDays({ id: 'test-ben', username: 'test_ben', display_name: '', shares_stats: true, keeps_backup: true });
  expect(jest.mocked(restoreSession).mock.calls.map(c => c[0]).sort()).toEqual(['test-ben-1', 'test-ben-2', 'test-ben-3']);
  const [, owner, session] = jest.mocked(restoreSession).mock.calls[0]!;
  expect(owner).toBe('test-ben');
  expect(session.runs).toHaveLength(7);
  // The same times friends see, worked out again on this phone.
  const shared = (await serverBests(null)).entries.filter(e => !e.who).map(e => e.at);
  const local = jest.mocked(restoreSession).mock.calls.flatMap(c => c[2].runs.flatMap(r => r.parts.flatMap(p => (p.timing ? [p.timing.start] : []))));
  expect(local).toEqual(expect.arrayContaining(shared));
});

test('friends on the mountain are at the resort, and leaving ends it all', async () => {
  const { data } = await server.client.rpc('friends_live');
  expect(data).toHaveLength(2);
  for (const p of data as { lat: number; lon: number }[]) {
    expect(p.lat).toBeGreaterThan(42.486); expect(p.lat).toBeLessThan(42.518);
    expect(p.lon).toBeGreaterThan(-76.162); expect(p.lon).toBeLessThan(-76.118);
  }
  await server.client.auth.signOut({ scope: 'local' });
  expect(server.active()).toBe(false);
});
