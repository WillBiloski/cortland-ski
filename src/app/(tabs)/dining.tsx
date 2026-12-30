import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { dayName, openWords } from '@/features/dining/hours';
import { useDining, type OpenVenue } from '@/features/dining/hooks';
import { useNow } from '@/lib/use-now';
import { Fold } from '@/ui/fold';
import { Icon } from '@/ui/icon';
import { Board, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { SettingsButton } from '@/ui/settings-button';
import { space, useTheme } from '@/ui/theme';
import { OpenPill, VenueIcon } from '@/ui/venue';

export default function Dining() {
  const t = useTheme();
  const now = useNow();
  const { venues, today, updated, loading, known, error, refresh } = useDining();
  const [showSeason, setShowSeason] = useState(false);
  const running = venues.filter(v => v.state.kind !== 'season');
  const open = running.filter(v => v.state.kind === 'open');
  const later = running.filter(v => v.state.kind === 'later');
  const rest = running.filter(v => v.state.kind === 'closed' || v.state.kind === 'na');
  const gone = venues.filter(v => v.state.kind === 'season');
  const day = dayName(today);
  const specials = running.flatMap(v => v.specials.filter(s => s.day === day).map(s => ({ key: v.id, what: s.what, name: v.name })));

  const row = (v: OpenVenue) => (
    <Row
      key={v.id}
      left={<VenueIcon name={v.name} open={v.state.kind === 'open'} />}
      title={v.name}
      note={[openWords(v.state), v.where].filter(Boolean).join('\n')}
      right={<OpenPill state={v.state} now={now} />}
      onPress={() => router.push({ pathname: '/dining/[id]', params: { id: v.id } })}
    />
  );

  return (
    <Page title="Dining" refreshing={loading && known} onRefresh={refresh} aside={<SettingsButton />}>
      {error ? <Notice text={`${error}. ${known ? 'Showing the last hours.' : ''}`} action="Try again" onAction={refresh} /> : null}

      <Board>
        <View>
          <Txt size="huge" tabular>{known ? open.length : 'NA'}</Txt>
          <Txt size="small" dim>{known ? `of ${running.length} places to eat open now` : loading ? 'Reading greekpeak.net…' : 'places to eat open now'}</Txt>
        </View>
        {specials.length ? (
          <View style={{ gap: space.s }}>
            <Txt size="small" dim>{day} specials</Txt>
            {specials.map(s => (
              <View key={s.key} style={{ flexDirection: 'row', gap: space.s, alignItems: 'center' }}>
                <Icon name="star" size={13} color={t.dark ? t.night : t.warn} />
                <Txt bold style={{ flex: 1 }}>{s.what} <Txt dim>at {s.name}</Txt></Txt>
              </View>
            ))}
          </View>
        ) : null}
      </Board>

      {open.length ? <Section title="Open now"><List>{open.map(row)}</List></Section> : null}
      {later.length ? <Section title="Opening later today"><List>{later.map(row)}</List></Section> : null}
      {rest.length ? <Section title="Closed now"><List>{rest.map(row)}</List></Section> : null}
      {gone.length ? (
        <Fold title="Closed for the season" note={`${gone.length} places`} open={showSeason} onToggle={() => setShowSeason(x => !x)}>
          {gone.map(row)}
        </Fold>
      ) : null}

      {known ? <Txt size="small" dim>Hours from greekpeak.net{updated ? `, updated ${updated}` : ''}. They can change without notice. The resort doesn’t take cash.</Txt> : null}
    </Page>
  );
}
