import { useState, type ReactNode } from 'react';
import { Linking, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useConditions } from '@/features/conditions/store';
import { call, useContact } from '@/features/resort/contact';
import type { parseHours, parseSkiRide, parseTickets, Lesson, Rental, SeasonPass } from '@/features/resort/parse';
import { resort } from '@/features/resort/store';
import { ago } from '@/lib/format';
import { useResource, type ResourceState } from '@/lib/resource';
import { useNow } from '@/lib/use-now';
import { Icon } from '@/ui/icon';
import { Card, Choices, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const VIEWS = [
  { key: 'tickets', label: 'Tickets' },
  { key: 'specials', label: 'Specials' },
  { key: 'gear', label: 'Rentals and lessons' },
  { key: 'hours', label: 'Hours' },
  { key: 'contact', label: 'Contact' },
] as const;
type Tab = (typeof VIEWS)[number]['key'];

const web = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

export default function Resort() {
  const now = useNow();
  const { view: first } = useLocalSearchParams<{ view?: Tab }>();
  const [view, setView] = useState<Tab>(first ?? 'tickets');
  const pages = {
    skiRide: useResource(resort.skiRide),
    tickets: useResource(resort.tickets),
    pass: useResource(resort.pass),
    rentals: useResource(resort.rentals),
    lessons: useResource(resort.lessons),
    hours: useResource(resort.hours),
  };
  const all = Object.values(pages);
  const oldest = Math.min(...all.map(p => p.fetchedAt ?? Infinity));
  return (
    <Page refreshing={all.some(p => p.loading && p.data)} onRefresh={() => all.forEach(p => void p.refresh())}>
      <Txt size="small" dim>
        {Number.isFinite(oldest) ? `Read from greekpeak.net ${ago(oldest, now)}.` : 'Reading greekpeak.net…'}
      </Txt>
      <Choices options={VIEWS} value={view} onChange={setView} />
      {view === 'tickets' ? <Tickets tickets={pages.tickets} pass={pages.pass} /> : null}
      {view === 'specials' ? <Specials page={pages.skiRide} /> : null}
      {view === 'gear' ? <Gear rentals={pages.rentals} lessons={pages.lessons} /> : null}
      {view === 'hours' ? <Hours page={pages.hours} /> : null}
      {view === 'contact' ? <Contact /> : null}
      <Txt size="small" dim>Prices and hours come from the resort’s website and can change. This app isn’t made by Greek Peak.</Txt>
    </Page>
  );
}

type Loaded<T> = ResourceState<T> & { refresh: () => Promise<void> };

/** Shows a scraped page, or NA with a way to try again. */
function From<T>({ page, children }: { page: Loaded<T>; children: (data: T) => ReactNode }) {
  if (page.data) return <>{children(page.data)}</>;
  if (page.error) return <Notice text={`NA. ${page.error}.`} action="Try again" onAction={page.refresh} />;
  return <Card><Txt dim>{page.loading ? 'Loading…' : 'NA'}</Txt></Card>;
}

function Price({ value }: { value: string }) {
  return <Txt size="title" tabular>{value}</Txt>;
}

function Tickets({ tickets, pass }: { tickets: Loaded<ReturnType<typeof parseTickets>>; pass: Loaded<SeasonPass> }) {
  return (
    <>
      <Section title="Lift tickets">
        <From page={tickets}>{d => (
          <List>{d.tickets.map(k => (
            <Row
              key={k.title}
              title={k.title}
              note={[k.tag, k.extra, k.about].filter(Boolean).join('. ').replace(/\.\./g, '.')}
              right={<Price value={k.price} />}
              onPress={k.url ? () => web(k.url!) : undefined}
            />
          ))}</List>
        )}</From>
      </Section>
      {tickets.data?.holidays.length ? (
        <Section title="Holiday dates" note="Holiday prices apply">
          <List>{tickets.data.holidays.map(h => <Row key={h.name} title={h.name} right={<Txt size="small" dim>{h.dates}</Txt>} />)}</List>
        </Section>
      ) : null}
      <Section title="Season pass">
        <From page={pass}>{d => (
          <>
            <List>{[<Row key="p" title={d.title} note={d.about} right={<Price value={d.price} />} onPress={d.url ? () => web(d.url!) : undefined} />]}</List>
            {d.perks.length ? <List>{d.perks.map(p => <Row key={p.title} title={p.title} note={p.value} />)}</List> : null}
          </>
        )}</From>
      </Section>
    </>
  );
}

function Specials({ page }: { page: Loaded<ReturnType<typeof parseSkiRide>> }) {
  return (
    <From page={page}>{d => (
      <>
        {d.specials.length ? (
          <Section title="Weekly specials" note={d.season}>
            <List>{d.specials.map(s => (
              <Row
                key={s.day + s.title}
                title={s.title}
                note={[s.day, s.kind, ...s.notes].filter(Boolean).join('\n')}
                right={s.price ? <Price value={s.price} /> : undefined}
              />
            ))}</List>
          </Section>
        ) : null}
        {d.programs.length ? (
          <Section title="Weekly programs">
            <List>{d.programs.map(p => <Row key={p.title} title={p.title} note={[p.time, p.who, p.about].filter(Boolean).join('\n')} />)}</List>
          </Section>
        ) : null}
      </>
    )}</From>
  );
}

function Gear({ rentals, lessons }: { rentals: Loaded<Rental[]>; lessons: Loaded<Lesson[]> }) {
  return (
    <>
      <Section title="Rentals">
        <From page={rentals}>{d => <List>{d.map(r => <Row key={r.item} title={r.item} right={<Price value={r.price} />} />)}</List>}</From>
      </Section>
      <Section title="Lessons">
        <From page={lessons}>{d => (
          <List>{d.map(l => (
            <Row key={l.title} title={l.title} note={[l.tag, l.about, l.examples].filter(Boolean).join('\n')} onPress={l.url ? () => web(l.url!) : undefined} />
          ))}</List>
        )}</From>
      </Section>
    </>
  );
}

function Hours({ page }: { page: Loaded<ReturnType<typeof parseHours>> }) {
  return (
    <From page={page}>{d => (
      <>
        {d.through ? <Txt size="small" dim>{d.through}{d.updated ? `. Updated ${d.updated}` : ''}</Txt> : null}
        {d.groups.map(g => (
          <Section key={g.group} title={g.group}>
            <List>{g.rows.map(r => <Row key={r.place} title={r.place} note={r.hours.join('\n')} />)}</List>
          </Section>
        ))}
      </>
    )}</From>
  );
}

function Contact() {
  const t = useTheme();
  const { info, patrol, address } = useContact();
  const { report } = useConditions();
  const place = encodeURIComponent(address);
  const icon = (name: 'phone' | 'pin' | 'web' | 'map') => <Icon name={name} color={t.accent} />;
  return (
    <Section title="Contact">
      <List>{[
        <Row key="patrol" left={icon('phone')} title="Ski patrol emergency" note={patrol} onPress={() => call(patrol)} />,
        <Row key="info" left={icon('phone')} title="General information" note={info} onPress={() => call(info)} />,
        <Row key="map" left={icon('pin')} title="Directions" note={address} onPress={() => Linking.openURL(Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${place}` : `https://www.google.com/maps/dir/?api=1&destination=${place}`)} />,
        <Row key="web" left={icon('web')} title="greekpeak.net" onPress={() => web('https://www.greekpeak.net/')} />,
        ...(report.trailMapUrl ? [<Row key="tm" left={icon('map')} title="Official trail map" onPress={() => web(report.trailMapUrl!)} />] : []),
      ]}</List>
    </Section>
  );
}
