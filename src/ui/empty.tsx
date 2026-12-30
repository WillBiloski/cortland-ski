import { View } from 'react-native';
import { Icon, type IconName } from './icon';
import { Button, Card, Txt } from './kit';
import { space, useTheme } from './theme';

/** Says what will be here, and how to get it started. */
export function Empty({ icon, title, text, action, onAction }: {
  icon: IconName; title: string; text: string; action?: string; onAction?: () => void;
}) {
  const t = useTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.sunk, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={24} color={t.ink2} />
      </View>
      <View style={{ gap: space.xs }}>
        <Txt bold center>{title}</Txt>
        <Txt dim center>{text}</Txt>
      </View>
      {action && onAction ? <Button text={action} onPress={onAction} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}
