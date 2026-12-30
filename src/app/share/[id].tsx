import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, Image, PixelRatio, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { getTrail, LEVELS, LIFTS, TRAILS } from '@/features/mountain';
import { onTerrain, TERRAIN, TERRAIN_SIZE } from '@/features/mountain/terrain';
import { readFixes } from '@/features/tracking/db';
import { useSessions } from '@/features/tracking/hooks';
import type { Fix, Session } from '@/features/tracking/types';
import { feet, miles, mph, whole } from '@/lib/format';
import { Button, Card, LevelIcon, Page, Txt } from '@/ui/kit';
import { levelColor, space } from '@/ui/theme';

/** 2026-12-28, in the phone's own time zone. */
const isoDay = (t: number) => new Date(t).toLocaleDateString('en-CA');

/** Drawn at this size and saved three times larger: 1080 by 1350, the shape Instagram shows in full. */
const W = 360;
const H = 450;
const MAP_H = 262;
const NAVY = '#1B2A3B';
const PALE = '#B4C2D0';

export default function SharePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useSessions().find(s => s.id === id);
  const { width } = useWindowDimensions();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const fixes = useMemo(() => readFixes(id), [id]);
  if (!saved) return <Page><Card><Txt dim>This day isn’t on this phone any more.</Txt></Card></Page>;
  const scale = Math.min(1.25, (width - space.l * 2) / W);

  const { start } = saved.session;
  async function share() {
    setBusy(true);
    try {
      const px = PixelRatio.get();
      const file = await captureRef(card, { format: 'png', result: 'tmpfile', fileName: `Greek Peak ${isoDay(start)}`, width: 1080 / px, height: 1350 / px });
      await Sharing.shareAsync(file, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your ski day' });
    } catch {
      Alert.alert('Couldn’t make the picture', 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <View style={{ width: W * scale, height: H * scale, alignSelf: 'center', borderRadius: 16, overflow: 'hidden' }}>
        <View style={{ width: W, height: H, transform: [{ scale }], transformOrigin: 'top left' }}>
          <View ref={card} collapsable={false} style={{ width: W, height: H, backgroundColor: NAVY }}>
            <DayCard s={saved.session} fixes={fixes} />
          </View>
        </View>
      </View>
      <Button text="Share" icon="share" onPress={share} busy={busy} />
    </Page>
  );
}

function DayCard({ s, fixes }: { s: Session; fixes: Fix[] }) {
  const names = s.collected.map(id => getTrail(id)!).filter(Boolean)
    .sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level));
  const shown = names.slice(0, 6);
  return (
    <>
      <DayMap s={s} fixes={fixes} />
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Word size={22} bold>Greek Peak</Word>
          <Word size={13} color={PALE}>{new Date(s.start).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</Word>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Figure value={whole(s.runs.length)} label={s.runs.length === 1 ? 'run' : 'runs'} />
          <Figure value={feet(s.dropM)} label="vertical ft" />
          <Figure value={mph(s.topMps)} label="top mph" />
          <Figure value={miles(s.distM)} label="miles" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 3, maxHeight: 38, overflow: 'hidden' }}>
          {shown.map(x => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <LevelIcon level={x.level} size={10} onDark />
              <Word size={12}>{x.name}</Word>
            </View>
          ))}
          {names.length > shown.length ? <Word size={12} color={PALE}>and {names.length - shown.length} more</Word> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Word size={9} color={PALE}>Cortland Ski</Word>
          <Word size={9} color={PALE}>Map data © OpenStreetMap contributors</Word>
        </View>
      </View>
    </>
  );
}

/** The same size whatever the phone's text setting is, because the picture is. */
const Word = ({ size, bold, color = '#FFFFFF', children }: { size: number; bold?: boolean; color?: string; children: React.ReactNode }) => (
  <Txt allowFontScaling={false} color={color} style={{ fontSize: size, lineHeight: size * 1.25, fontWeight: bold ? '700' : '500', letterSpacing: 0 }}>{children}</Txt>
);

const Figure = ({ value, label }: { value: string; label: string }) => (
  <View>
    <Word size={25} bold>{value}</Word>
    <Word size={11} color={PALE}>{label}</Word>
  </View>
);

const path = (points: [number, number][]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
const TRAIL_PATHS = TRAILS.map(t => ({ level: t.level, d: t.lines.map(l => path(l.map(p => onTerrain(p[0], p[1])))).join('') }));
const LIFT_PATH = LIFTS.map(l => path(l.line.map(p => onTerrain(p[0], p[1])))).join('');

/** The day's runs over the drawn map, framed to fit them. */
function DayMap({ s, fixes }: { s: Session; fixes: Fix[] }) {
  const { runs, box } = useMemo(() => {
    const lines = s.runs.map(r => fixes.filter(f => f.t >= r.start && f.t <= r.end).map(f => onTerrain(f.lat, f.lon))).filter(l => l.length > 1);
    const all = lines.length ? lines.flat() : LIFTS.flatMap(l => l.line.map(p => onTerrain(p[0], p[1])));
    const xs = all.map(p => p[0]);
    const ys = all.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // Room around the runs, the shape of the card, and never past the picture's edge.
    const w = Math.min(TERRAIN_SIZE.width, Math.max(380, (x1 - x0) * 1.25, ((y1 - y0) * 1.25 * W) / MAP_H));
    const h = (w * MAP_H) / W;
    const fit = (mid: number, size: number, max: number) => Math.min(max - size, Math.max(0, mid - size / 2));
    return { runs: lines.map(path).join(''), box: { x: fit((x0 + x1) / 2, w, TERRAIN_SIZE.width), y: fit((y0 + y1) / 2, h, TERRAIN_SIZE.height), w, h } };
  }, [s, fixes]);
  const k = W / box.w;
  const thick = (points: number) => points / k;
  return (
    <View style={{ width: W, height: MAP_H, overflow: 'hidden' }}>
      <Image source={TERRAIN} style={{ position: 'absolute', left: -box.x * k, top: -box.y * k, width: TERRAIN_SIZE.width * k, height: TERRAIN_SIZE.height * k }} />
      <Svg width={W} height={MAP_H} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>
        <Path d={LIFT_PATH} fill="none" stroke="#506070" strokeWidth={thick(0.8)} />
        {TRAIL_PATHS.map((t, i) => <Path key={i} d={t.d} fill="none" stroke={levelColor(t.level, false)} strokeOpacity={0.45} strokeWidth={thick(1.4)} strokeLinejoin="round" strokeLinecap="round" />)}
        <Path d={runs} fill="none" stroke="#FFFFFF" strokeWidth={thick(4.4)} strokeLinejoin="round" strokeLinecap="round" />
        <Path d={runs} fill="none" stroke="#C8102E" strokeWidth={thick(2.4)} strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
    </View>
  );
}
