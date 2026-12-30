import { useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Txt } from './kit';
import { useTheme } from './theme';

const PAD = 3;

/** Switches between two or three views of the same thing. For longer lists of options, use Choices. */
export function Segments<T extends string>({ options, value, onChange }: {
  options: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const each = Math.max(0, (width - PAD * 2) / options.length);
  const x = each * options.findIndex(o => o.key === value);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(x, { duration: 200 }) }] }));
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', backgroundColor: t.groove, borderRadius: 14, padding: PAD }}>
      {width ? (
        <Animated.View style={[{
          position: 'absolute', top: PAD, bottom: PAD, left: PAD, width: each, borderRadius: 11, backgroundColor: t.thumb,
          boxShadow: '0 1px 4px rgba(27, 42, 59, 0.16)',
        }, slide]}
        />
      ) : null}
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => { if (!on) { void Haptics.selectionAsync(); onChange(o.key); } }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}
          >
            <Txt size="small" bold dim={!on} numberOfLines={1} maxFontSizeMultiplier={1.25}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
