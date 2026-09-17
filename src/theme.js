// Greek Peak brand colors — derived from the official website
// Primary: deep navy/dark blue-green used in the site header
// Accent: bright red used in buttons and CTAs
// Secondary: warm grey for backgrounds

export const colors = {
  // Brand primaries (site header/nav is a very dark navy-green)
  primary: '#1B2A3B',       // dark navy header background
  primaryDark: '#111C29',   // darker variant for status bar
  primaryLight: '#243749',  // slightly lighter, sidebar items

  // Red accent — the site's "Book Now" / CTA button color
  accent: '#C8102E',
  accentDark: '#A00D24',

  // Yellow highlight on logo badge
  highlight: '#F0B429',

  // Trail difficulty colors (industry standard + site convention)
  green: '#2E7D32',     // beginner (green circle)
  blue: '#1565C0',      // intermediate (blue square)
  black: '#212121',     // expert (black diamond)
  doubleBlack: '#000',  // double black

  // UI surfaces
  background: '#F5F5F5',
  surface: '#FFFFFF',
  surfaceAlt: '#EAEEF2',
  border: '#D0D7DE',
  divider: '#E8ECF0',

  // Text
  textPrimary: '#1B2A3B',
  textSecondary: '#546E7A',
  textMuted: '#90A4AE',
  textOnDark: '#FFFFFF',
  textOnAccent: '#FFFFFF',

  // Status
  open: '#2E7D32',
  openBg: '#E8F5E9',
  closed: '#B71C1C',
  closedBg: '#FFEBEE',
  limited: '#E65100',
  limitedBg: '#FFF3E0',
  nightOpen: '#1A237E',
  nightOpenBg: '#E8EAF6',
};

export const typography = {
  // Greek Peak site uses a condensed bold display font for headings
  // and a clean sans-serif for body
  display: {
    fontFamily: 'System',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heading1: { fontSize: 26, fontWeight: '800', letterSpacing: 0.5 },
  heading2: { fontSize: 20, fontWeight: '700', letterSpacing: 0.3 },
  heading3: { fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  body: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  bodySmall: { fontSize: 12, fontWeight: '400', lineHeight: 17 },
  caption: { fontSize: 11, fontWeight: '500', letterSpacing: 0.4 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 999,
};

export const shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
};
