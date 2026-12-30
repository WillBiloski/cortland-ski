import { useState, type Ref } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useConditions } from '@/features/conditions/store';
import { Button, Txt } from './kit';
import { space } from './theme';
import { ZoomImage, type ZoomImageRef } from './zoom-image';

/** The winter map as it was on greekpeak.net on 30 December 2026. The page's own link is used when there is one. */
const TRAIL_MAP = 'https://www.greekpeak.net/wp-content/uploads/2026/10/GPwintertrailmap26-27_full.png';
const SHAPE = 2166 / 1390;
/** Close to the main lifts. The left third is Lift 5, and the right edge is the tubing hill. */
const MIDDLE = 0.71;
const SKY = '#78B9DC';

/** Keeps a copy on the phone, so it's there without a signal later. */
export const saveTrailMap = (url: string | null) => void Image.prefetch(url ?? TRAIL_MAP, 'disk').catch(() => {});

/** The resort's own trail map, straight from its site. */
export function TrailMapPicture({ ref, pads }: { ref?: Ref<ZoomImageRef>; pads: { top: number; bottom: number } }) {
  const url = useConditions().report.trailMapUrl ?? TRAIL_MAP;
  const [shape, setShape] = useState(SHAPE);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<'loading' | 'here' | 'failed'>('loading');
  return (
    <View style={{ flex: 1, backgroundColor: SKY }}>
      {state === 'failed' ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.l }}>
          <Txt bold center color="#14202E">The trail map couldn’t be downloaded.</Txt>
          <Button text="Try again" onPress={() => { setState('loading'); setTries(n => n + 1); }} />
          <Button kind="quiet" text="Open it on greekpeak.net" onPress={() => { WebBrowser.openBrowserAsync(url).catch(() => {}); }} />
        </View>
      ) : (
        <ZoomImage
          key={tries}
          ref={ref}
          source={url}
          cachePolicy="disk"
          shape={shape}
          start={MIDDLE}
          pads={pads}
          accessibilityLabel="Greek Peak’s trail map"
          onLoad={({ source }) => { setShape(source.width / source.height); setState('here'); }}
          onError={() => setState('failed')}
        />
      )}
      {state === 'loading' ? <Txt center color="#14202E" style={{ position: 'absolute', top: '45%', alignSelf: 'center' }}>Loading the trail map…</Txt> : null}
    </View>
  );
}
