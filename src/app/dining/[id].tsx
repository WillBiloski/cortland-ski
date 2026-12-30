import { View } from 'react-native';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { clockTime, dayName, openWords } from '@/features/dining/hours';
import { useDining } from '@/features/dining/hooks';
import { call, useContact } from '@/features/resort/contact';
import { useNow } from '@/lib/use-now';
import { Icon } from '@/ui/icon';
import { Button, Card, List, Page, Row, Section, Txt } from '@/ui/kit';
import { space, useTheme } from '@/ui/theme';
import { OpenPill } from '@/ui/venue';

const web = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

export default function VenuePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const now = useNow();
  const { venues, today, loading } = useDining();
  const { info } = useContact();
  const v = venues.find(x => x.id === id);
  if (!v) return <Page><Card><Txt dim>{loading ? 'Loading…' : 'This place isn’t on the resort’s list any more.'}</Txt></Card></Page>;
  const day = dayName(today);
  return (
    <Page>
      <Stack.Screen options={{ title: v.name }} />
      {v.photo ? (
        <Image source={v.photo} cachePolicy="disk" contentFit="cover" transition={200} accessibilityLabel={`Food at ${v.name}`} style={{ aspectRatio: 1.9, borderRadius: 20, backgroundColor: t.sunk }} />
      ) : null}

      <View style={{ gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Txt size="title" style={{ flex: 1 }}>{openWords(v.state)}</Txt>
          <OpenPill state={v.state} now={now} />
        </View>
        {v.where ? <Txt bold>{v.where}</Txt> : null}
        {v.about ? <Txt dim>{v.about}</Txt> : null}
      </View>

      {v.actions.length && v.state.kind !== 'season' ? (
        <View style={{ gap: space.s }}>
          {v.actions.map((a, i) => <Button key={a.url} kind={i ? 'quiet' : 'main'} text={a.text} onPress={() => web(a.url)} />)}
        </View>
      ) : null}

      {v.menus.length ? (
        <Section title="Menus">
          <List>{v.menus.map(m => <Row key={m.url} left={<Icon name="menu" color={t.accent} />} title={m.text} onPress={() => web(m.url)} />)}</List>
        </Section>
      ) : null}

      {v.specials.length ? (
        <Section title="Weekly specials" note="Holidays may be left out">
          <List>{v.specials.map(s => (
            <Row key={s.day} title={s.what} note={s.day === day ? 'Today' : s.day} right={s.day === day ? <Icon name="star" size={15} color={t.dark ? t.night : t.warn} /> : undefined} />
          ))}</List>
        </Section>
      ) : null}

      {v.week.length && v.state.kind !== 'season' ? (
        <Section title="Hours">
          <Card style={{ gap: space.s }}>
            {v.week.map(({ date, spans }) => {
              const on = date === today;
              return (
                <View key={date} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.m }}>
                  <Txt bold={on} dim={!on}>{on ? 'Today' : dayName(date)}</Txt>
                  <Txt bold={on} dim={!on} tabular style={{ textAlign: 'right', flexShrink: 1 }}>
                    {!spans ? 'NA' : !spans.length ? 'Closed' : spans.map(s => `${clockTime(s.open)} to ${clockTime(s.close)}`).join(', ')}
                  </Txt>
                </View>
              );
            })}
          </Card>
        </Section>
      ) : null}

      <List>{[
        <Row key="call" left={<Icon name="phone" color={t.accent} />} title="Call to check" note={info} onPress={() => call(info)} />,
      ]}</List>
    </Page>
  );
}
