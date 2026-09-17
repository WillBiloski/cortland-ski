import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, radius, typography, shadows } from '../theme';

// ─── Difficulty badge (colored shape matching ski industry standard) ──────────
export function DifficultyBadge({ difficulty, size = 14 }) {
  const config = {
    green:        { bg: colors.green,  label: '●', shape: 'circle' },
    blue:         { bg: colors.blue,   label: '■', shape: 'square' },
    black:        { bg: colors.black,  label: '◆', shape: 'diamond' },
    double_black: { bg: colors.black,  label: '◆◆', shape: 'diamond' },
  };
  const c = config[difficulty] || config.green;

  if (difficulty === 'double_black') {
    return (
      <View style={{ flexDirection: 'row', gap: 1 }}>
        <View style={[styles.diamondWrap, { width: size, height: size, backgroundColor: c.bg }]}>
          <View style={[styles.diamond, { width: size * 0.7, height: size * 0.7 }]} />
        </View>
        <View style={[styles.diamondWrap, { width: size, height: size, backgroundColor: c.bg }]}>
          <View style={[styles.diamond, { width: size * 0.7, height: size * 0.7 }]} />
        </View>
      </View>
    );
  }
  if (difficulty === 'black') {
    return (
      <View style={[styles.diamondWrap, { width: size, height: size, backgroundColor: c.bg }]}>
        <View style={[styles.diamond, { width: size * 0.7, height: size * 0.7 }]} />
      </View>
    );
  }
  if (difficulty === 'blue') {
    return <View style={{ width: size, height: size, backgroundColor: c.bg, borderRadius: 2 }} />;
  }
  return <View style={{ width: size, height: size, backgroundColor: c.bg, borderRadius: size / 2 }} />;
}

const styles = StyleSheet.create({
  diamondWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
    borderRadius: 2,
  },
  diamond: {
    backgroundColor: '#fff',
    transform: [{ rotate: '45deg' }],
  },
});

// ─── Status pill ───────────────────────────────────────────────────────────────
export function StatusPill({ status }) {
  const map = {
    open:    { bg: colors.openBg,    text: colors.open,    label: 'Open' },
    closed:  { bg: colors.closedBg,  text: colors.closed,  label: 'Closed' },
    limited: { bg: colors.limitedBg, text: colors.limited, label: 'Limited' },
    night:   { bg: colors.nightOpenBg, text: colors.nightOpen, label: 'Night ✓' },
  };
  const s = map[status] || map.closed;
  return (
    <View style={{ backgroundColor: s.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: s.text, letterSpacing: 0.3 }}>{s.label}</Text>
    </View>
  );
}

// ─── Section header matching website's red-bar section titles ────────────────
export function SectionHeader({ title, subtitle }) {
  return (
    <View style={sh.wrap}>
      <View style={sh.bar} />
      <View style={{ flex: 1 }}>
        <Text style={sh.title}>{title.toUpperCase()}</Text>
        {subtitle ? <Text style={sh.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}
const sh = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, marginTop: spacing.lg },
  bar: { width: 4, height: 22, backgroundColor: colors.accent, borderRadius: 2, marginRight: spacing.sm },
  title: { fontSize: 13, fontWeight: '800', color: colors.primary, letterSpacing: 1.2 },
  subtitle: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
});

// ─── Card wrapper ──────────────────────────────────────────────────────────────
export function Card({ children, style }) {
  return (
    <View style={[card.wrap, style]}>
      {children}
    </View>
  );
}
const card = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    ...shadows.card,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
});

// ─── Stat box (snow snapshot grid) ────────────────────────────────────────────
export function StatBox({ label, value, sub, accent }) {
  return (
    <View style={sb.wrap}>
      <Text style={[sb.value, accent && { color: colors.accent }]}>{value}</Text>
      <Text style={sb.label}>{label}</Text>
      {sub ? <Text style={sb.sub}>{sub}</Text> : null}
    </View>
  );
}
const sb = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.card,
  },
  value: { fontSize: 22, fontWeight: '800', color: colors.primary },
  label: { fontSize: 10, fontWeight: '700', color: colors.textSecondary, letterSpacing: 0.8, marginTop: 2, textAlign: 'center' },
  sub: { fontSize: 10, color: colors.textMuted, marginTop: 1 },
});

// ─── Red CTA button matching website style ────────────────────────────────────
export function PrimaryButton({ label, onPress, style }) {
  return (
    <TouchableOpacity style={[btn.wrap, style]} onPress={onPress} activeOpacity={0.8}>
      <Text style={btn.label}>{label.toUpperCase()}</Text>
    </TouchableOpacity>
  );
}
const btn = StyleSheet.create({
  wrap: {
    backgroundColor: colors.accent,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  label: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1 },
});

// ─── Outline button ────────────────────────────────────────────────────────────
export function OutlineButton({ label, onPress, style }) {
  return (
    <TouchableOpacity style={[ob.wrap, style]} onPress={onPress} activeOpacity={0.7}>
      <Text style={ob.label}>{label.toUpperCase()}</Text>
    </TouchableOpacity>
  );
}
const ob = StyleSheet.create({
  wrap: {
    borderWidth: 2,
    borderColor: colors.accent,
    paddingVertical: 11,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  label: { color: colors.accent, fontWeight: '800', fontSize: 13, letterSpacing: 1 },
});

// ─── Weather code → label/icon ─────────────────────────────────────────────────
export function weatherLabel(code) {
  if (code === 0) return { label: 'Clear skies', icon: '☀️' };
  if (code <= 3)  return { label: 'Partly cloudy', icon: '⛅' };
  if (code <= 48) return { label: 'Foggy', icon: '🌫️' };
  if (code <= 57) return { label: 'Drizzle', icon: '🌦️' };
  if (code <= 67) return { label: 'Rain', icon: '🌧️' };
  if (code <= 77) return { label: 'Snow', icon: '❄️' };
  if (code <= 82) return { label: 'Rain showers', icon: '🌧️' };
  if (code <= 86) return { label: 'Snow showers', icon: '🌨️' };
  return { label: 'Thunderstorms', icon: '⛈️' };
}
