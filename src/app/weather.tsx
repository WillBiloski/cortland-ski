import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { compass, describe, type Spot } from '@/features/weather/parse';
import { weather } from '@/features/weather/store';
import { ago, hourOf } from '@/lib/format';
import { useResource } from '@/lib/resource';
import { useNow } from '@/lib/use-now';
import { Icon, Glyph } from '@/ui/icon';
import { Card, List, Notice, Page, Row, Section, Stat, Stats, Txt } from '@/ui/kit';
import { space, useTheme } from '@/ui/theme';

const NA = 'NA';

export default function Weather() {
  const t = useTheme();
  const now = useNow();
  const { data, fetchedAt, loading, error, refresh } = useResource(weather);
  return (
    <Page refreshing={loading && !!data} onRefresh={refresh}>
      {error ? <Notice text={error} action="Try again" onAction={refresh} /> : null}
      <Place title="Summit" note="2,100 ft" spot={data?.summit} />
      <Place title="Base" note="1,148 ft" spot={data?.base} />

      <List>{[
        <Row key="r" left={<Icon name="radar" color={t.accent} />} title="Radar" note="The last hour over the mountain" onPress={() => router.push('/radar')} />,
      ]}</List>

      {data ? (
        <Section title="Next 24 hours" note="At the summit">
          <Card pad={false}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: space.l, gap: space.xl }}>
              {data.hours.map(h => {
                const d = describe(h.code, h.dark);
                return (
                  <View key={h.time} style={{ alignItems: 'center', gap: space.s, minWidth: 44 }}>
                    <Txt size="small" dim>{hourOf(h.time)}</Txt>
                    <Glyph ios={d.ios} android={d.android} size={22} color={t.ink} />
                    <Txt bold tabular>{Math.round(h.temp)}°</Txt>
                    <Txt size="small" dim tabular>{h.snow > 0 ? `${h.snow.toFixed(1)}"` : `${Math.round(h.chance)}%`}</Txt>
                  </View>
                );
              })}
            </ScrollView>
          </Card>
        </Section>
      ) : null}

      {data ? (
        <Section title="This week" note="Snow at the summit">
          <List>{data.days.map((d, i) => {
            const w = describe(d.code);
            return (
              <Row
                key={d.date}
                left={<Glyph ios={w.ios} android={w.android} size={24} color={t.ink} />}
                title={i === 0 ? 'Today' : new Date(`${d.date}T12:00`).toLocaleDateString('en-US', { weekday: 'long' })}
                note={d.snow > 0 ? `${d.snow.toFixed(1)}" snow` : d.rain > 0.01 ? `${d.rain.toFixed(2)}" rain` : w.label}
                right={<Txt tabular bold>{Math.round(d.high)}°  <Txt tabular dim>{Math.round(d.low)}°</Txt></Txt>}
              />
            );
          })}</List>
          <Txt size="small" dim>Forecast from Open-Meteo, {ago(fetchedAt!, now)}.</Txt>
        </Section>
      ) : null}
    </Page>
  );
}

function Place({ title, note, spot }: { title: string; note: string; spot?: Spot }) {
  const deg = (n?: number) => (n === undefined ? NA : `${Math.round(n)}°`);
  const mph = spot ? 'mph' : undefined;
  return (
    <Section title={title} note={note}>
      <Card>
        <Stats>
          <Stat value={deg(spot?.temp)} label="Temperature" />
          <Stat value={deg(spot?.feels)} label="Feels like" />
          <Stat value={spot?.visibilityMi != null ? spot.visibilityMi.toFixed(spot.visibilityMi < 10 ? 1 : 0) : NA} unit={spot?.visibilityMi != null ? 'mi' : undefined} label="Visibility" />
          <Stat value={spot ? String(Math.round(spot.wind)) : NA} unit={mph} label={spot ? `Wind, ${compass(spot.windDir)}` : 'Wind'} />
          <Stat value={spot ? String(Math.round(spot.gust)) : NA} unit={mph} label="Gusts" />
          <Stat value={spot ? `${Math.round(spot.humidity)}%` : NA} label="Humidity" />
        </Stats>
      </Card>
    </Section>
  );
}
