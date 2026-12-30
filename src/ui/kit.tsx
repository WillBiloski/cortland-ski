import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { LEVEL_NAME, type Level } from '@/features/mountain';
import { Icon, type IconName } from './icon';
import { levelColor, space, type, useTheme } from './theme';

export function Txt({ size = 'body', bold, dim, color, center, tabular, style, ...rest }: TextProps & {
  size?: keyof typeof type; bold?: boolean; dim?: boolean; color?: string; center?: boolean; tabular?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const t = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={size === 'huge' ? 1.2 : 1.6}
      style={[
        type[size], { color: color ?? (dim ? t.ink2 : t.ink) },
        bold && { fontWeight: '600' }, center && { textAlign: 'center' },
        tabular && { fontVariant: ['tabular-nums'] }, style,
      ]}
      {...rest}
    />
  );
}

/** A scrolling page. Tab pages pass a title; pushed pages get theirs from the header. */
export function Page({ title, aside, children, refreshing = false, onRefresh }: {
  title?: string; aside?: ReactNode; children: ReactNode; refreshing?: boolean; onRefresh?: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        contentInsetAdjustmentBehavior={title ? 'never' : 'automatic'}
        contentContainerStyle={{
          paddingHorizontal: space.l, gap: space.xl,
          paddingTop: title ? insets.top + space.s : space.l,
          paddingBottom: insets.bottom + 96,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={onRefresh
          ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.ink2} colors={[t.accent]} progressViewOffset={title ? insets.top : 0} />
          : undefined}
      >
        {title && (
          <View style={styles.titleRow}>
            <Txt accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6, flexShrink: 1 }}>{title}</Txt>
            {aside}
          </View>
        )}
        {children}
      </ScrollView>
      {/* Keeps the clock readable while the page scrolls under it. */}
      {title ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: t.bg }} /> : null}
    </View>
  );
}

export function Section({ title, note, action, children }: {
  title: string; note?: string; action?: ReactNode; children: ReactNode;
}) {
  return (
    <View style={{ gap: space.m }}>
      <View style={styles.titleRow}>
        <View style={{ flexShrink: 1 }}>
          <Txt size="title" accessibilityRole="header">{title}</Txt>
          {note ? <Txt size="small" dim>{note}</Txt> : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Card({ children, style, pad = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: boolean }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.card, borderRadius: 16, overflow: 'hidden' }, pad && { padding: space.l, gap: space.m }, style]}>
      {children}
    </View>
  );
}

/** The panel that opens a screen with its main numbers. */
export function Board({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 20, padding: space.l, gap: space.l }, style]}>{children}</View>;
}

/** Rows with hairlines between them. */
export function List({ children }: { children: ReactNode[] }) {
  const t = useTheme();
  return (
    <Card pad={false}>
      {children.map((row, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }}>{row}</View>
      ))}
    </Card>
  );
}

export function Row({ left, title, note, right, onPress, dim, label }: {
  left?: ReactNode; title: string; note?: string; right?: ReactNode; onPress?: () => void; dim?: boolean; label?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.sunk }]}
    >
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold dim={dim}>{title}</Txt>
        {note ? <Txt size="small" dim>{note}</Txt> : null}
      </View>
      {right}
      {onPress ? <Icon name="next" size={12} color={t.ink2} /> : null}
    </Pressable>
  );
}

export function Pill({ text, tone = 'plain' }: { text: string; tone?: 'plain' | 'open' | 'warn' }) {
  const t = useTheme();
  const [bg, fg] = { plain: [t.sunk, t.ink2], open: [t.openBg, t.open], warn: [t.warnBg, t.warn] }[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: space.s, paddingVertical: 3 }}>
      <Txt size="small" bold color={fg} tabular>{text}</Txt>
    </View>
  );
}

export function Button({ text, icon, onPress, kind = 'main', busy, disabled, style }: {
  text: string; icon?: IconName; onPress: () => void; kind?: 'main' | 'quiet' | 'danger';
  busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = kind === 'main' ? t.accent : t.sunk;
  const fg = kind === 'main' ? t.onAccent : kind === 'danger' ? t.accent : t.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={17} color={fg} /> : null}
      <Txt bold color={fg}>{text}</Txt>
    </Pressable>
  );
}

/** A small round button with only an icon. */
export function IconButton({ name, label, onPress, solid }: { name: IconName; label: string; onPress: () => void; solid?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: solid ? t.card : t.sunk, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={name} size={18} color={t.ink} />
    </Pressable>
  );
}

export function Choices<T extends string>({ options, value, onChange, onCard }: {
  options: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void;
  /** Set when it sits on a card, so the buttons stand out from it. */
  onCard?: boolean;
}) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ backgroundColor: on ? t.ink : onCard ? t.sunk : t.card, borderRadius: 22, minHeight: 44, justifyContent: 'center', paddingHorizontal: space.l }}
          >
            <Txt size="small" bold color={on ? t.bg : t.ink}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: '28%', gap: 2 }} accessible accessibilityLabel={`${label}: ${value} ${unit ?? ''}`}>
      <Txt size="title" tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}{unit ? <Txt size="small" bold dim> {unit}</Txt> : null}
      </Txt>
      <Txt size="small" dim>{label}</Txt>
    </View>
  );
}

export const Stats = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.m, rowGap: space.l }}>{children}</View>
);

/** The shape from the trail sign. Filled when open, an outline when not. */
export function LevelIcon({ level, size = 16, filled = true, onDark }: { level: Level; size?: number; filled?: boolean; onDark?: boolean }) {
  const t = useTheme();
  const color = levelColor(level, onDark ?? t.dark);
  const paint = filled ? { fill: color } : { fill: 'none', stroke: color, strokeWidth: 1.6, opacity: 0.55 };
  const diamond = (x: number) => `M${x + 8} 1 L${x + 15} 8 L${x + 8} 15 L${x + 1} 8 Z`;
  const wide = level === 'double_black';
  return (
    <Svg width={wide ? size * 1.6 : size} height={size} viewBox={wide ? '0 0 25.6 16' : '0 0 16 16'} accessibilityLabel={LEVEL_NAME[level]}>
      {level === 'green' && <Circle cx={8} cy={8} r={6.6} {...paint} />}
      {level === 'blue' && <Rect x={1.8} y={1.8} width={12.4} height={12.4} rx={1} {...paint} />}
      {level === 'black' && <Path d={diamond(0)} {...paint} />}
      {wide && <Path d={`${diamond(-0.4)} ${diamond(10)}`} {...paint} />}
    </Svg>
  );
}

export function Notice({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.warnBg, borderRadius: 12, padding: space.m, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <Txt size="small" color={t.warn} style={{ flex: 1 }}>{text}</Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={12}><Txt size="small" bold color={t.warn}>{action}</Txt></Pressable>
      ) : null}
    </View>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.sunk, overflow: 'hidden' }}>
      <View style={{ height: 6, borderRadius: 3, width: `${Math.min(1, Math.max(0, value)) * 100}%`, backgroundColor: color ?? t.open }} />
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m, minHeight: 52 },
  button: { minHeight: 52, borderRadius: 14, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
