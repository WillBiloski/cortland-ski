import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Txt } from './kit';
import { space, useTheme } from './theme';

export interface Series { name: string; color: string; points: { at: number; mph: number }[] }

const H = 170;
const LEFT = 30;
const PAD = 8;

/** Speed from the top of a trail to the bottom. Touch it to read both speeds at one spot. */
export function SpeedChart({ series, label }: { series: Series[]; label: string }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const [touch, setTouch] = useState<number | null>(null);

  const most = Math.max(10, ...series.flatMap(s => s.points.map(p => p.mph)));
  const step = most > 40 ? 20 : 10;
  const top = Math.ceil(most / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const x = (at: number) => LEFT + at * (width - LEFT - PAD);
  const y = (mph: number) => PAD + (1 - mph / top) * (H - PAD * 2);
  const steps = (series[0]?.points.length ?? 1) - 1;
  const read = (px: number) => setTouch(Math.round(Math.min(1, Math.max(0, (px - LEFT) / (width - LEFT - PAD))) * steps));
  const spot = touch === null ? null : touch / steps;
  const at = (s: Series) => s.points[Math.round((spot ?? 0) * (s.points.length - 1))]!;

  return (
    <View style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l, rowGap: space.xs }}>
        {series.map(s => (
          <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: s.color }} />
            <Txt size="small" dim={spot !== null}>{s.name}</Txt>
            {spot !== null ? <Txt size="small" bold tabular>{Math.round(at(s).mph)} mph</Txt> : null}
          </View>
        ))}
      </View>
      <View
        accessible
        accessibilityLabel={label}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => read(e.nativeEvent.locationX)}
        onResponderMove={e => read(e.nativeEvent.locationX)}
        onResponderRelease={() => setTouch(null)}
        onResponderTerminate={() => setTouch(null)}
        style={{ height: H }}
      >
        {width > 0 ? (
          <View pointerEvents="none">
            <Svg width={width} height={H}>
              {ticks.map(v => <Line key={v} x1={LEFT} x2={width - PAD} y1={y(v)} y2={y(v)} stroke={t.line} strokeWidth={1} />)}
              {spot !== null ? <Line x1={x(spot)} x2={x(spot)} y1={PAD} y2={H - PAD} stroke={t.ink2} strokeWidth={1} /> : null}
              {series.map(s => (
                <Path key={s.name} d={`M${s.points.map(p => `${x(p.at).toFixed(1)} ${y(p.mph).toFixed(1)}`).join('L')}`} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {spot !== null ? series.map(s => <Circle key={s.name} cx={x(spot)} cy={y(at(s).mph)} r={5} fill={s.color} stroke={t.card} strokeWidth={2} />) : null}
            </Svg>
            {ticks.map(v => <Txt key={v} size="small" dim tabular maxFontSizeMultiplier={1.1} style={{ position: 'absolute', left: 0, top: y(v) - 9, width: LEFT - 8, textAlign: 'right' }}>{v}</Txt>)}
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: LEFT, paddingRight: PAD }}>
        <Txt size="small" dim>Top</Txt>
        <Txt size="small" dim>Bottom</Txt>
      </View>
    </View>
  );
}
