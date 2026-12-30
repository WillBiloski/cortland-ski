import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useReducedMotion } from 'react-native-reanimated';
import { picture, preferBackup, SCALE, type Radar as RadarData, type Range, type Strength } from '@/features/radar/frames';
import { radar } from '@/features/radar/store';
import { weather } from '@/features/weather/store';
import { ago, timeOfDay } from '@/lib/format';
import { useResource } from '@/lib/resource';
import { useNow } from '@/lib/use-now';
import { Icon } from '@/ui/icon';
import { Card, Notice, Page, Txt } from '@/ui/kit';
import { RadarMap } from '@/ui/radar-map';
import { Segments } from '@/ui/segments';
import { space, useTheme } from '@/ui/theme';

const RANGES = [{ key: 'near', label: 'Nearby' }, { key: 'region', label: 'Region' }, { key: 'wide', label: 'Northeast' }] as const;
const FRAME_MS = 350;
const HOLD_LAST = 4; // stay on the newest picture this many steps before looping
const CREDIT = { NOAA: 'NOAA', NEXRAD: 'NEXRAD, Iowa State Mesonet' };

export default function Radar() {
  const t = useTheme();
  const now = useNow();
  const still = useReducedMotion();
  const { data, loading, error, refresh } = useResource(radar);
  const { data: air } = useResource(weather);
  const [range, setRange] = useState<Range>('region');
  const [playing, setPlaying] = useState(!still);
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  /** What happened to each picture, by address. */
  const [got, setGot] = useState<Record<string, 'here' | 'failed'>>({});

  const all = (data?.times ?? []).map(time => ({ time, url: picture(data!.source, time, range) }));
  const ready = all.filter(f => got[f.url] === 'here');
  const failed = all.length > 0 && all.every(f => got[f.url] === 'failed');
  const newest = ready[ready.length - 1];
  const shown = playing ? ready[Math.min(tick % (ready.length + HOLD_LAST), ready.length - 1)] : ready.find(f => f.time === picked) ?? newest;

  useEffect(() => {
    if (!playing || ready.length < 2) return;
    const timer = setInterval(() => setTick(n => n + 1), FRAME_MS);
    return () => clearInterval(timer);
  }, [playing, ready.length]);

  // NOAA listed its pictures but wouldn't send any, so go to the backup.
  const stuck = failed && data?.source === 'NOAA';
  useEffect(() => {
    if (!stuck) return;
    preferBackup();
    void radar.refresh(true);
  }, [stuck]);

  const again = () => { setGot({}); void refresh(); };
  return (
    <Page>
      <View style={{ gap: space.xs }}>
        <Txt size="title">{headline(data, air?.summit.temp, loading)}</Txt>
        <Txt dim>{!shown ? 'Getting the last hour of pictures.' : data?.source === 'NEXRAD' ? 'From the backup radar. Scattered specks are hills or birds, not snow.' : 'Color on the map is snow or rain falling.'}</Txt>
      </View>
      {error && !data ? <Notice text={error} action="Try again" onAction={again} /> : null}
      {failed && !stuck ? <Notice text="The radar pictures didn’t arrive." action="Try again" onAction={again} /> : null}

      <Segments options={RANGES} value={range} onChange={setRange} />

      <View style={{ gap: space.m }}>
        <RadarMap range={range}>
          {/* Every picture stays put and only its opacity changes, so playing doesn't flicker. */}
          {all.map(({ time, url }) => (
            <Image
              key={url}
              source={url}
              cachePolicy="memory-disk"
              contentFit="fill"
              onLoad={() => setGot(g => ({ ...g, [url]: 'here' }))}
              onError={() => setGot(g => ({ ...g, [url]: 'failed' }))}
              style={{ position: 'absolute', width: '100%', height: '100%', opacity: time === shown?.time ? 0.85 : 0 }}
              accessible={time === shown?.time}
              accessibilityLabel={`Radar at ${timeOfDay(time)}`}
            />
          ))}
        </RadarMap>
        {!shown && !failed && !error ? (
          <View style={{ position: 'absolute', top: space.l, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: '#0F1A26CC', borderRadius: 20, paddingHorizontal: space.l, paddingVertical: space.s }}>
            <ActivityIndicator color="#FFFFFF" /><Txt size="small" bold color="#FFFFFF">Loading radar</Txt>
          </View>
        ) : null}

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <Pressable
              onPress={() => { setPicked(shown?.time ?? null); setTick(0); setPlaying(p => !p); }}
              disabled={ready.length < 2}
              accessibilityRole="button"
              accessibilityLabel={playing ? 'Pause' : 'Play the last hour'}
              style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: t.accent, opacity: ready.length < 2 ? 0.45 : pressed ? 0.8 : 1, alignItems: 'center', justifyContent: 'center' })}
            >
              <Icon name={playing ? 'pause' : 'play'} color={t.onAccent} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Txt bold tabular>{shown ? timeOfDay(shown.time) : 'NA'}</Txt>
              <Txt size="small" dim>{shown ? ago(shown.time, now) : ' '}</Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 3, height: 44, alignItems: 'center' }}>
            {all.map(f => {
              const on = f.time === shown?.time;
              return (
                <Pressable
                  key={f.time}
                  disabled={got[f.url] !== 'here'}
                  onPress={() => { setPlaying(false); setPicked(f.time); }}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${timeOfDay(f.time)}`}
                  style={{ flex: 1, height: 44, justifyContent: 'center' }}
                >
                  <View style={{ height: on ? 16 : 6, borderRadius: 3, backgroundColor: on ? t.accent : got[f.url] === 'here' ? t.ink2 : t.line }} />
                </Pressable>
              );
            })}
          </View>
          <View style={{ gap: space.xs }}>
            <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' }}>
              {SCALE.map(c => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt size="small" dim>Light</Txt>
              <Txt size="small" dim>{data ? CREDIT[data.source] : ''}</Txt>
              <Txt size="small" dim>Heavy</Txt>
            </View>
          </View>
        </Card>
      </View>
    </Page>
  );
}

/** Answers the question before the map does. */
function headline(data: RadarData | null, summit: number | undefined, loading: boolean): string {
  if (!data) return loading ? 'Checking the radar…' : 'Radar: NA';
  if (data.here === null) return 'The last hour around Greek Peak';
  if (data.here === 'none') return 'Nothing falling at Greek Peak';
  const kind = summit === undefined || (summit > 33 && summit < 38) ? 'snow or rain' : summit <= 33 ? 'snow' : 'rain';
  const words: Record<Exclude<Strength, 'none'>, string> = { 'very light': 'Very light', light: 'Light', steady: 'Steady', heavy: 'Heavy' };
  return `${words[data.here]} ${kind} at Greek Peak`;
}
