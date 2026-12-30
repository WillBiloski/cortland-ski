import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { liftState, type LiftState } from '@/features/conditions/parse';
import { useConditions } from '@/features/conditions/store';
import { surfaceWords } from '@/features/conditions/surface';
import { NA, type LiftReport, type TrailReport } from '@/features/conditions/types';
import { LEVEL_NAME, LEVELS, LIFTS, trailForSiteName, type Level } from '@/features/mountain';
import { describe } from '@/features/weather/parse';
import { weather } from '@/features/weather/store';
import { ago, hourOf } from '@/lib/format';
import { resortClock } from '@/lib/resort-time';
import { useResource } from '@/lib/resource';
import { useNow } from '@/lib/use-now';
import { Field } from '@/ui/field';
import { Fold } from '@/ui/fold';
import { Icon, Glyph } from '@/ui/icon';
import { Card, Choices, IconButton, LevelIcon, List, Notice, Page, Pill, Row, Section, Stat, Stats, Txt } from '@/ui/kit';
import { LiftPill, liftHours } from '@/ui/lift-pill';
import { SettingsButton } from '@/ui/settings-button';
import { space, useTheme } from '@/ui/theme';
import { Tiles } from '@/ui/tiles';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'groomed', label: 'Groomed' },
  { key: 'night', label: 'Night' },
  { key: 'park', label: 'Parks' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

const isOpen = (t: TrailReport) => t.day === 'open' || t.night === 'open';
const MATCH: Record<Filter, (t: TrailReport) => boolean> = {
  all: () => true,
  open: isOpen,
  groomed: t => t.groomed,
  night: t => t.night === 'open',
  park: t => t.park,
};

export default function Mountain() {
  const { report, data, fetchedAt, loading, error, refresh } = useConditions();
  const time = useNow();
  const now = new Date(time);
  const lifts = [...report.lifts].sort((a, b) => ORDER[liftState(a, now)] - ORDER[liftState(b, now)]);

  return (
    <Page
      title="Greek Peak"
      refreshing={loading && !!data}
      onRefresh={refresh}
      aside={
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <IconButton name="bell" label="Alerts" onPress={() => router.push('/alerts')} />
          <SettingsButton />
        </View>
      }
    >
      <View style={{ gap: space.m, marginTop: -space.m }}>
        <Txt size="small" dim>
          {data
            ? `Resort updated ${report.updated.trails}. Checked ${ago(fetchedAt!, time)}.`
            : loading ? 'Reading greekpeak.net…' : 'No report yet.'}
        </Txt>
        {error ? <Notice text={`${error}. ${data ? 'Showing the last report.' : ''}`} action="Try again" onAction={refresh} /> : null}
        <Board trails={report.trails} lifts={report.lifts} known={!!data} now={now} />
      </View>

      <Tiles items={[
        { icon: 'ticket', label: 'Tickets', onPress: () => router.push('/resort') },
        { icon: 'star', label: 'Specials', onPress: () => router.push({ pathname: '/resort', params: { view: 'specials' } }) },
        { icon: 'gear', label: 'Rentals', onPress: () => router.push({ pathname: '/resort', params: { view: 'gear' } }) },
        { icon: 'hours', label: 'Hours', onPress: () => router.push({ pathname: '/resort', params: { view: 'hours' } }) },
      ]}
      />

      <Section title="Snow">
        <Card>
          <Stats>
            <Stat value={report.snow.new24h} label="New, 24 hours" />
            <Stat value={report.snow.natural} label="Natural depth" />
            <Stat value={report.snow.snowmaking} label="Snowmaking depth" />
            <Stat value={report.snow.daysOpen} label="Days open" />
            <Stat value={report.snow.weather} label="Sky" />
            <Stat value={report.snow.inspected} label="Inspected" />
          </Stats>
          <Txt size="small" dim>Surface: {surfaceWords(report.snow.surface)}</Txt>
        </Card>
      </Section>

      <WeatherStrip />

      <Section title="Lifts" note={data ? `Updated ${report.updated.lifts}` : undefined}>
        <List>{lifts.map(l => <LiftRow key={l.name} lift={l} now={now} />)}</List>
      </Section>

      <Trails trails={report.trails} known={!!data} />
    </Page>
  );
}

/** Folded away by rating, because there are 57 of them. Searching or filtering opens the groups that match. */
function Trails({ trails, known }: { trails: TrailReport[]; known: boolean }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [toggled, setToggled] = useState<Partial<Record<Level, boolean>>>({});
  const words = plain(query);
  const narrowed = filter !== 'all' || !!words;
  const shown = trails.filter(MATCH[filter]).filter(t => plain(t.name).includes(words));
  const narrow = (work: () => void) => { work(); setToggled({}); };
  return (
    <Section title="Trails">
      <Field label="Find a trail" bare icon="search" value={query} onChangeText={v => narrow(() => setQuery(v))} placeholder="Find a trail" returnKeyType="search" clearButtonMode="while-editing" />
      <Choices options={FILTERS} value={filter} onChange={f => narrow(() => setFilter(f))} />
      <View style={{ gap: space.s }}>
        {LEVELS.map(level => {
          const group = shown.filter(t => t.level === level);
          if (!group.length) return null;
          const open = toggled[level] ?? narrowed;
          return (
            <Fold
              key={level}
              left={<View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={level} size={18} /></View>}
              title={LEVEL_NAME[level]}
              note={known ? `${group.filter(isOpen).length} of ${group.length} open` : NA}
              open={open}
              onToggle={() => setToggled(x => ({ ...x, [level]: !open }))}
            >
              {group.map(t => <TrailRow key={t.name} trail={t} />)}
            </Fold>
          );
        })}
      </View>
      {!shown.length ? <Card><Txt dim>{known || words ? 'No trails match.' : 'NA until the resort’s report loads.'}</Txt></Card> : null}
    </Section>
  );
}

/** So that "als way" finds "Al's Way". */
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Every trail as its sign. Lit when open. */
function Board({ trails, lifts, known, now }: { trails: TrailReport[]; lifts: LiftReport[]; known: boolean; now: Date }) {
  const t = useTheme();
  const open = trails.filter(isOpen).length;
  const running = lifts.filter(l => liftState(l, now) === 'running').length;
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 20, padding: space.l, gap: space.l }}>
      <View style={{ flexDirection: 'row', gap: space.xl }}>
        <BoardNumber value={known ? String(open) : NA} label={known ? `of ${trails.length} trails open` : 'trails open'} />
        <BoardNumber value={known ? String(running) : NA} label={known ? `of ${lifts.length} lifts running now` : 'lifts running'} />
      </View>
      <View style={{ gap: space.m }} accessible accessibilityLabel={known ? `${open} of ${trails.length} trails open` : 'Trail status not available'}>
        {LEVELS.map(level => (
          <View key={level} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {trails.filter(x => x.level === level).map(x => (
              <LevelIcon key={x.name} level={level} size={14} filled={isOpen(x)} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function BoardNumber({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt size="huge" tabular>{value}</Txt>
      <Txt size="small" dim>{label}</Txt>
    </View>
  );
}

function WeatherStrip() {
  const t = useTheme();
  const time = useNow();
  const { data, loading } = useResource(weather);
  const now = data ? describe(data.summit.code, data.summit.dark) : null;
  const { date, minutes } = resortClock(time);
  const later = data?.hours.filter(h => h.time > `${date}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:59`) ?? [];
  const hours = later.slice(0, 6);
  return (
    <Section title="Weather">
      <Card pad={false}>
        <Pressable onPress={() => router.push('/weather')} accessibilityRole="button" style={({ pressed }) => ({ padding: space.l, gap: space.l, backgroundColor: pressed ? t.sunk : undefined })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            {now ? <Glyph ios={now.ios} android={now.android} size={36} color={t.ink} /> : null}
            <View style={{ flex: 1 }}>
              <Txt size="title" tabular>{data ? `${Math.round(data.summit.temp)}°` : NA} <Txt bold dim>{now?.label ?? (loading ? 'Loading…' : '')}</Txt></Txt>
              <Txt size="small" dim>{data ? `Summit, with gusts to ${Math.round(data.summit.gust)} mph. Base ${Math.round(data.base.temp)}°` : 'At the summit'}</Txt>
            </View>
            <Icon name="next" size={12} color={t.ink2} />
          </View>
          {hours.length ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {hours.map(h => {
                const d = describe(h.code, h.dark);
                return (
                  <View key={h.time} style={{ alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${hourOf(h.time)}: ${d.label}, ${Math.round(h.temp)} degrees`}>
                    <Txt size="small" dim maxFontSizeMultiplier={1.2}>{hourOf(h.time)}</Txt>
                    <Glyph ios={d.ios} android={d.android} size={20} color={t.ink} />
                    <Txt size="small" bold tabular maxFontSizeMultiplier={1.2}>{Math.round(h.temp)}°</Txt>
                  </View>
                );
              })}
            </View>
          ) : null}
        </Pressable>
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }}>
          <Row left={<Icon name="radar" color={t.accent} />} title="Radar" note="Snow and rain nearby, right now" onPress={() => router.push('/radar')} />
        </View>
      </Card>
    </Section>
  );
}

const ORDER: Record<LiftState, number> = { running: 0, later: 1, done: 2, closed: 3, na: 4 };

function LiftRow({ lift, now }: { lift: LiftReport; now: Date }) {
  const state = liftState(lift, now);
  const label = LIFTS.find(l => l.siteName === lift.name)?.name ?? lift.name;
  return <Row title={label} note={liftHours(lift)} right={<LiftPill lift={lift} state={state} />} dim={state === 'closed'} />;
}

function TrailRow({ trail }: { trail: TrailReport }) {
  const t = useTheme();
  const known = trailForSiteName(trail.name);
  const open = isOpen(trail);
  return (
    <Row
      left={<View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={trail.level} filled={open} /></View>}
      title={trail.name}
      note={trail.surface !== NA ? surfaceWords(trail.surface) : undefined}
      dim={trail.day === 'closed' && !open}
      onPress={known ? () => router.push({ pathname: '/trail/[id]', params: { id: known.id } }) : undefined}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          {trail.park ? <Icon name="park" size={14} color={t.ink2} /> : null}
          {trail.snowmaking ? <Icon name="snow" size={14} color={t.ink2} /> : null}
          {trail.night === 'open' ? <Icon name="night" size={14} color={t.dark ? t.night : t.warn} /> : null}
          <Pill text={trail.day === 'na' ? NA : open ? 'Open' : 'Closed'} tone={open ? 'open' : 'plain'} />
        </View>
      }
      label={`${trail.name}, ${LEVEL_NAME[trail.level]}, ${trail.day === 'na' ? 'status not available' : open ? 'open' : 'closed'}${trail.night === 'open' ? ', open at night' : ''}${trail.groomed ? ', groomed' : ''}${trail.park ? ', terrain park' : ''}${trail.snowmaking ? ', snowmaking' : ''}`}
    />
  );
}
