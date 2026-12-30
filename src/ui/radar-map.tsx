import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { BASE } from '@/features/mountain';
import basemap from '@/features/radar/basemap.json';
import { SHAPE, spot, type Range } from '@/features/radar/frames';
import { Txt } from './kit';

/** Always dark, so the radar's colours stand out. */
const INK = { water: '#0F1A26', land: '#1F3144', county: '#2B4056', border: '#54708B', city: '#C9D6E2' };

const CITIES: Record<Range, [string, number, number][]> = {
  near: [['Syracuse', 43.048, -76.148], ['Ithaca', 42.444, -76.502], ['Cortland', 42.601, -76.18], ['Binghamton', 42.099, -75.918], ['Auburn', 42.932, -76.566], ['Norwich', 42.531, -75.524], ['Owego', 42.103, -76.262]],
  region: [['Buffalo', 42.886, -78.878], ['Rochester', 43.157, -77.615], ['Syracuse', 43.048, -76.148], ['Albany', 42.653, -73.756], ['Scranton', 41.409, -75.662], ['Binghamton', 42.099, -75.918], ['Watertown', 43.975, -75.911], ['Kingston', 44.231, -76.486]],
  wide: [['New York', 40.713, -74.006], ['Boston', 42.36, -71.058], ['Toronto', 43.653, -79.383], ['Montreal', 45.502, -73.567], ['Pittsburgh', 40.441, -79.996], ['Washington', 38.907, -77.037], ['Buffalo', 42.886, -78.878], ['Cleveland', 41.499, -81.694], ['Norfolk', 36.851, -76.286], ['Quebec', 46.813, -71.208]],
};

/** The outlines are drawn on a sheet 1000 by 1200, with Greek Peak in the middle. */
const SHEET = `0 ${(1200 - 1000 * SHAPE) / 2} 1000 ${1000 * SHAPE}`;

/** The map under the radar, drawn from outlines in the app. Whatever is inside goes over the land and under the names. */
export function RadarMap({ range, children }: { range: Range; children?: ReactNode }) {
  const [width, setWidth] = useState(0);
  const height = width * SHAPE;
  const { land, counties, lakes } = basemap[range];
  const here = spot(BASE, range);
  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ aspectRatio: 1 / SHAPE, borderRadius: 20, overflow: 'hidden', backgroundColor: INK.water }}
    >
      {width ? (
        <>
          <Svg width={width} height={height} viewBox={SHEET} style={{ position: 'absolute' }}>
            {land ? <Path d={land} fill={INK.land} stroke={INK.border} strokeWidth={2.5} /> : <Rect width={1000} height={1200} fill={INK.land} />}
            {counties ? <Path d={counties} fill="none" stroke={INK.county} strokeWidth={range === 'near' ? 3 : 2} /> : null}
            <Path d={lakes} fill={INK.water} />
            {land ? <Path d={land} fill="none" stroke={INK.border} strokeWidth={2.5} /> : null}
          </Svg>
          {children}
          <View style={{ position: 'absolute', width, height }} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {CITIES[range].map(([name, lat, lon]) => {
              const { x, y } = spot([lat, lon], range);
              const edge = x < 0.1; // no room to the left, so the name starts at the dot
              return (
                <View key={name} style={{ position: 'absolute', left: x * width - (edge ? 3 : 50), top: y * height - 3, width: 100, alignItems: edge ? 'flex-start' : 'center' }}>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: INK.city }} />
                  <Txt color={INK.city} maxFontSizeMultiplier={1.1} style={{ fontSize: 11, lineHeight: 14, textShadowColor: '#0F1A26', textShadowRadius: 3 }}>{name}</Txt>
                </View>
              );
            })}
            <View style={{ position: 'absolute', left: here.x * width - 9, top: here.y * height - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#E8354F', borderWidth: 3, borderColor: '#FFFFFF' }} />
          </View>
        </>
      ) : null}
    </View>
  );
}
