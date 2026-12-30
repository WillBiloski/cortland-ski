import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { LEVEL_NAME, LEVELS, TRAILS, type Level } from '@/features/mountain';
import { account, useAccount } from '@/features/social/account';
import { leaderboard, type Standing } from '@/features/social/api';
import { useTrailTimes } from '@/features/times/hooks';
import type { Ranked } from '@/features/times/board';
import { isTimed } from '@/features/tracking/timing';
import { seasonOf } from '@/features/tracking/stats';
import { feet, miles, mph, place, plural, raceTime, whole } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { useRemote } from '@/lib/use-remote';
import { Avatar } from './avatar';
import { Empty } from './empty';
import { Fold } from './fold';
import { Bar, Board, Card, Choices, LevelIcon, Notice, Row, Section, Txt } from './kit';
import { space, useTheme } from './theme';

/** What each view gives the page around it. */
export interface BoardView { body: ReactNode; refreshing: boolean; reload: () => void }

/** Trails in the order of the trail signs, easiest first. */
const TIMED = LEVELS.flatMap(level => TRAILS.filter(t => t.level === level && isTimed(t)));
/** Up to this many trails fit without folding them away. */
const FEW = 12;

const PERIODS = (season: string) => [{ key: 'season', label: `This season, ${season}` }, { key: 'all', label: 'All time' }] as const;

/** Fastest times, trail by trail. Works without an account, with only you on it. */
export function TrailTimes({ children }: { children: (view: BoardView) => ReactNode }) {
  const season = seasonOf(useNow());
  const [period, setPeriod] = useState<'season' | 'all'>('season');
  const { boards, error, stale, loading, reload, signedIn } = useTrailTimes(period === 'season' ? season : null);
  const [toggled, setToggled] = useState<Partial<Record<Level, boolean>>>({});
  const raced = TIMED.filter(x => boards.has(x.id));
  const yours = raced.filter(x => boards.get(x.id)!.some(e => !e.who));
  const led = yours.filter(x => boards.get(x.id)!.some(e => !e.who && e.rank === 1)).length;
  const rivals = new Set([...boards.values()].flat().flatMap(e => (e.who ? [e.who.id] : []))).size;

  const body = (
    <>
      {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
      {stale ? <Notice text="No connection. Friends’ times are from last time." action="Try again" onAction={reload} /> : null}
      {raced.length ? (
        <Board>
          <View>
            <Txt size="huge" tabular>{rivals ? led : yours.length}</Txt>
            <Txt size="small" dim>
              {rivals ? `of ${plural(raced.length, 'trail')} led by you, against ${plural(rivals, 'friend')}` : `${yours.length === 1 ? 'trail' : 'trails'} with a time`}
            </Txt>
          </View>
        </Board>
      ) : null}
      <Section title="Fastest times" note="Tap a trail to compare runs">
        <Choices options={PERIODS(season)} value={period} onChange={setPeriod} />
        {raced.length ? (
          <View style={{ gap: space.s }}>
            {LEVELS.map(level => {
              const group = raced.filter(x => x.level === level);
              if (!group.length) return null;
              const open = toggled[level] ?? raced.length <= FEW;
              return (
                <Fold
                  key={level}
                  left={<View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={level} size={18} /></View>}
                  title={LEVEL_NAME[level]}
                  note={`${plural(group.length, 'trail')} timed`}
                  open={open}
                  onToggle={() => setToggled(x => ({ ...x, [level]: !open }))}
                >
                  {group.map(x => {
                    const board = boards.get(x.id)!;
                    const [first] = board;
                    return (
                      <Row
                        key={x.id}
                        left={<Avatar name={first!.who?.name ?? 'You'} id={first!.who?.id} size={32} />}
                        title={x.name}
                        note={standing(board)}
                        right={<Txt bold tabular>{raceTime(first!.seconds)}</Txt>}
                        onPress={() => router.push({ pathname: '/times/[trail]', params: { trail: x.id } })}
                      />
                    );
                  })}
                </Fold>
              );
            })}
          </View>
        ) : loading && signedIn ? <Card><Txt dim>Loading…</Txt></Card> : (
          <Empty icon="speed" title="No times yet" text="Record a ski day. Every trail you ski from top to bottom gets a time." action="Go to Track" onAction={() => router.navigate('/track')} />
        )}
        {raced.length ? <Txt size="small" dim>{plural(TIMED.length - raced.length, 'more trail')} can be timed. Ski one from top to bottom while recording.</Txt> : null}
      </Section>
    </>
  );
  return children({ body, refreshing: loading && signedIn && raced.length > 0, reload });
}

/** Who leads, and where that leaves you. */
function standing(board: Ranked[]): string {
  const [first] = board;
  const you = board.find(e => !e.who);
  if (!first!.who) return board.length > 1 ? `You lead ${plural(board.length - 1, 'friend')}` : 'Your best';
  if (!you) return `${first!.who.name} leads. No time from you yet`;
  const gap = Math.round(you.seconds) - Math.round(first!.seconds);
  return gap ? `${first!.who.name} leads. You’re ${place(you.rank)}, ${plural(gap, 'second')} behind` : `You’re level with ${first!.who.name}`;
}

const METRICS = [
  { key: 'drop_m', label: 'Vertical', of: 'vertical', show: (s: Standing) => `${feet(s.drop_m)} ft` },
  { key: 'runs', label: 'Runs', of: 'runs', show: (s: Standing) => whole(s.runs) },
  { key: 'days', label: 'Days', of: 'days', show: (s: Standing) => whole(s.days) },
  { key: 'trails', label: 'Trails', of: 'trails skied', show: (s: Standing) => whole(s.trails) },
  { key: 'dist_m', label: 'Distance', of: 'distance', show: (s: Standing) => `${miles(s.dist_m)} mi` },
  { key: 'top_mps', label: 'Top speed', of: 'top speed', show: (s: Standing) => `${mph(s.top_mps)} mph` },
] as const;
type Metric = (typeof METRICS)[number]['key'];

/** The season's totals, you against your friends. Needs an account. */
export function SeasonTotals({ children }: { children: (view: BoardView) => ReactNode }) {
  const t = useTheme();
  const { profile } = useAccount();
  const [metric, setMetric] = useState<Metric>('drop_m');
  const season = seasonOf(useNow());
  const { data, error, loading, reload } = useRemote(useCallback(async () => {
    await account.sync().catch(() => {}); // your newest day first, or the standings leave it out
    return leaderboard(season);
  }, [season]));

  const chosen = METRICS.find(m => m.key === metric)!;
  const ranked = [...(data ?? [])]
    .filter(s => s.shares_stats || s.user_id === profile?.id)
    .sort((a, b) => b[metric] - a[metric]);
  const top = ranked[0]?.[metric] || 1;
  const rankOf = (s: Standing) => ranked.findIndex(x => x[metric] === s[metric]) + 1;
  const you = ranked.find(s => s.user_id === profile?.id);
  const hidden = (data ?? []).filter(s => !s.shares_stats && s.user_id !== profile?.id);

  const body = (
    <>
      {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
      <Board>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.l }}>
          <View style={{ flex: 1 }}>
            <Txt size="huge" tabular>{you ? place(rankOf(you)) : 'NA'}</Txt>
            <Txt size="small" dim>{ranked.length > 1 ? `of ${ranked.length} for ${chosen.of}` : `for ${chosen.of}`}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt size="title" tabular>{you ? chosen.show(you) : 'NA'}</Txt>
            <Txt size="small" dim>{season}</Txt>
          </View>
        </View>
      </Board>
      <Section title="Season totals">
        <Choices options={METRICS} value={metric} onChange={setMetric} />
        {ranked.length ? (
          <Card style={{ gap: space.l }}>
            {ranked.map(s => {
              const me = s.user_id === profile?.id;
              return (
                <Pressable
                  key={s.user_id}
                  disabled={me}
                  onPress={() => router.push({ pathname: '/friend/[id]', params: { id: s.user_id } })}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, opacity: pressed ? 0.6 : 1 })}
                  accessibilityRole={me ? undefined : 'button'}
                  accessibilityLabel={`${place(rankOf(s))}. ${me ? 'You' : s.display_name}, ${chosen.show(s)}`}
                >
                  <Txt bold tabular dim style={{ minWidth: 16 }}>{rankOf(s)}</Txt>
                  <Avatar name={s.display_name} id={me ? undefined : s.user_id} size={36} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', gap: space.m }}>
                      <Txt bold style={{ flex: 1 }} numberOfLines={1}>{me ? 'You' : s.display_name}</Txt>
                      <Txt bold tabular>{chosen.show(s)}</Txt>
                    </View>
                    <Bar value={s[metric] / top} color={me ? t.accent : t.ink2} />
                  </View>
                </Pressable>
              );
            })}
          </Card>
        ) : <Card><Txt dim>{loading ? 'Loading…' : 'NA'}</Txt></Card>}
        {ranked.length > 1 ? <Txt size="small" dim>Tap a friend to compare seasons.</Txt> : null}
        {ranked.length === 1 ? <Empty icon="friends" title="It’s just you so far" text="Add friends to see who’s ahead." action="Add a friend" onAction={() => router.push('/add-friend')} /> : null}
        {hidden.length ? <Txt size="small" dim>{hidden.map(h => h.display_name).join(', ')} {hidden.length === 1 ? 'keeps' : 'keep'} their stats private.</Txt> : null}
      </Section>
    </>
  );
  return children({ body, refreshing: loading && !!data, reload });
}
