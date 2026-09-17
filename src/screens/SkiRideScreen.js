import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, Linking,
} from 'react-native';
import { colors, spacing, radius, shadows } from '../theme';
import { SectionHeader, Card, PrimaryButton, OutlineButton } from '../components';
import { WEEKLY_SPECIALS } from '../data/trailData';

/* ── Static content from greekpeak.net/ski-ride/ ── */
const QUICK = [
  { label: 'Buy Lift Tickets', icon: '🎫', url: 'https://www.greekpeak.net/ski-ride/', accent: true },
  { label: 'Season Passes',    icon: '🏷',  url: 'https://www.greekpeak.net/ski-ride/' },
  { label: 'Book Lessons',     icon: '🎿',  url: 'https://www.greekpeak.net/ski-ride/ski-snowboard-lessons/' },
  { label: 'Gear Rentals',     icon: '⛷',  url: 'https://www.greekpeak.net/ski-ride/rentals/' },
];

const ACTIVITIES = [
  {
    cat: 'ON THE MOUNTAIN',
    items: [
      { name: 'Ski & Snowboard',      detail: '55 trails · Day & night · Indy Pass accepted', icon: '🎿' },
      { name: 'Snow Tubing',          detail: 'Up to 20 lanes · All ages',                    icon: '🛷' },
      { name: 'XC Skiing & Snowshoe', detail: 'Groomed Nordic center trails',                 icon: '🌲' },
      { name: 'Terrain Parks',        detail: '4 parks incl. a progression park',              icon: '🏂' },
      { name: 'Adaptive Snowsports',  detail: 'Specialized equipment & volunteer support',     icon: '♿' },
      { name: 'Night Skiing',         detail: '7 nights/week · Lifts until 9 PM',             icon: '🌙' },
    ],
    url: 'https://www.greekpeak.net/ski-ride/',
  },
  {
    cat: 'ADVENTURE CENTER',
    items: [
      { name: 'Mountain Coaster',     detail: 'Year-round · All ages',          icon: '🎢' },
      { name: 'Zip Line Tours',       detail: '4 tandem zip lines',             icon: '🪂' },
      { name: 'Aerial Ropes Course',  detail: 'May – Oct',                      icon: '🧗' },
      { name: 'Mountain Bike Park',   detail: '18 lift-served trails · May–Oct',icon: '🚵' },
    ],
    url: 'https://www.greekpeak.net/',
  },
  {
    cat: 'HOPE LAKE LODGE',
    items: [
      { name: 'Cascades Waterpark', detail: '41,000 sq ft · Year-round',          icon: '🌊' },
      { name: 'Waterfalls Spa',     detail: 'Full-service spa & fitness center',   icon: '💆' },
      { name: 'Trax Pub & Grill',   detail: 'Slopeside · Deck seating',           icon: '🍺' },
      { name: "Carver's Steakhouse",detail: 'Breakfast, lunch & dinner',          icon: '🥩' },
    ],
    url: 'https://www.greekpeak.net/',
  },
];

const LESSONS = [
  { name: "First-Timer's Package", detail: 'Lesson + rental + beginner lift ticket',    badge: 'Best Value' },
  { name: 'Group Lessons',         detail: '2-hour lesson with certified instructor',   badge: '' },
  { name: 'Private Lessons',       detail: '1-on-1 or small group, all skill levels',  badge: '' },
  { name: "Kids' Programs",        detail: 'Age-specific progression programs',         badge: '' },
  { name: 'MasterTrax (45+)',      detail: 'Thursdays 10 AM · 8-week program',          badge: 'Thu' },
  { name: "Ladies' Night",         detail: 'Thursdays 6:30 PM · 90-min lesson',         badge: 'Thu' },
  { name: 'Racing (NASTAR)',       detail: 'Timed recreational racing — check schedule',badge: '' },
];

const PASSES = [
  {
    name: 'Day Ticket',
    price: 'From $55',
    sub: 'per person',
    features: ['Full mountain access', 'Day & night skiing', 'Online discounts available'],
    highlight: false,
    url: 'https://www.greekpeak.net/ski-ride/',
  },
  {
    name: 'Season Pass',
    price: 'Save 40%+',
    sub: 'vs. daily rate',
    features: ['Unlimited ski days all season', 'Indy Pass compatible', 'Family & youth options'],
    highlight: true,
    url: 'https://www.greekpeak.net/ski-ride/',
  },
  {
    name: 'Indy Pass',
    price: '2 Free Days',
    sub: 'per season',
    features: ['Includes Greek Peak', 'Valid at 100+ resorts', 'Blackout dates may apply'],
    highlight: false,
    url: 'https://www.indyskipass.com',
  },
];

export default function SkiRideScreen() {
  const [actOpen, setActOpen] = useState({ 0: true, 1: false, 2: false });
  const open = (url) => Linking.openURL(url);

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>

      {/* Quick action grid */}
      <View style={s.quickGrid}>
        {QUICK.map(q => (
          <TouchableOpacity
            key={q.label}
            style={[s.quickBtn, q.accent && s.quickAccent]}
            onPress={() => open(q.url)}
            activeOpacity={0.8}
          >
            <Text style={s.quickIcon}>{q.icon}</Text>
            <Text style={[s.quickLabel, q.accent && s.quickLabelW]}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Weekly specials */}
      <View style={s.section}>
        <SectionHeader title="Weekly Specials" subtitle="Available all season" />
        {WEEKLY_SPECIALS.map((sp, i) => (
          <View key={i} style={s.specialCard}>
            <View style={s.specialDayBox}>
              <Text style={s.specialDayTxt}>{sp.day.slice(0, 3).toUpperCase()}</Text>
            </View>
            <View style={s.specialBody}>
              <Text style={s.specialTitle}>{sp.title}</Text>
              <Text style={s.specialDetail}>{sp.detail}</Text>
              {sp.starts ? <Text style={s.specialStarts}>{sp.starts}</Text> : null}
            </View>
          </View>
        ))}
      </View>

      {/* Tickets & passes */}
      <View style={s.section}>
        <SectionHeader title="Tickets & Passes" />
        {PASSES.map(p => (
          <View key={p.name} style={[s.passCard, p.highlight && s.passHL]}>
            {p.highlight && (
              <View style={s.popularBadge}>
                <Text style={s.popularTxt}>MOST POPULAR</Text>
              </View>
            )}
            <View style={s.passTop}>
              <Text style={s.passName}>{p.name}</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[s.passPrice, p.highlight && { color: colors.accent }]}>{p.price}</Text>
                <Text style={s.passSub}>{p.sub}</Text>
              </View>
            </View>
            {p.features.map(f => (
              <Text key={f} style={s.passFeature}>✓  {f}</Text>
            ))}
            <TouchableOpacity style={[s.passBtn, p.highlight && s.passBtnHL]} onPress={() => open(p.url)}>
              <Text style={[s.passBtnTxt, p.highlight && { color: '#fff' }]}>
                {p.highlight ? 'GET SEASON PASS' : 'LEARN MORE'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Activities (accordion) */}
      {ACTIVITIES.map((group, gi) => (
        <View key={group.cat} style={s.section}>
          <TouchableOpacity
            style={s.actHeader}
            onPress={() => setActOpen(p => ({ ...p, [gi]: !p[gi] }))}
            activeOpacity={0.7}
          >
            <SectionHeader title={group.cat} />
            <Text style={s.actChevron}>{actOpen[gi] ? '▲' : '▼'}</Text>
          </TouchableOpacity>
          {actOpen[gi] && (
            <>
              <Card>
                {group.items.map((item, i) => (
                  <View key={item.name} style={[s.actRow, i < group.items.length - 1 && s.divider]}>
                    <Text style={s.actIcon}>{item.icon}</Text>
                    <View style={s.actInfo}>
                      <Text style={s.actName}>{item.name}</Text>
                      <Text style={s.actDetail}>{item.detail}</Text>
                    </View>
                    <Text style={s.chevron}>›</Text>
                  </View>
                ))}
              </Card>
              <OutlineButton label="View on Website" onPress={() => open(group.url)} style={{ marginTop: spacing.sm }} />
            </>
          )}
        </View>
      ))}

      {/* Lessons */}
      <View style={s.section}>
        <SectionHeader title="Lessons & Programs" subtitle="The Learning Center at Greek Peak" />
        <Card>
          {LESSONS.map((l, i) => (
            <View key={l.name} style={[s.lessonRow, i < LESSONS.length - 1 && s.divider]}>
              <View style={s.lessonInfo}>
                <Text style={s.lessonName}>{l.name}</Text>
                <Text style={s.lessonDetail}>{l.detail}</Text>
              </View>
              {l.badge ? (
                <View style={s.lessonBadge}>
                  <Text style={s.lessonBadgeTxt}>{l.badge}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </Card>
        <PrimaryButton
          label="Reserve a Lesson"
          onPress={() => open('https://www.greekpeak.net/ski-ride/ski-snowboard-lessons/')}
          style={{ marginTop: spacing.md }}
        />
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },

  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  quickBtn: {
    width: '47.5%', backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center', ...shadows.card,
    borderWidth: 1.5, borderColor: colors.border,
  },
  quickAccent: { backgroundColor: colors.accent, borderColor: colors.accent },
  quickIcon:   { fontSize: 28, marginBottom: 6 },
  quickLabel:  { fontSize: 12, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', letterSpacing: 0.2 },
  quickLabelW: { color: '#fff' },

  section: { marginBottom: spacing.lg },

  specialCard: {
    backgroundColor: colors.surface, borderRadius: radius.md,
    flexDirection: 'row', alignItems: 'stretch',
    marginBottom: spacing.sm, overflow: 'hidden', ...shadows.card,
  },
  specialDayBox: { backgroundColor: colors.accent, width: 52, alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  specialDayTxt: { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 0.5 },
  specialBody:   { flex: 1, padding: spacing.md },
  specialTitle:  { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  specialDetail: { fontSize: 12, color: colors.accent, fontWeight: '600', marginTop: 2 },
  specialStarts: { fontSize: 11, color: colors.textMuted, marginTop: 3 },

  passCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
    marginBottom: spacing.sm, ...shadows.card, borderWidth: 1, borderColor: colors.border,
  },
  passHL: { borderColor: colors.accent, borderWidth: 2 },
  popularBadge: { backgroundColor: colors.accent, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, marginBottom: spacing.sm },
  popularTxt:   { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  passTop:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.sm },
  passName:  { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  passPrice: { fontSize: 18, fontWeight: '800', color: colors.primary },
  passSub:   { fontSize: 11, color: colors.textMuted, textAlign: 'right' },
  passFeature: { fontSize: 13, color: colors.textSecondary, marginBottom: 4, lineHeight: 19 },
  passBtn:   {
    marginTop: spacing.md, borderWidth: 2, borderColor: colors.primary,
    paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center',
  },
  passBtnHL: { backgroundColor: colors.accent, borderColor: colors.accent },
  passBtnTxt: { fontSize: 12, fontWeight: '800', color: colors.primary, letterSpacing: 1 },

  actHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actChevron:{ fontSize: 10, color: colors.textMuted, marginBottom: spacing.md },
  actRow:    { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 12 },
  actIcon:   { fontSize: 22, width: 30, textAlign: 'center' },
  actInfo:   { flex: 1 },
  actName:   { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  actDetail: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  chevron:   { fontSize: 22, color: colors.textMuted },
  divider:   { borderBottomWidth: 0.5, borderBottomColor: colors.divider },

  lessonRow:    { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 10 },
  lessonInfo:   { flex: 1 },
  lessonName:   { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  lessonDetail: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  lessonBadge:  { backgroundColor: colors.highlight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  lessonBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#7a5200' },
});
