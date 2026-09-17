import React from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, Linking,
} from 'react-native';
import { colors, spacing, radius, shadows } from '../theme';
import { SectionHeader, Card, PrimaryButton } from '../components';

/* ── Static resort data from greekpeak.net ── */
const CONTACT = [
  { lbl: 'Reservations',   val: '(800) 955-2754', icon: '📞', url: 'tel:8009552754' },
  { lbl: 'Snow Hotline',   val: '(800) 365-7669', icon: '❄️', url: 'tel:8003657669' },
  { lbl: 'Address',        val: '2000 NYS Rt. 392\nCortland, NY 13045', icon: '📍',
    url: 'https://maps.apple.com/?address=2000+NYS+Route+392,+Cortland,+NY+13045' },
  { lbl: 'Website',        val: 'greekpeak.net',   icon: '🌐', url: 'https://www.greekpeak.net' },
];

const HOURS = [
  { label: 'Lifts Open',        val: 'Mon–Fri 9:30 AM – 9:00 PM' },
  { label: '',                  val: 'Sat–Sun  9:00 AM – 9:00 PM' },
  { label: 'Night Skiing',      val: 'Until 9:00 PM daily' },
  { label: 'Ticket Window',     val: 'Opens 8:30 AM' },
  { label: 'Rental Center',     val: 'Opens 8:30 AM' },
  { label: 'Snow Tubing',       val: 'Check site for sessions' },
  { label: 'Ski Season',        val: 'Late November – Early April' },
];

const STATS = [
  ['Base Elevation', '1,148 ft'],   ['Summit', '2,100 ft'],
  ['Vertical Drop',  '952 ft'],     ['Terrain', '220 acres'],
  ['Total Trails',   '55'],          ['Aerial Lifts', '6'],
  ['Surface Lifts',  '2'],           ['Terrain Parks', '4'],
  ['Night Skiing',   '7 days/wk'],  ['Founded', '1958'],
  ['Snowmaking',     'Full cover'],  ['Ski Pass', 'Indy Pass'],
];

const DINING = [
  { name: 'Trax Pub & Grill',      detail: 'Slopeside bar & restaurant · Upper-floor deck · Year-round', season: 'Year-round' },
  { name: 'Taverna',                detail: 'Cafeteria style · Main lodge · Ski season only',              season: 'Winter' },
  { name: "Carver's Steakhouse",   detail: 'Full-service restaurant at Hope Lake Lodge · All meals',      season: 'Year-round' },
  { name: 'T-Bar',                  detail: 'Outdoor bar on the slopeside deck',                           season: 'Winter' },
  { name: 'Waffle Shack',           detail: 'Quick bites in the base area',                                season: 'Winter' },
];

const LODGING = [
  {
    name: 'Hope Lake Lodge',
    detail: '106-unit hotel directly across from the slopes · Waterpark access included · Spa & fitness center',
    highlight: true,
    url: 'https://www.greekpeak.net/',
    cta: 'Book: (800) 955-2754',
  },
  {
    name: 'Arcadia Village Townhomes',
    detail: 'Slope-side vacation condos & townhomes · List on VRBO / Airbnb',
    highlight: false,
    url: 'https://www.greekpeak.net/',
    cta: null,
  },
  {
    name: 'Nearby Cortland Hotels',
    detail: 'Best Western Finger Lakes Plus and several chains on Rt. 281 N, ~10 min drive',
    highlight: false,
    url: 'https://maps.apple.com/?q=hotels+near+Cortland+NY',
    cta: null,
  },
];

const SOCIAL = [
  { label: 'Facebook',   url: 'https://www.facebook.com/greekpeakresort' },
  { label: 'Instagram',  url: 'https://www.instagram.com/greekpeakresort/' },
  { label: 'Twitter/X',  url: 'https://twitter.com/GreekPeak' },
  { label: 'YouTube',    url: 'https://www.youtube.com/@greekpeakmountainresort' },
];

export default function InfoScreen() {
  const go = (url) => Linking.openURL(url);

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>

      {/* Resort hero */}
      <View style={s.hero}>
        <Text style={s.heroEye}>CENTRAL NEW YORK'S LARGEST SKI RESORT</Text>
        <Text style={s.heroName}>Greek Peak</Text>
        <Text style={s.heroSub}>Mountain Resort</Text>
        <Text style={s.heroTag}>
          Four seasons of mountain adventure in the Finger Lakes region,
          minutes from I-81 in Cortland County, NY.
        </Text>
        <View style={s.heroStats}>
          <View style={s.heroStat}><Text style={s.hsVal}>55</Text><Text style={s.hsLbl}>Trails</Text></View>
          <View style={s.hsDiv} />
          <View style={s.heroStat}><Text style={s.hsVal}>952'</Text><Text style={s.hsLbl}>Vertical</Text></View>
          <View style={s.hsDiv} />
          <View style={s.heroStat}><Text style={s.hsVal}>1958</Text><Text style={s.hsLbl}>Founded</Text></View>
        </View>
      </View>

      {/* Contact */}
      <View style={s.section}>
        <SectionHeader title="Contact & Directions" />
        <Card>
          {CONTACT.map((c, i) => (
            <TouchableOpacity
              key={c.lbl}
              style={[s.contactRow, i < CONTACT.length - 1 && s.divider]}
              onPress={() => go(c.url)}
              activeOpacity={0.7}
            >
              <Text style={s.cIcon}>{c.icon}</Text>
              <View style={s.cInfo}>
                <Text style={s.cLbl}>{c.lbl}</Text>
                <Text style={s.cVal}>{c.val}</Text>
              </View>
              <Text style={s.chevron}>›</Text>
            </TouchableOpacity>
          ))}
        </Card>
        <PrimaryButton
          label="Get Directions"
          onPress={() => go('https://maps.apple.com/?address=2000+NYS+Route+392,+Cortland,+NY+13045')}
          style={{ marginTop: spacing.md }}
        />
      </View>

      {/* Hours */}
      <View style={s.section}>
        <SectionHeader title="Hours of Operation" subtitle="Varies by conditions — check hotline" />
        <Card style={{ padding: spacing.lg }}>
          {HOURS.map((h, i) => (
            <View key={i} style={[s.hourRow, i < HOURS.length - 1 && s.divider]}>
              <Text style={s.hourLbl}>{h.label}</Text>
              <Text style={s.hourVal}>{h.val}</Text>
            </View>
          ))}
        </Card>
      </View>

      {/* Mountain stats grid */}
      <View style={s.section}>
        <SectionHeader title="Mountain Statistics" />
        <View style={s.statsGrid}>
          {STATS.map(([lbl, val]) => (
            <View key={lbl} style={s.statBox}>
              <Text style={s.statVal}>{val}</Text>
              <Text style={s.statLbl}>{lbl}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Dining */}
      <View style={s.section}>
        <SectionHeader title="Dining" />
        <Card>
          {DINING.map((d, i) => (
            <View key={d.name} style={[s.diningRow, i < DINING.length - 1 && s.divider]}>
              <View style={s.diningInfo}>
                <Text style={s.diningName}>{d.name}</Text>
                <Text style={s.diningDetail}>{d.detail}</Text>
              </View>
              <View style={[s.seasonBadge, d.season === 'Winter' && s.winterBadge]}>
                <Text style={[s.seasonTxt, d.season === 'Winter' && s.winterTxt]}>{d.season}</Text>
              </View>
            </View>
          ))}
        </Card>
      </View>

      {/* Lodging */}
      <View style={s.section}>
        <SectionHeader title="Where to Stay" />
        {LODGING.map(l => (
          <TouchableOpacity
            key={l.name}
            style={[s.lodgeCard, l.highlight && s.lodgeHL]}
            onPress={() => go(l.url)}
            activeOpacity={0.8}
          >
            {l.highlight && <View style={s.lodgeBar} />}
            <View style={{ flex: 1 }}>
              <Text style={[s.lodgeName, l.highlight && { color: colors.accent }]}>{l.name}</Text>
              <Text style={s.lodgeDetail}>{l.detail}</Text>
              {l.cta ? <Text style={s.lodgeCta}>{l.cta}</Text> : null}
            </View>
            <Text style={s.chevron}>›</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* About */}
      <View style={s.section}>
        <SectionHeader title="About Greek Peak" />
        <Card style={{ padding: spacing.lg }}>
          {[
            'Greek Peak was founded in 1958 by the Cortland Ski Club. Opening day was presided over by NY Governor W. Averell Harriman, who had previously helped develop Sun Valley in Idaho.',
            'Today it is Central New York\'s largest ski area: 55 trails, 6 aerial lifts, four terrain parks, a full Nordic center, and 7-night-a-week skiing. The resort is a member of the Indy Pass.',
            'The resort\'s snowmaking team were crowned 2024 champions in SAM Magazine\'s "I Am A Snowmaker" contest. Greek Peak is surrounded by ~7,000 acres of protected state forest land.',
            'Beyond skiing, the property includes Hope Lake Lodge, Cascades Indoor Waterpark (41,000 sq ft), Waterfalls Spa, an Adventure Center with mountain coaster and zip lines, and lift-served mountain biking.',
          ].map((para, i) => (
            <Text key={i} style={s.para}>{para}</Text>
          ))}
        </Card>
      </View>

      {/* Social */}
      <View style={s.section}>
        <SectionHeader title="Follow Greek Peak" />
        <View style={s.socialGrid}>
          {SOCIAL.map(soc => (
            <TouchableOpacity
              key={soc.label}
              style={s.socialBtn}
              onPress={() => go(soc.url)}
              activeOpacity={0.7}
            >
              <Text style={s.socialLbl}>{soc.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  divider: { borderBottomWidth: 0.5, borderBottomColor: colors.divider },

  hero: {
    backgroundColor: colors.primary, borderRadius: radius.lg,
    padding: spacing.xl, marginBottom: spacing.lg, ...shadows.header,
  },
  heroEye:  { color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: spacing.xs },
  heroName: { color: '#fff', fontSize: 38, fontWeight: '900', lineHeight: 42, letterSpacing: 0.5 },
  heroSub:  { color: colors.highlight, fontSize: 19, fontWeight: '700', letterSpacing: 0.5, marginBottom: spacing.md },
  heroTag:  { color: 'rgba(255,255,255,0.65)', fontSize: 13, lineHeight: 20, marginBottom: spacing.lg },
  heroStats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', paddingTop: spacing.md },
  heroStat:  { flex: 1, alignItems: 'center' },
  hsVal:     { fontSize: 20, fontWeight: '800', color: '#fff' },
  hsLbl:     { fontSize: 10, color: 'rgba(255,255,255,0.5)', fontWeight: '700', letterSpacing: 0.5, marginTop: 2 },
  hsDiv:     { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },

  section: { marginBottom: spacing.lg },

  contactRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 12 },
  cIcon: { fontSize: 22, width: 30, textAlign: 'center' },
  cInfo: { flex: 1 },
  cLbl:  { fontSize: 11, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 },
  cVal:  { fontSize: 14, color: colors.textPrimary, fontWeight: '500', marginTop: 1 },
  chevron: { fontSize: 22, color: colors.textMuted },

  hourRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, gap: 8 },
  hourLbl: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, flex: 1 },
  hourVal: { fontSize: 13, color: colors.textSecondary, textAlign: 'right', flex: 1.4 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statBox: {
    width: '30.5%', backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center', ...shadows.card,
  },
  statVal: { fontSize: 15, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  statLbl: { fontSize: 10, color: colors.textMuted, fontWeight: '600', marginTop: 2, textAlign: 'center', letterSpacing: 0.2 },

  diningRow:   { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 10 },
  diningInfo:  { flex: 1 },
  diningName:  { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  diningDetail:{ fontSize: 12, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  seasonBadge: { backgroundColor: colors.surfaceAlt, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  winterBadge: { backgroundColor: colors.nightOpenBg },
  seasonTxt:   { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  winterTxt:   { color: colors.nightOpen },

  lodgeCard: {
    backgroundColor: colors.surface, borderRadius: radius.md,
    flexDirection: 'row', alignItems: 'center',
    padding: spacing.md, marginBottom: spacing.sm, ...shadows.card,
    borderWidth: 1, borderColor: colors.border,
  },
  lodgeHL:     { borderColor: colors.accent, borderWidth: 1.5 },
  lodgeBar:    { width: 4, height: '100%', backgroundColor: colors.accent, borderRadius: 2, marginRight: spacing.sm },
  lodgeName:   { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  lodgeDetail: { fontSize: 12, color: colors.textSecondary, marginTop: 3, lineHeight: 17 },
  lodgeCta:    { fontSize: 12, color: colors.accent, fontWeight: '700', marginTop: 5 },

  para: { fontSize: 13, color: colors.textSecondary, lineHeight: 20, marginBottom: spacing.md },

  socialGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  socialBtn: {
    width: '47.5%', backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center',
    borderWidth: 1, borderColor: colors.border, ...shadows.card,
  },
  socialLbl: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
});
