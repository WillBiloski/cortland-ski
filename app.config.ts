import type { ExpoConfig } from 'expo/config';

const NAVY = '#1B2A3B';
const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY;
// Set once the app has an EAS project. Alerts are sent through it.
const easProject = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: 'Cortland Ski',
  slug: 'cortland-ski',
  scheme: 'cortlandski',
  version: '2.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  // No web version: browsers block pages from reading greekpeak.net directly.
  platforms: ['ios', 'android'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.willbiloski.cortlandski',
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'com.willbiloski.cortlandski',
    adaptiveIcon: { foregroundImage: './assets/icon-foreground.png', backgroundColor: NAVY },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-sqlite',
    ['expo-splash-screen', { image: './assets/icon-foreground.png', imageWidth: 220, backgroundColor: NAVY }],
    ['expo-location', {
      locationWhenInUsePermission: 'Your location shows where you are on the trail map and records your runs, speed and vertical while you are tracking a ski day.',
      // "While using the app" is enough: tracking starts with the app open and carries on when the phone locks.
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      motionUsagePermission: false,
      isIosBackgroundLocationEnabled: true,
      isAndroidBackgroundLocationEnabled: false,
      isAndroidForegroundServiceEnabled: true,
    }],
    // Push needs a paid Apple account, so a build for your own phone leaves it out.
    ['expo-notifications', { color: '#C8102E', enableRemoteNotifications: !!easProject }],
    ['react-native-maps', googleMapsKey ? { androidGoogleMapsApiKey: googleMapsKey } : {}],
  ],
  extra: easProject ? { eas: { projectId: easProject } } : {},
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
