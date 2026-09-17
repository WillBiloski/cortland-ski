import React from 'react';
import { View, Text, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { colors } from './src/theme';
import ConditionsScreen from './src/screens/ConditionsScreen';
import WeatherScreen    from './src/screens/WeatherScreen';
import SkiRideScreen    from './src/screens/SkiRideScreen';
import MapScreen        from './src/screens/MapScreen';
import InfoScreen       from './src/screens/InfoScreen';

const Tab = createBottomTabNavigator();

function PeakLogo() {
  return (
    <View style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{
        position: 'absolute', bottom: 0,
        width: 0, height: 0,
        borderLeftWidth: 15, borderRightWidth: 15, borderBottomWidth: 26,
        borderLeftColor: 'transparent', borderRightColor: 'transparent',
        borderBottomColor: colors.accent,
      }} />
      <View style={{
        position: 'absolute', bottom: 0, left: 6,
        width: 0, height: 0,
        borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 18,
        borderLeftColor: 'transparent', borderRightColor: 'transparent',
        borderBottomColor: colors.highlight,
      }} />
    </View>
  );
}

function HeaderTitle() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <PeakLogo />
      <View>
        <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16, letterSpacing: 2 }}>
          GREEK PEAK
        </Text>
        <Text style={{ color: colors.highlight, fontSize: 9, letterSpacing: 1.2, fontWeight: '700', marginTop: -1 }}>
          MOUNTAIN RESORT
        </Text>
      </View>
    </View>
  );
}

const TABS = [
  { name: 'Conditions', component: ConditionsScreen, icon: '🏔' },
  { name: 'Weather',    component: WeatherScreen,    icon: '🌨' },
  { name: 'Map',        component: MapScreen,        icon: '🗺' },
  { name: 'Ski & Ride', component: SkiRideScreen,    icon: '🎿' },
  { name: 'Info',       component: InfoScreen,       icon: 'ℹ️' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={colors.primaryDark} />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerStyle: { backgroundColor: colors.primary, shadowOpacity: 0, elevation: 0 },
            headerTitle: () => <HeaderTitle />,
            headerTintColor: '#fff',
            tabBarStyle: {
              backgroundColor: colors.primary,
              borderTopColor: 'rgba(255,255,255,0.12)',
              borderTopWidth: 0.5,
              height: Platform.OS === 'ios' ? 82 : 62,
              paddingBottom: Platform.OS === 'ios' ? 18 : 6,
              paddingTop: 6,
            },
            tabBarActiveTintColor:   colors.accent,
            tabBarInactiveTintColor: 'rgba(255,255,255,0.45)',
            tabBarLabelStyle: { fontSize: 9, fontWeight: '700', letterSpacing: 0.2, marginTop: -2 },
            tabBarIcon: ({ focused }) => {
              const tab = TABS.find(t => t.name === route.name);
              return (
                <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>
                  {tab?.icon}
                </Text>
              );
            },
          })}
        >
          {TABS.map(tab => (
            <Tab.Screen key={tab.name} name={tab.name} component={tab.component} />
          ))}
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
