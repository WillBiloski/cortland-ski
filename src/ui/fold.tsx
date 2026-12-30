import { useEffect, type ReactNode } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from './icon';
import { Card, Txt } from './kit';
import { space, useTheme } from './theme';

/** A group that opens and closes when its heading is tapped. */
export function Fold({ title, note, left, right, open, onToggle, children }: {
  title: string; note?: string; left?: ReactNode; right?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode[];
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.set(withTiming(open ? 1 : 0, { duration: 200 })); }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 180}deg` }] }));
  return (
    <Card pad={false}>
      <Pressable
        onPress={() => {
          if (!still) LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
          onToggle();
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}${note ? `, ${note}` : ''}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingHorizontal: space.l, paddingVertical: space.m, backgroundColor: pressed ? t.sunk : undefined })}
      >
        {left}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold>{title}</Txt>
          {note ? <Txt size="small" dim>{note}</Txt> : null}
        </View>
        {right}
        <Animated.View style={chevron}><Icon name="down" size={14} color={t.ink2} /></Animated.View>
      </Pressable>
      {open ? children.map((row, i) => (
        <View key={i} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }}>{row}</View>
      )) : null}
    </Card>
  );
}
