import { useEffect, useRef, useState, type ReactNode } from 'react';
import Storage from 'expo-sqlite/kv-store';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import MapView, { Marker, type LatLng } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { liftState } from '@/features/conditions/parse';
import { useConditions } from '@/features/conditions/store';
import type { Conditions } from '@/features/conditions/types';
import { getLift, getTrail, LEVEL_NAME, PLACES } from '@/features/mountain';
import { BADGED_LIFTS, featuresNear, type Feature } from '@/features/mountain/pick';
import { metresBetween } from '@/features/mountain/geo';
import { facingUphill, fitUphill } from '@/features/mountain/uphill';
import { ALERTS_READY } from '@/features/alerts/store';
import { useAccount } from '@/features/social/account';
import { useFriendsLive, type LiveFriend } from '@/features/social/live';
import { feet, miles, plural } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { useOffline } from '@/lib/use-offline';
import { Avatar } from '@/ui/avatar';
import { Icon, type IconName } from '@/ui/icon';
import { Button, Card, Choices, IconButton, LevelIcon, Pill, Txt } from '@/ui/kit';
import { LiftPill, liftHours } from '@/ui/lift-pill';
import { whereabouts } from '@/ui/live-friend';
import { EVERYTHING, MountainMap } from '@/ui/mountain-map';
import { Segments } from '@/ui/segments';
import { saveTrailMap, TrailMapPicture } from '@/ui/trail-map';
import { WatchButton } from '@/ui/watch-button';
import { space } from '@/ui/theme';
import type { ZoomImageRef } from '@/ui/zoom-image';

/** How close a tap has to be, in points on the screen: about half a fingertip. */
const REACH = 22;
const BADGE_REACH = 16;
/** Metres to a point on the screen when zoomed in on someone. */
const CLOSE = 1.6;

/** After this long, a friend's position is more of a clue than an answer. */
const OLD = 10 * 60_000;

/** Behind the map while it loads, and the pins for buildings. */
const NAVY = '#1B2A3B';

const VIEWS = [{ key: 'live', label: 'Live map' }, { key: 'resort', label: 'Trail map' }] as const;
type Shown = (typeof VIEWS)[number]['key'];
const VIEW_KEY = 'map.view';
const savedView = (): Shown => { try { return Storage.getItemSync(VIEW_KEY) === 'resort' ? 'resort' : 'live'; } catch { return 'live'; } };

const keyOf = (f: Feature) => `${f.kind}:${f.id}`;
const nameOf = (f: Feature, friends: readonly LiveFriend[]) =>
  (f.kind === 'friend' ? friends.find(x => x.id === f.id)?.name : f.kind === 'trail' ? getTrail(f.id)?.name : f.kind === 'lift' ? getLift(f.id)?.name : undefined) ?? f.id;

export default function TrailMap() {
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const { report, data } = useConditions();
  /** Everything under the last tap, and which one is showing. */
  const [found, setFound] = useState<Feature[]>([]);
  const [selected, setSelected] = useState<Feature | null>(null);
  /** Metres to a point on the screen, for telling how close a tap was. */
  const scale = useRef(7);
  const size = useRef({ width: 400, height: 800 });
  const [allowed, setAllowed] = useState(false);
  /** Apple's credit has to stay in sight above the card. Starts as its usual height, so the map opens in the right place. */
  const [cardHeight, setCardHeight] = useState(84);
  const focused = useIsFocused();
  const now = useNow();
  const friends = useFriendsLive(useAccount().status === 'ready' && focused);

  // Satellite pictures or the drawn map. Goes by the connection until the button is used.
  const offline = useOffline();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const drawn = chosen ?? offline;

  // The live map, or the resort's own picture. Remembered for next time.
  const [view, setView] = useState(savedView);
  const live = view === 'live';
  const picture = useRef<ZoomImageRef>(null);
  const show = (next: Shown) => { setView(next); Storage.setItem(VIEW_KEY, next).catch(() => {}); };
  const mapUrl = report.trailMapUrl;
  useEffect(() => { if (data) saveTrailMap(mapUrl); }, [data, mapUrl]);

  // Opened from the Friends tab to find someone.
  const { friend, asked } = useLocalSearchParams<{ friend?: string; asked?: string }>();
  const [sought, setSought] = useState<{ asked?: string; lat: number; lon: number } | null>(null);
  const target = friend && asked !== sought?.asked ? friends.find(f => f.id === friend) : undefined;
  if (target) {
    setSought({ asked, lat: target.lat, lon: target.lon });
    setFound([]);
    setSelected({ kind: 'friend', id: target.id });
    setView('live');
  }
  useEffect(() => {
    if (sought) map.current?.animateCamera(facingUphill([sought.lat, sought.lon], CLOSE, size.current.height), { duration: 500 });
  }, [sought]);

  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then(p => setAllowed(p.granted));
  }, []);

  async function locate() {
    const p = await Location.requestForegroundPermissionsAsync();
    setAllowed(p.granted);
    if (!p.granted) {
      Alert.alert('Location is off', 'Turn on location for Cortland Ski in Settings to see yourself on the map.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const here = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    if (!here) return Alert.alert('Can’t find you yet', 'Your phone doesn’t have a GPS fix. Try again outside.');
    const { latitude, longitude } = here.coords;
    map.current?.animateCamera(facingUphill([latitude, longitude], CLOSE, size.current.height), { duration: 500 });
  }

  /** Across the middle of the screen, so it's right however the map is turned. */
  async function measure() {
    const { width, height } = size.current;
    const [a, b] = await Promise.all([0, width].map(x => map.current!.coordinateForPoint({ x, y: height / 2 })));
    scale.current = metresBetween([a!.latitude, a!.longitude], [b!.latitude, b!.longitude]) / width;
  }

  // Lines aren't tappable themselves: iOS reports a tapped line and then the map
  // under it, and every tap has to be told apart from its close neighbours anyway.
  function tap(e: { nativeEvent: { coordinate: LatLng } }) {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    const people = friends.map(f => ({ feature: { kind: 'friend', id: f.id } as const, at: [f.lat, f.lon] as const }));
    const near = featuresNear([latitude, longitude], REACH * scale.current, BADGE_REACH * scale.current, people).slice(0, 5);
    setFound(near);
    setSelected(near[0] ?? null);
  }

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} onLayout={e => { size.current = e.nativeEvent.layout; }}>
      {focused ? <StatusBar style={drawn || !live ? 'dark' : 'light'} /> : null}
      <MountainMap
        ref={map}
        showsUserLocation={allowed}
        faded={id => trailState(report, id) === 'closed'}
        selected={selected}
        drawn={drawn}
        mapPadding={{ top: 0, left: 0, right: 0, bottom: cardHeight + space.m }}
        onRegionChangeComplete={() => void measure()}
        onPress={tap}
      >
        {BADGED_LIFTS.map(l => (
          <Marker key={l.id} coordinate={{ latitude: l.line[0]![0], longitude: l.line[0]![1] }} onPress={tap} accessibilityLabel={l.name} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <Badge name="lift" color="#FF3B4E" />
          </Marker>
        ))}
        {PLACES.map(p => (
          <Marker key={p.name} coordinate={{ latitude: p.at[0], longitude: p.at[1] }} onPress={tap} accessibilityLabel={p.name} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <Badge name={p.kind as IconName} color={NAVY} />
          </Marker>
        ))}
        {friends.map(f => (
          // A marker is a picture taken once, so a new one is needed when it changes.
          <Marker key={`${f.id}-${now - f.at > OLD}`} coordinate={{ latitude: f.lat, longitude: f.lon }} onPress={tap} accessibilityLabel={`${f.name}, ${whereabouts(f, now)}`} anchor={{ x: 0.5, y: 0.5 }} zIndex={10} tracksViewChanges={false}>
            <Person friend={f} old={now - f.at > OLD} />
          </Marker>
        ))}
      </MountainMap>

      {/* On top of the live map rather than in place of it, so going back is instant. */}
      {live ? null : (
        <View style={StyleSheet.absoluteFill}>
          <TrailMapPicture ref={picture} pads={{ top: insets.top + 60, bottom: insets.bottom + 90 }} />
        </View>
      )}

      <View style={{ position: 'absolute', top: insets.top + space.s, left: space.l, right: space.l + 44 + space.s }}>
        <Segments options={VIEWS} value={view} onChange={show} />
      </View>
      <View style={{ position: 'absolute', top: insets.top + space.s, right: space.l, gap: space.s }}>
        <IconButton solid name="fit" label={live ? 'Show the whole mountain' : 'Back to the starting view'} onPress={() => (live ? map.current?.animateCamera(fitUphill(EVERYTHING, size.current, 0.05), { duration: 500 }) : picture.current?.reset())} />
        {live ? (
          <>
            <IconButton solid name="locate" label="Find me" onPress={locate} />
            <IconButton solid name="layers" label={drawn ? 'Use satellite pictures' : 'Use the drawn map, which works offline'} onPress={() => setChosen(!drawn)} />
            <IconButton solid name="radar" label="Radar" onPress={() => router.push('/radar')} />
          </>
        ) : null}
      </View>

      <View onLayout={e => { const { height } = e.nativeEvent.layout; if (height) setCardHeight(height); }} style={{ position: 'absolute', left: space.l, right: space.l, bottom: insets.bottom + space.m, gap: space.s }}>
        {!live ? null : selected ? (
          <Card>
            <Details feature={selected} friends={friends} />
            {found.length > 1 ? (
              <Choices
                onCard
                options={found.map(f => ({ key: keyOf(f), label: nameOf(f, friends) }))}
                value={keyOf(selected)}
                onChange={key => setSelected(found.find(f => keyOf(f) === key) ?? null)}
              />
            ) : null}
          </Card>
        ) : (
          <Card style={{ paddingVertical: space.m, gap: 2 }}>
            <Txt bold>{friends.length ? `${plural(friends.length, 'friend')} on the mountain` : 'Tap a trail or lift to see its name'}</Txt>
            <Pressable onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')} accessibilityRole="link" hitSlop={10}>
              <Txt size="small" dim>{data ? 'Closed trails are faded.' : 'Open and closed: NA.'} Lines © OpenStreetMap contributors</Txt>
            </Pressable>
          </Card>
        )}
      </View>
    </View>
  );
}

/** Open if any of the resort's rows for this trail is open, day or night. */
function trailState(report: Conditions, id: string): 'open' | 'closed' | 'na' {
  const rows = report.trails.filter(r => getTrail(id)?.siteNames.includes(r.name));
  if (!rows.length || rows.every(r => r.day === 'na')) return 'na';
  return rows.some(r => r.day === 'open' || r.night === 'open') ? 'open' : 'closed';
}

/** What was tapped: its name first, then what there is to know about it. */
function Details({ feature, friends }: { feature: Feature; friends: readonly LiveFriend[] }) {
  const { report } = useConditions();
  const now = useNow();
  if (feature.kind === 'friend') {
    const f = friends.find(x => x.id === feature.id);
    if (!f) return <Txt dim>They’ve stopped sharing where they are.</Txt>;
    return <Heading icon={<Person friend={f} old={now - f.at > OLD} />} name={f.name} note={whereabouts(f, now)} />;
  }
  if (feature.kind === 'trail') {
    const trail = getTrail(feature.id);
    if (!trail) return null;
    const state = trailState(report, trail.id);
    return (
      <>
        <Heading
          icon={<LevelIcon level={trail.level} size={20} />}
          name={trail.name}
          note={`${LEVEL_NAME[trail.level]}, ${miles(trail.lengthM)} mi, ${feet(trail.dropM)} ft drop`}
          pill={<Pill text={state === 'na' ? 'NA' : state === 'open' ? 'Open' : 'Closed'} tone={state === 'open' ? 'open' : 'plain'} />}
        />
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <View style={{ flex: 1 }}>
            <Button kind="quiet" text="Trail details" onPress={() => router.push({ pathname: '/trail/[id]', params: { id: trail.id } })} />
          </View>
          {state === 'closed' && ALERTS_READY ? <View style={{ flex: 1 }}><WatchButton short kind="trails" id={trail.id} /></View> : null}
        </View>
      </>
    );
  }
  if (feature.kind === 'lift') {
    const lift = getLift(feature.id);
    if (!lift) return null;
    const today = report.lifts.find(l => l.name === lift.siteName);
    const hours = today && liftHours(today);
    const state = today ? liftState(today, new Date(now)) : 'na';
    return (
      <>
        <Heading
          icon={<Badge name="lift" color="#FF3B4E" />}
          name={lift.name}
          note={`Lift, ${miles(lift.lengthM)} mi, ${feet(lift.riseM)} ft up${hours ? `. ${hours}` : ''}`}
          pill={today ? <LiftPill lift={today} state={state} /> : <Pill text="NA" />}
        />
        {state === 'closed' ? <WatchButton kind="lifts" id={lift.id} /> : null}
      </>
    );
  }
  const place = PLACES.find(p => p.name === feature.id);
  return place ? <Heading icon={<Badge name={place.kind as IconName} color="#1B2A3B" />} name={place.name} /> : null;
}

function Heading({ icon, name, note, pill }: { icon: ReactNode; name: string; note?: string; pill?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      {icon}
      <View style={{ flex: 1 }}>
        <Txt size="title">{name}</Txt>
        {note ? <Txt size="small" dim>{note}</Txt> : null}
      </View>
      {pill}
    </View>
  );
}

/** A friend on the map, gray when it's been a while. */
function Person({ friend, old }: { friend: LiveFriend; old: boolean }) {
  return (
    <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <Avatar name={friend.name} id={friend.id} size={29} faded={old} />
    </View>
  );
}

function Badge({ name, color }: { name: IconName; color: string }) {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: color, borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={13} color="#FFFFFF" />
    </View>
  );
}
