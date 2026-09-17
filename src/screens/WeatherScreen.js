import React from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, spacing, radius, shadows } from '../theme';
import { SectionHeader, Card, weatherLabel } from '../components';
import { useConditions } from '../hooks/useConditions';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function windDir(deg) {
  if (deg == null) return '';
  return ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];
}

export default function WeatherScreen() {
  const { weather, loading } = useConditions();

  if (loading && !weather) {
    return (
      <View style={s.loader}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={s.loadingTxt}>Loading weather…</Text>
      </View>
    );
  }

  const cur   = weather?.current;
  const daily = weather?.daily;
  const { label: curLabel, icon: curIcon } = cur ? weatherLabel(cur.weather_code) : { label: '—', icon: '—' };

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>

      {/* Current conditions */}
      <View style={s.hero}>
        <Text style={s.heroLocation}>VIRGIL, NY · MOUNTAIN BASE  ~1,148 ft</Text>

        <View style={s.heroMain}>
          <View>
            <Text style={s.heroTemp}>{cur ? `${Math.round(cur.temperature_2m)}°F` : '—'}</Text>
            <Text style={s.heroDesc}>{curLabel}</Text>
            <Text style={s.heroFeel}>
              Feels like {cur ? `${Math.round(cur.apparent_temperature)}°F` : '—'}
            </Text>
          </View>
          <Text style={s.heroEmoji}>{curIcon}</Text>
        </View>

        <View style={s.heroDetails}>
          {[
            { lbl: 'WIND',       val: cur ? `${Math.round(cur.wind_speed_10m)} mph ${windDir(cur.wind_direction_10m)}` : '—' },
            { lbl: 'HUMIDITY',   val: cur ? `${Math.round(cur.relative_humidity_2m)}%` : '—' },
            { lbl: 'CLOUD',      val: cur ? `${Math.round(cur.cloud_cover)}%` : '—' },
            { lbl: 'VISIBILITY', val: cur?.visibility ? `${(cur.visibility / 1609).toFixed(1)} mi` : '—' },
          ].map(item => (
            <View key={item.lbl} style={s.heroDetailItem}>
              <Text style={s.detailLbl}>{item.lbl}</Text>
              <Text style={s.detailVal}>{item.val}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 5-day forecast */}
      {daily && (
        <View style={s.section}>
          <SectionHeader title="5-Day Forecast" subtitle="Mountain base · Updated live" />
          <Card>
            {daily.time.slice(0, 5).map((dateStr, i) => {
              const d       = new Date(dateStr + 'T12:00:00');
              const dayName = i === 0 ? 'Today' : DAY_NAMES[d.getDay()];
              const { icon } = weatherLabel(daily.weather_code[i]);
              const snow  = daily.snowfall_sum[i] ?? 0;
              const rain  = daily.precipitation_sum[i] ?? 0;
              const hi    = Math.round(daily.temperature_2m_max[i]);
              const lo    = Math.round(daily.temperature_2m_min[i]);

              return (
                <View key={dateStr} style={[s.foreRow, i < 4 && s.divider]}>
                  <Text style={s.foreDay}>{dayName}</Text>
                  <Text style={s.foreIcon}>{icon}</Text>
                  <View style={s.forePrecip}>
                    {snow > 0
                      ? <Text style={s.snowTxt}>❄ {snow.toFixed(1)}"</Text>
                      : rain > 0
                        ? <Text style={s.rainTxt}>🌧 {rain.toFixed(2)}"</Text>
                        : <Text style={s.clearTxt}>—</Text>}
                  </View>
                  <Text style={s.tempHi}>{hi}°</Text>
                  <Text style={s.tempLo}>{lo}°</Text>
                </View>
              );
            })}
          </Card>
        </View>
      )}

      {/* Mountain dress tips */}
      <View style={s.section}>
        <SectionHeader title="What to Wear" />
        <Card style={{ padding: spacing.lg }}>
          {[
            ['🧤', 'Layer up — the mountain runs 10–15°F colder than the valley floor.'],
            ['🧣', 'Bring a neck gaiter or balaclava; wind at the summit is sharp.'],
            ['👟', 'Pack an extra pair of dry socks — trust us on this one.'],
            ['💧', 'Hydrate before you ski. Cold, dry air is deceptively dehydrating.'],
            ['🕶',  'Eye protection is essential on bright days — snow glare is intense.'],
          ].map(([icon, tip], i) => (
            <View key={i} style={[s.tipRow, i < 4 && s.divider]}>
              <Text style={s.tipIcon}>{icon}</Text>
              <Text style={s.tipTxt}>{tip}</Text>
            </View>
          ))}
        </Card>
      </View>

      <Text style={s.attrib}>Weather: Open-Meteo.com · Refreshed each app launch</Text>
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: colors.background },
  content:    { padding: spacing.lg },
  loader:     { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  loadingTxt: { marginTop: 12, color: colors.textSecondary },

  hero: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg, ...shadows.header },
  heroLocation: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: spacing.sm },
  heroMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.lg },
  heroTemp: { fontSize: 54, fontWeight: '900', color: '#fff', lineHeight: 58 },
  heroDesc: { fontSize: 16, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  heroFeel: { fontSize: 13, color: 'rgba(255,255,255,0.5)',  marginTop: 4 },
  heroEmoji: { fontSize: 54 },
  heroDetails: {
    flexDirection: 'row', flexWrap: 'wrap',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)',
    paddingTop: spacing.md, gap: spacing.sm,
  },
  heroDetailItem: { width: '47%' },
  detailLbl: { fontSize: 10, color: 'rgba(255,255,255,0.45)', fontWeight: '700', letterSpacing: 0.8 },
  detailVal: { fontSize: 15, color: '#fff', fontWeight: '600', marginTop: 2 },

  section: { marginBottom: spacing.md },
  divider: { borderBottomWidth: 0.5, borderBottomColor: colors.divider },

  foreRow:   { flexDirection: 'row', alignItems: 'center', padding: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.md },
  foreDay:   { width: 44, fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  foreIcon:  { fontSize: 22, width: 30, textAlign: 'center' },
  forePrecip:{ flex: 1 },
  snowTxt:   { fontSize: 13, color: colors.blue,         fontWeight: '600' },
  rainTxt:   { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  clearTxt:  { fontSize: 13, color: colors.textMuted },
  tempHi:    { fontSize: 15, fontWeight: '700', color: colors.textPrimary,  width: 36, textAlign: 'right' },
  tempLo:    { fontSize: 15, fontWeight: '400', color: colors.textMuted,    width: 32, textAlign: 'right' },

  tipRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: spacing.sm },
  tipIcon: { fontSize: 20, width: 28, textAlign: 'center' },
  tipTxt:  { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },

  attrib: { textAlign: 'center', fontSize: 11, color: colors.textMuted, marginBottom: spacing.md },
});
