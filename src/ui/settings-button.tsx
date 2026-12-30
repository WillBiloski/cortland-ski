import { router } from 'expo-router';
import { IconButton } from './kit';

/** At the top right of every tab. */
export const SettingsButton = () => <IconButton name="settings" label="Settings" onPress={() => router.push('/settings')} />;
