import { TextInput, View, type TextInputProps } from 'react-native';
import { Icon, type IconName } from './icon';
import { Txt } from './kit';
import { space, type, useTheme } from './theme';

export function Field({ label, hint, bare, icon, ...rest }: TextInputProps & {
  label: string; hint?: string;
  /** Leaves out the label above it, and suits the page rather than a card. For searching. */
  bare?: boolean;
  icon?: IconName;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {bare ? null : <Txt size="small" bold>{label}</Txt>}
      {icon ? <View style={{ position: 'absolute', left: space.l, top: 0, height: 48, justifyContent: 'center', zIndex: 1 }} pointerEvents="none"><Icon name={icon} size={16} color={t.ink2} /></View> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.ink2}
        autoCapitalize="none"
        autoCorrect={false}
        {...rest}
        style={{ fontSize: type.body.fontSize, color: t.ink, backgroundColor: bare ? t.card : t.sunk, borderRadius: bare ? 14 : 12, minHeight: 48, paddingLeft: icon ? 42 : space.l, paddingRight: bare ? space.s : space.l }}
      />
      {hint ? <Txt size="small" dim>{hint}</Txt> : null}
    </View>
  );
}
