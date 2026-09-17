import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, RefreshControl,
} from 'react-native';
import { colors, spacing, radius, shadows } from '../theme';
import { DifficultyBadge, StatusPill, SectionHeader, Card } from '../components';
import { useConditions } from '../hooks/useConditions';
import { SURFACE_KEY, DIFFICULTY } from '../data/trailData';

const FILTERS = ['All', 'Open', 'Groomed', 'Night'];
const SORTS = [
  { key: 'difficulty',      label: 'Difficulty ↑' },
  { key: 'difficulty_desc', label: 'Difficulty ↓' },
  { key: 'name',            label: 'Name A–Z'    },
  { key: 'status',          label: 'Open First'  },
];

const DIFF_LABEL = {
  [DIFFICULTY.GREEN]:        'Beginner',
  [DIFFICULTY.BLUE]:         'Intermediate',
  [DIFFICULTY.BLACK]:        'Expert',
  [DIFFICULTY.DOUBLE_BLACK]: 'Adv. Expert',
};
const DIFF_ORDER = [DIFFICULTY.GREEN, DIFFICULTY.BLUE, DIFFICULTY.BLACK, DIFFICULTY.DOUBLE_BLACK];
const DIFF_NUM   = { green: 0, blue: 1, black: 2, double_black: 3 };

// ── Compact stat box — text shrinks to fit, never wraps ───────────────────────
function StatBox({ label, value, accent }) {
  return (
    <View style={sb.wrap}>
      <Text
        style={[sb.value, accent && { color: colors.accent }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {value}
      </Text>
      <Text
        style={sb.label}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {label}
      </Text>
    </View>
  );
}
const sb = StyleSheet.create({
  wrap:  {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.md, padding: spacing.sm,
    alignItems: 'center', justifyContent: 'center', minHeight: 60,
  },
  value: { fontSize: 18, fontWeight: '800', color: '#fff', textAlign: 'center' },
  label: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.6)',
           marginTop: 3, letterSpacing: 0.5, textAlign: 'center' },
});

// ── Trail table (reusable) ────────────────────────────────────────────────────
function TrailTable({ trails, showDiff }) {
  return (
    <Card style={{ marginTop: 4 }}>
      {/* Header row */}
      <View style={[tt.row, tt.head]}>
        <Text style={[tt.colName, tt.hdr]}>TRAIL</Text>
        {showDiff && <Text style={[tt.colDiff, tt.hdr]}> </Text>}
        <Text style={[tt.colStat, tt.hdr]}>DAY</Text>
        <Text style={[tt.colStat, tt.hdr]}>NGT</Text>
        <Text style={[tt.colSurf, tt.hdr]}>SURFACE</Text>
      </View>
      {trails.map((t, i) => (
        <View key={t.name} style={[tt.row, i < trails.length - 1 && tt.div]}>
          <View style={tt.colName}>
            {t.groomed && <Text style={tt.broom}>🧹</Text>}
            <Text style={[tt.name, !t.dayOpen && tt.dimmed]} numberOfLines={1}>{t.name}</Text>
          </View>
          {showDiff && (
            <View style={tt.colDiff}><DifficultyBadge difficulty={t.difficulty} size={11} /></View>
          )}
          <Text style={[tt.colStat, t.dayOpen   ? tt.tick : tt.cross]}>{t.dayOpen   ? '✓' : '–'}</Text>
          <Text style={[tt.colStat, t.nightOpen ? tt.tick : tt.cross]}>{t.nightOpen ? '✓' : '–'}</Text>
          <Text style={tt.colSurf} numberOfLines={1}>{t.surface || '—'}</Text>
        </View>
      ))}
    </Card>
  );
}
const tt = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: spacing.md },
  head:    { backgroundColor: colors.surfaceAlt, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: 6 },
  hdr:     { fontSize: 9, fontWeight: '800', color: colors.textMuted, letterSpacing: 0.9, textAlign: 'center' },
  colName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, paddingRight: 4 },
  colDiff: { width: 22, alignItems: 'center' },
  colStat: { width: 28, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  colSurf: { width: 66, fontSize: 10, color: colors.textSecondary, textAlign: 'right' },
  name:    { fontSize: 13, color: colors.textPrimary, fontWeight: '500', flex: 1 },
  dimmed:  { color: colors.textMuted },
  broom:   { fontSize: 9 },
  tick:    { color: colors.open },
  cross:   { color: colors.textMuted },
  div:     { borderBottomWidth: 0.5, borderBottomColor: colors.divider },
});

export default function ConditionsScreen() {
  const {
    conditions, lifts, trails, stats, loading,
    serverOnline, liveTrails, lastFetched, alert, refetch,
  } = useConditions();

  const [filter,   setFilter]   = useState('All');
  const [sortKey,  setSortKey]  = useState('difficulty');
  const [showSort, setShowSort] = useState(false);
  const [expanded, setExpanded] = useState({
    green: true, blue: true, black: false, double_black: false,
  });

  const fetchedStr = lastFetched
    ? lastFetched.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  // Detect off-season from server flag OR from the conditions data
  const isOffSeason =
    conditions.season === 'closed' ||
    conditions.surface === 'Closed' ||
    conditions.snowDepthNatural === '0"' ||
    (!serverOnline && new Date().getMonth() >= 4 && new Date().getMonth() <= 9); // May–Oct offline

  function applyFilter(t) {
    if (filter === 'Open')    return t.dayOpen;
    if (filter === 'Groomed') return t.groomed && t.dayOpen;
    if (filter === 'Night')   return t.nightOpen;
    return true;
  }

  function applySort(arr) {
    const copy = [...arr];
    if (sortKey === 'difficulty')      copy.sort((a, b) => DIFF_NUM[a.difficulty] - DIFF_NUM[b.difficulty]);
    if (sortKey === 'difficulty_desc') copy.sort((a, b) => DIFF_NUM[b.difficulty] - DIFF_NUM[a.difficulty]);
    if (sortKey === 'name')            copy.sort((a, b) => a.name.localeCompare(b.name));
    if (sortKey === 'status')          copy.sort((a, b) => (b.dayOpen ? 1 : 0) - (a.dayOpen ? 1 : 0));
    return copy;
  }

  const useGroups = sortKey === 'difficulty' || sortKey === 'difficulty_desc';
  const allFiltered = applySort(trails.filter(applyFilter));
  const grouped     = DIFF_ORDER.reduce((acc, d) => {
    acc[d] = applySort(trails.filter(t => t.difficulty === d && applyFilter(t)));
    return acc;
  }, {});

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl
          refreshing={loading} onRefresh={refetch}
          colors={[colors.accent]} tintColor={colors.accent}
        />
      }
    >
      {/* ── Server status banner ── */}
      <TouchableOpacity
        style={[s.statusBanner, serverOnline ? s.bannerOn : s.bannerOff]}
        onPress={refetch}
        activeOpacity={0.7}
      >
        <View style={[s.statusDot, {
          backgroundColor: serverOnline && liveTrails ? '#4CAF50'
            : serverOnline ? '#FFA726' : '#90A4AE',
        }]} />
        <Text style={s.statusText} numberOfLines={1}>
          {serverOnline && liveTrails ? `🟢 Live · Updated ${fetchedStr || '—'}`
            : serverOnline ? '🟡 Server online · Snapshot trails'
            : '⚪ Offline · Start server for live data'}
        </Text>
        <Text style={s.refreshIco}>↻</Text>
      </TouchableOpacity>

      {/* ── Alert / season banner ── */}
      {(alert || isOffSeason) && (
        <View style={s.alertBanner}>
          <Text style={s.alertText}>
            ⚠️  {alert || 'Mountain closed for summer. Season opens late November.'}
          </Text>
        </View>
      )}

      {/* ── Snow report card ── */}
      <View style={s.snapCard}>
        <View style={s.snapHead}>
          <Text style={s.snapTitle}>SNOW REPORT</Text>
          <Text style={s.snapUpdated} numberOfLines={1}>
            {conditions.updatedAt || '—'}
          </Text>
        </View>

        {isOffSeason ? (
          /* ── Off-season — no fake snow numbers ── */
          <View style={s.offSeason}>
            <Text style={s.offIcon}>⛰️</Text>
            <Text style={s.offTitle}>Mountain Closed</Text>
            <Text style={s.offSub}>
              No snow on the ground.{'\n'}
              Opening expected late November.
            </Text>
            <View style={s.offStats}>
              <View style={s.offStat}>
                <Text style={s.offStatVal}>{conditions.daysOpen || '114'}</Text>
                <Text style={s.offStatLbl}>LAST SEASON DAYS</Text>
              </View>
              <View style={s.offDiv} />
              <View style={s.offStat}>
                <Text style={s.offStatVal}>Nov</Text>
                <Text style={s.offStatLbl}>OPENS</Text>
              </View>
              <View style={s.offDiv} />
              <View style={s.offStat}>
                <Text style={s.offStatVal}>Apr</Text>
                <Text style={s.offStatLbl}>CLOSES</Text>
              </View>
            </View>
          </View>
        ) : (
          /* ── In-season — live snow numbers ── */
          <>
            <View style={s.snapRow}>
              <StatBox label="NATURAL DEPTH" value={conditions.snowDepthNatural    || '—'} />
              <StatBox label="SNOWMAKING"    value={conditions.snowDepthSnowmaking || '—'} />
              <StatBox label="NEW 24HR"      value={conditions.newSnow24hr        || '0"'} />
            </View>
            <View style={[s.snapRow, { marginTop: spacing.sm }]}>
              <StatBox label="WEATHER"   value={conditions.weather  || '—'} />
              <StatBox label="SURFACE"   value={conditions.surface  || '—'} />
              <StatBox label="DAYS OPEN" value={String(conditions.daysOpen || '—')} accent />
            </View>
            {/* Totals row */}
            <View style={s.totals}>
              <View style={s.totalItem}>
                <Text style={s.totalVal}>{stats.openTrails}/{stats.totalTrails}</Text>
                <Text style={s.totalLbl}>TRAILS OPEN</Text>
              </View>
              <View style={s.totalDiv} />
              <View style={s.totalItem}>
                <Text style={s.totalVal}>{stats.groomedTrails}</Text>
                <Text style={s.totalLbl}>GROOMED</Text>
              </View>
              <View style={s.totalDiv} />
              <View style={s.totalItem}>
                <Text style={s.totalVal}>{stats.openLifts}/{stats.totalLifts}</Text>
                <Text style={s.totalLbl}>LIFTS OPEN</Text>
              </View>
            </View>
          </>
        )}
        <Text style={s.hotline}>Hotline: (800) 365-7669</Text>
      </View>

      {/* ── Lifts (skip off-season) ── */}
      {!isOffSeason && (
        <View style={s.section}>
          <SectionHeader
            title="Lift Status"
            subtitle={serverOnline ? `Live · ${fetchedStr}` : 'Snapshot data'}
          />
          <Card>
            {lifts.map((lift, i) => (
              <View key={lift.name} style={[s.liftRow, i < lifts.length - 1 && s.div]}>
                <View style={[s.liftDot, { backgroundColor: lift.dayOpen ? colors.open : colors.textMuted }]} />
                <Text style={s.liftName} numberOfLines={1}>{lift.name}</Text>
                {lift.dayOpen
                  ? <Text style={s.liftHours} numberOfLines={1}>{lift.hours || 'Open'}</Text>
                  : <StatusPill status="closed" />}
              </View>
            ))}
          </Card>
        </View>
      )}

      {/* ── Trail Status ── */}
      <View style={s.section}>
        <SectionHeader
          title="Trail Status"
          subtitle={
            isOffSeason    ? 'All trails closed · Off-season' :
            liveTrails     ? `Live · ${stats.openTrails}/${stats.totalTrails} open` :
            'Snapshot — start server for live data'
          }
        />

        {/* Filter + Sort */}
        <View style={s.controls}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={s.filterRow}>
              {FILTERS.map(f => (
                <TouchableOpacity
                  key={f}
                  style={[s.pill, filter === f && s.pillOn]}
                  onPress={() => setFilter(f)}
                >
                  <Text style={[s.pillTxt, filter === f && s.pillTxtOn]}>{f}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          <TouchableOpacity style={s.sortBtn} onPress={() => setShowSort(p => !p)}>
            <Text style={s.sortBtnTxt} numberOfLines={1}>
              ⇅ {SORTS.find(s => s.key === sortKey)?.label}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sort dropdown */}
        {showSort && (
          <Card style={{ marginBottom: spacing.sm }}>
            {SORTS.map((so, i) => (
              <TouchableOpacity
                key={so.key}
                style={[s.sortOpt, i < SORTS.length - 1 && s.div, sortKey === so.key && s.sortOptOn]}
                onPress={() => { setSortKey(so.key); setShowSort(false); }}
              >
                <Text style={[s.sortOptTxt, sortKey === so.key && s.sortOptTxtOn]}>
                  {sortKey === so.key ? '✓  ' : '    '}{so.label}
                </Text>
              </TouchableOpacity>
            ))}
          </Card>
        )}

        {/* Grouped or flat trail list */}
        {useGroups
          ? DIFF_ORDER.map(diff => {
              const group    = grouped[diff];
              if (!group?.length) return null;
              const openCnt  = group.filter(t => t.dayOpen).length;
              const exp      = expanded[diff];
              return (
                <View key={diff} style={s.diffBlock}>
                  <TouchableOpacity
                    style={s.diffHead}
                    onPress={() => setExpanded(p => ({ ...p, [diff]: !p[diff] }))}
                    activeOpacity={0.7}
                  >
                    <DifficultyBadge difficulty={diff} size={14} />
                    <Text style={s.diffLabel} numberOfLines={1}>{DIFF_LABEL[diff].toUpperCase()}</Text>
                    <View style={s.countBadge}>
                      <Text style={s.countTxt}>{openCnt}/{group.length} open</Text>
                    </View>
                    <Text style={s.chevron}>{exp ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {exp && <TrailTable trails={group} />}
                </View>
              );
            })
          : <TrailTable trails={allFiltered} showDiff />
        }
      </View>

      {/* ── Surface key ── */}
      <View style={s.section}>
        <SectionHeader title="Surface Key" />
        <Card style={{ padding: spacing.md }}>
          <View style={s.keyGrid}>
            {Object.entries(SURFACE_KEY).map(([abbr, full]) => (
              <Text key={abbr} style={s.keyItem} numberOfLines={1}>
                <Text style={s.keyAbbr}>{abbr}</Text>  {full}
              </Text>
            ))}
          </View>
        </Card>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },

  // Status banner
  statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, padding: 10, marginBottom: spacing.sm },
  bannerOn:  { backgroundColor: '#E8F5E9' },
  bannerOff: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  statusDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  statusText:{ flex: 1, fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  refreshIco:{ fontSize: 18, color: colors.textMuted },

  // Alert
  alertBanner: {
    backgroundColor: '#FFF3E0', borderRadius: radius.md, padding: spacing.md,
    marginBottom: spacing.sm, borderLeftWidth: 3, borderLeftColor: colors.limited,
  },
  alertText: { fontSize: 13, color: '#6D4C41', lineHeight: 19 },

  // Snow card
  snapCard: {
    backgroundColor: colors.primary, borderRadius: radius.lg,
    padding: spacing.lg, marginBottom: spacing.lg, ...shadows.header,
  },
  snapHead:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  snapTitle:   { color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 1.5 },
  snapUpdated: { color: 'rgba(255,255,255,0.5)', fontSize: 11, maxWidth: 140, textAlign: 'right' },
  snapRow:     { flexDirection: 'row', gap: spacing.sm },

  // Off-season display
  offSeason:  { alignItems: 'center', paddingVertical: spacing.sm },
  offIcon:    { fontSize: 36, marginBottom: spacing.sm },
  offTitle:   { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 4 },
  offSub:     { fontSize: 13, color: 'rgba(255,255,255,0.6)', textAlign: 'center', lineHeight: 19, marginBottom: spacing.lg },
  offStats:   { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', paddingTop: spacing.md, width: '100%' },
  offStat:    { flex: 1, alignItems: 'center' },
  offStatVal: { fontSize: 20, fontWeight: '800', color: '#fff' },
  offStatLbl: { fontSize: 9, color: 'rgba(255,255,255,0.5)', fontWeight: '700', letterSpacing: 0.5, marginTop: 2, textAlign: 'center' },
  offDiv:     { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },

  // In-season totals
  totals:    { flexDirection: 'row', marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)' },
  totalItem: { flex: 1, alignItems: 'center' },
  totalVal:  { fontSize: 18, fontWeight: '800', color: '#fff' },
  totalLbl:  { fontSize: 9, color: 'rgba(255,255,255,0.5)', marginTop: 2, fontWeight: '700', letterSpacing: 0.4 },
  totalDiv:  { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  hotline:   { color: 'rgba(255,255,255,0.35)', fontSize: 11, textAlign: 'center', marginTop: spacing.md },

  section: { marginBottom: spacing.md },
  div:     { borderBottomWidth: 0.5, borderBottomColor: colors.divider },

  liftRow:  { flexDirection: 'row', alignItems: 'center', padding: spacing.md, paddingHorizontal: spacing.lg, gap: 10 },
  liftDot:  { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  liftName: { flex: 1, fontSize: 14, color: colors.textPrimary, fontWeight: '500' },
  liftHours:{ fontSize: 12, color: colors.textSecondary, fontWeight: '600' },

  controls:  { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.sm },
  filterRow: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm },
  pill:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  pillOn:    { backgroundColor: colors.primary, borderColor: colors.primary },
  pillTxt:   { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  pillTxtOn: { color: '#fff' },
  sortBtn:   { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, flexShrink: 0, maxWidth: 120 },
  sortBtnTxt:{ fontSize: 11, fontWeight: '700', color: colors.textSecondary },

  sortOpt:      { padding: spacing.md },
  sortOptOn:    { backgroundColor: colors.surfaceAlt },
  sortOptTxt:   { fontSize: 14, color: colors.textPrimary },
  sortOptTxtOn: { fontWeight: '700', color: colors.primary },

  diffBlock: { marginBottom: spacing.sm },
  diffHead:  {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, padding: spacing.md,
    borderRadius: radius.md, ...shadows.card,
  },
  diffLabel:  { flex: 1, fontSize: 12, fontWeight: '800', color: colors.textPrimary, letterSpacing: 0.8 },
  countBadge: { backgroundColor: colors.surfaceAlt, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  countTxt:   { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  chevron:    { fontSize: 10, color: colors.textMuted },

  keyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  keyItem: { fontSize: 11, color: colors.textSecondary, width: '48%' },
  keyAbbr: { fontWeight: '700', color: colors.textPrimary },
});
