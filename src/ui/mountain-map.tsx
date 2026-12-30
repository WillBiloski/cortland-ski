import { Fragment, useEffect, useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Overlay, Polygon, Polyline, type MapViewProps } from 'react-native-maps';
import { LIFTS, PLACES, TRAILS, type LatLon, type Level } from '@/features/mountain';
import type { Feature } from '@/features/mountain/pick';
import { fitUphill } from '@/features/mountain/uphill';
import { TERRAIN, TERRAIN_BOX } from '@/features/mountain/terrain';
import { useOffline } from '@/lib/use-offline';

export const toMap = (line: readonly LatLon[]) => line.map(([latitude, longitude]) => ({ latitude, longitude }));

const TRAIL_LINES = TRAILS.flatMap(t => t.lines.map((l, i) => ({ key: `${t.id}-${i}`, trail: t, points: toMap(l) })));
const LIFT_LINES = LIFTS.map(l => ({ lift: l, points: toMap(l.line) }));
const CORNERS: [[number, number], [number, number]] = [[TERRAIN_BOX.north, TERRAIN_BOX.east], [TERRAIN_BOX.south, TERRAIN_BOX.west]];
/** Plain ground well past the edges of the drawn map, which show in the corners when it's turned. */
const AROUND = toMap([[42.2, -76.5], [42.8, -76.5], [42.8, -75.7], [42.2, -75.7]]);

/** Every trail, lift and building, for showing the whole mountain. */
export const EVERYTHING: readonly LatLon[] = [...TRAILS.flatMap(t => t.lines.flat()), ...LIFTS.flatMap(l => l.line), ...PLACES.map(p => p.at)];

/** Chosen to stand out on satellite pictures of snow and forest. */
const LINE: Record<Level, string> = { green: '#3DDC6E', blue: '#4AA8FF', black: '#0B0F14', double_black: '#0B0F14' };
/** The drawn map is nearly white, so its lines are darker. */
const LINE_ON_SNOW: Record<Level, string> = { green: '#1F8A43', blue: '#1565C0', black: '#0B0F14', double_black: '#0B0F14' };

const HIGHLIGHT = '#FFE27A';

/**
 * Trails and lifts over satellite pictures, with whatever the screen adds on
 * top. Without a connection there are no pictures, so it uses the drawn map
 * that comes with the app.
 */
export function MountainMap({ ref, faded, selected, quiet, drawn, children, ...rest }: MapViewProps & {
  ref?: Ref<MapView>;
  /** Trails to draw faintly, such as closed ones. */
  faded?: (trailId: string) => boolean;
  /** The trail or lift to highlight. */
  selected?: Feature | null;
  /** Draw everything faintly, so a recorded track stands out. */
  quiet?: boolean;
  /** Use the drawn map or don't. Left out, it depends on the connection. */
  drawn?: boolean;
  children?: ReactNode;
}) {
  const offline = useOffline();
  const snow = drawn ?? offline;
  const line = snow ? LINE_ON_SNOW : LINE;
  const layer = useRelayer(snow);
  const screen = useWindowDimensions();
  const [whole] = useState(() => fitUphill(EVERYTHING, screen, 0.05));
  return (
    <MapView
      ref={ref} style={StyleSheet.absoluteFill} mapType={snow ? 'mutedStandard' : 'satellite'} initialCamera={whole}
      showsPointsOfInterests={false} showsCompass={false} tintColor="#0A84FF" {...(snow ? { userInterfaceStyle: 'light' as const } : {})} {...rest}
    >
      {snow ? <Polygon key="around" coordinates={AROUND} fillColor="#ADBDBB" strokeWidth={0} /> : null}
      {snow ? <Overlay key="terrain" image={TERRAIN} bounds={CORNERS} /> : null}
      <Fragment key={layer}>
        {LIFT_LINES.map(({ lift, points }) => {
          const on = selected?.kind === 'lift' && selected.id === lift.id;
          return [
            // Always there, or iOS would draw it on top of the line it goes behind.
            <Polyline key={`${lift.id}-edge`} coordinates={points} strokeColor={on ? HIGHLIGHT : '#00000000'} strokeWidth={9} zIndex={on ? 6 : 1} />,
            <Polyline
              key={lift.id}
              coordinates={points}
              strokeColor={quiet && !on ? '#FF3B4E88' : '#FF3B4E'}
              strokeWidth={on ? 4 : 2}
              zIndex={on ? 7 : 1}
            />,
          ];
        })}
        {TRAIL_LINES.map(({ key, trail, points }) => {
          const dim = quiet || faded?.(trail.id);
          const on = selected?.kind === 'trail' && selected.id === trail.id;
          return [
            <Polyline
              key={`${key}-edge`}
              coordinates={points}
              strokeColor={on ? HIGHLIGHT : dim ? '#FFFFFF33' : '#FFFFFFDD'}
              strokeWidth={on ? 10 : 6}
              zIndex={on ? 4 : 2}
            />,
            <Polyline
              key={key}
              coordinates={points}
              strokeColor={dim && !on ? `${line[trail.level]}${snow ? '80' : '55'}` : line[trail.level]}
              strokeWidth={on ? 5 : 3.5}
              zIndex={on ? 5 : 3}
            />,
          ];
        })}
        {children}
      </Fragment>
    </MapView>
  );
}

/**
 * iOS stacks things in the order they arrive, and a picture arrives when it
 * has loaded, which puts it over the lines. This changes shortly afterwards,
 * so that the lines are put back on top. A slow phone gets a second go.
 */
function useRelayer(on: boolean): string {
  const [pass, setPass] = useState(0);
  useEffect(() => {
    if (!on) return;
    const timers = [250, 1500].map((ms, i) => setTimeout(() => setPass(i + 1), ms));
    return () => { timers.forEach(clearTimeout); setPass(0); };
  }, [on]);
  return `${on}${pass}`;
}
