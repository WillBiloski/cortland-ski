import { Pressable, View } from 'react-native';
import { Icon, type IconName } from './icon';
import { Txt } from './kit';
import { space, useTheme } from './theme';

/** A row of shortcuts. */
export function Tiles({ items }: { items: readonly { icon: IconName; label: string; onPress: () => void }[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      {items.map(({ icon, label, onPress }) => (
        <Pressable
          key={label}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({ pressed }) => ({
            flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.s, minHeight: 76, paddingVertical: space.m, paddingHorizontal: 2,
            borderRadius: 16, backgroundColor: pressed ? t.sunk : t.card, transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <Icon name={icon} size={22} color={t.accent} />
          <Txt size="small" bold numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
