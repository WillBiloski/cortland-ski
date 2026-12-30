import { useColorScheme } from 'react-native';
import type { Level } from '@/features/mountain';

const light = {
  dark: false,
  bg: '#EDF1F5',
  card: '#FFFFFF',
  sunk: '#E3E9EF',
  ink: '#14202E',
  ink2: '#506070',
  line: '#DBE2E9',
  accent: '#C8102E',
  onAccent: '#FFFFFF',
  /** The other person, wherever two runs are compared. You are the accent. */
  rival: '#1565C0',
  open: '#1B7A3A',
  openBg: '#E1F2E6',
  warn: '#8A5300',
  warnBg: '#FFF1D6',
  night: '#F0B429',
  /** The groove and the slider of a switch between views. */
  groove: '#DCE3EA',
  thumb: '#FFFFFF',
};

export type Theme = typeof light;

const dark: Theme = {
  dark: true,
  bg: '#0C141D',
  card: '#16212E',
  sunk: '#1F2D3C',
  ink: '#F1F5F9',
  ink2: '#A3B3C2',
  line: '#26364699',
  accent: '#E8354F',
  onAccent: '#FFFFFF',
  rival: '#3987E5',
  open: '#63D08A',
  openBg: '#163526',
  warn: '#F5C063',
  warnBg: '#3A2B10',
  night: '#F0B429',
  groove: '#1A2633',
  thumb: '#34485D',
};

export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

/** Trail sign colours. Black diamonds turn white on dark backgrounds so they can be seen. */
export function levelColor(level: Level, onDark: boolean): string {
  if (level === 'green') return onDark ? '#4CB86A' : '#2E7D32';
  if (level === 'blue') return onDark ? '#5AA2F5' : '#1565C0';
  return onDark ? '#FFFFFF' : '#14202E';
}

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

/** Four sizes. Numbers use tabular figures so they don't jitter while recording. */
export const type = {
  huge: { fontSize: 44, lineHeight: 48, fontWeight: '700', letterSpacing: -1 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;
