import { View } from 'react-native';
import { Txt } from './kit';
import { useTheme } from './theme';

/** Dark enough for white letters, and easy to tell apart. */
const COLORS = ['#1565C0', '#1B7A3A', '#7A3E9D', '#A14A00', '#00707A', '#A8295A', '#4B57B8', '#5F6B00', '#6D4C41'];

/** Everyone keeps the same colour wherever they show up. */
export function personColor(id: string): string {
  let n = 0;
  for (const c of id) n = (n * 31 + c.codePointAt(0)!) >>> 0;
  return COLORS[n % COLORS.length]!;
}

/** Someone's initial in their colour. Leave out `id` for yourself. */
export function Avatar({ name, id, size = 40, faded }: { name: string; id?: string; size?: number; faded?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: faded ? '#6B7885' : id ? personColor(id) : t.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Txt bold color="#FFFFFF" maxFontSizeMultiplier={1} style={{ fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.56) }}>
        {[...name.trim()][0]?.toUpperCase()}
      </Txt>
    </View>
  );
}
