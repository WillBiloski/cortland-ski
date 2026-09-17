/**
 * MapScreen — Trail map + live precipitation radar
 *
 * Map:    react-native-maps (satellite base)
 * Radar:  RainViewer API (free, no key) — fetches the latest radar
 *         frame timestamps, then layers them as UrlTile overlays on the map.
 *         The radar tiles auto-refresh every 5 minutes.
 *
 * Trails: color-coded dots (green/blue/black/grey-closed), tap for detail card.
 * Modes:  Trails | Radar (toggle between views)
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator, Animated,
} from 'react-native';
import MapView, { Marker, Callout, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import { colors, spacing, radius, shadows } from '../theme';
import { DifficultyBadge } from '../components';
import { useConditions } from '../hooks/useConditions';
import { TRAIL_COORDS, FACILITIES, MOUNTAIN_REGION } from '../data/trailCoords';

// ── Difficulty dot colors ────────────────────────────────────────────────────
const DIFF_COLOR = {
  green:        colors.green,
  blue:         colors.blue,
  black:        '#1a1a1a',
  double_black: '#000000',
};

// ── Trail filter tabs ────────────────────────────────────────────────────────
const TRAIL_FILTERS = [
  { key: 'all',    label: 'All' },
  { key: 'open',   label: '✓ Open' },
  { key: 'green',  label: '● Easy' },
  { key: 'blue',   label: '■ Mid' },
  { key: 'black',  label: '◆ Hard' },
];

// ── Radar opacity slider steps ────────────────────────────────────────────────
const RADAR_OPACITIES = [0.3, 0.5, 0.7, 0.9];

// ── RainViewer free radar API ─────────────────────────────────────────────────
// Docs: https://www.rainviewer.com/api/weather-maps.html
// Returns PNG tiles at {host}/v2/radar/{time}/{size}/{z}/{x}/{y}/{color}/{options}.png
// No API key required. Color scheme 6 = rainbow, 8 = infra-red look
const RAINVIEWER_API = 'https://api.rainviewer.com/public/weather-maps.json';
const RADAR_COLOR    = 6;   // rainbow scheme
const RADAR_SIZE     = 512; // tile size

export default function MapScreen() {
  const { trails } = useConditions();
  const mapRef = useRef(null);

  // View mode: 'trails' | 'radar'
  const [mode,           setMode]           = useState('trails');
  const [trailFilter,    setTrailFilter]     = useState('all');
  const [selected,       setSelected]       = useState(null);
  const [showFacilities, setShowFacilities] = useState(true);

  // Radar state
  const [radarFrames,    setRadarFrames]    = useState([]);   // [{time, path}]
  const [radarFrameIdx,  setRadarFrameIdx]  = useState(0);    // which frame is showing
  const [radarOpacity,   setRadarOpacity]   = useState(0.7);
  const [radarLoading,   setRadarLoading]   = useState(false);
  const [radarError,     setRadarError]     = useState(null);
  const [radarAnimating, setRadarAnimating] = useState(false);
  const animTimerRef = useRef(null);

  // ── Fetch RainViewer frames ─────────────────────────────────────────────────
  const fetchRadar = useCallback(async () => {
    setRadarLoading(true);
    setRadarError(null);
    try {
      const res = await fetch(RAINVIEWER_API);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();

      // json.radar.past = array of {time, path} frames (oldest → newest)
      const frames = (json.radar?.past || []).slice(-6); // last 6 frames (~30min)
      if (!frames.length) throw new Error('No radar frames available');

      setRadarFrames(frames);
      setRadarFrameIdx(frames.length - 1); // show latest by default
    } catch (err) {
      setRadarError(err.message);
    } finally {
      setRadarLoading(false);
    }
  }, []);

  // Fetch on mount and every 5 minutes
  useEffect(() => {
    fetchRadar();
    const timer = setInterval(fetchRadar, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchRadar]);

  // ── Radar animation ──────────────────────────────────────────────────────────
  function toggleAnimation() {
    if (radarAnimating) {
      clearInterval(animTimerRef.current);
      setRadarAnimating(false);
      setRadarFrameIdx(radarFrames.length - 1);
    } else {
      setRadarAnimating(true);
      let idx = 0;
      animTimerRef.current = setInterval(() => {
        setRadarFrameIdx(i => {
          idx = (i + 1) % radarFrames.length;
          return idx;
        });
      }, 600);
    }
  }
  useEffect(() => () => clearInterval(animTimerRef.current), []);

  // Build radar tile URL for current frame
  const currentFrame = radarFrames[radarFrameIdx];
  const radarTileUrl = currentFrame
    ? `https://tilecache.rainviewer.com${currentFrame.path}/${RADAR_SIZE}/{z}/{x}/{y}/${RADAR_COLOR}/1_1.png`
    : null;

  // Format radar frame timestamp
  function formatFrameTime(frame) {
    if (!frame?.time) return '—';
    return new Date(frame.time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  // ── Trail filtering ──────────────────────────────────────────────────────────
  const visibleTrails = trails.filter(t => {
    if (!TRAIL_COORDS[t.name]) return false;
    if (trailFilter === 'open')  return t.dayOpen;
    if (trailFilter === 'green') return t.difficulty === 'green';
    if (trailFilter === 'blue')  return t.difficulty === 'blue';
    if (trailFilter === 'black') return t.difficulty === 'black' || t.difficulty === 'double_black';
    return true;
  });

  const openCount    = trails.filter(t => t.dayOpen).length;
  const closedCount  = trails.length - openCount;
  const groomedCount = trails.filter(t => t.groomed && t.dayOpen).length;

  // ── Map controls ─────────────────────────────────────────────────────────────
  function resetCamera() {
    mapRef.current?.animateToRegion(MOUNTAIN_REGION, 500);
    setSelected(null);
  }

  function focusTrail(trail) {
    const c = TRAIL_COORDS[trail.name];
    if (!c) return;
    setSelected(trail);
    mapRef.current?.animateToRegion({
      latitude: c.latitude, longitude: c.longitude,
      latitudeDelta: 0.005, longitudeDelta: 0.004,
    }, 400);
  }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={s.root}>

      {/* ── Mode toggle (Trails / Radar) ── */}
      <View style={s.modeBar}>
        <TouchableOpacity
          style={[s.modeBtn, mode === 'trails' && s.modeBtnActive]}
          onPress={() => setMode('trails')}
        >
          <Text style={[s.modeBtnTxt, mode === 'trails' && s.modeBtnTxtActive]}>🏔  Trails</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.modeBtn, mode === 'radar' && s.modeBtnActive]}
          onPress={() => setMode('radar')}
        >
          <Text style={[s.modeBtnTxt, mode === 'radar' && s.modeBtnTxtActive]}>🌧  Radar</Text>
        </TouchableOpacity>
      </View>

      {/* ── Map ── */}
      <MapView
        ref={mapRef}
        style={s.map}
        initialRegion={
          mode === 'radar'
            ? { latitude: 42.543, longitude: -76.12, latitudeDelta: 1.2, longitudeDelta: 1.0 }
            : MOUNTAIN_REGION
        }
        mapType="satellite"
        showsUserLocation
        showsCompass
        showsScale
      >
        {/* Precipitation radar tile overlay */}
        {mode === 'radar' && radarTileUrl && (
          <UrlTile
            urlTemplate={radarTileUrl}
            opacity={radarOpacity}
            tileSize={RADAR_SIZE}
            maximumZ={15}
            shouldReplaceMapContent={false}
          />
        )}

        {/* Trail markers (trails mode only) */}
        {mode === 'trails' && visibleTrails.map(trail => {
          const c         = TRAIL_COORDS[trail.name];
          if (!c) return null;
          const isSel     = selected?.name === trail.name;
          const dotColor  = trail.dayOpen ? DIFF_COLOR[trail.difficulty] : '#888';

          return (
            <Marker
              key={trail.name}
              coordinate={c}
              onPress={() => setSelected(isSel ? null : trail)}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              {/* Custom marker view — no image, pure JS shape */}
              <View style={[
                s.dot,
                { backgroundColor: dotColor },
                isSel && s.dotSelected,
                !trail.dayOpen && s.dotClosed,
              ]} />
              <Callout tooltip onPress={() => focusTrail(trail)}>
                <View style={s.callout}>
                  <View style={s.calloutRow}>
                    <DifficultyBadge difficulty={trail.difficulty} size={12} />
                    <Text style={s.calloutName} numberOfLines={1}>{trail.name}</Text>
                  </View>
                  <Text style={[s.calloutStatus, trail.dayOpen ? s.statusOpen : s.statusClosed]}>
                    {trail.dayOpen ? '✓ Open' : '✕ Closed'}
                    {trail.nightOpen ? ' · Night ✓' : ''}
                  </Text>
                  {trail.surface ? (
                    <Text style={s.calloutMeta}>{trail.surface}{trail.groomed ? ' · 🧹' : ''}</Text>
                  ) : null}
                </View>
              </Callout>
            </Marker>
          );
        })}

        {/* Facility markers */}
        {mode === 'trails' && showFacilities && FACILITIES.map(f => (
          <Marker
            key={f.name}
            coordinate={{ latitude: f.latitude, longitude: f.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
          >
            <View style={s.facilityPin}>
              <Text style={s.facilityIcon}>{f.icon}</Text>
            </View>
            <Callout tooltip>
              <View style={s.callout}>
                <Text style={s.calloutName}>{f.name}</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* ── TRAILS MODE UI ── */}
      {mode === 'trails' && (
        <>
          {/* Summary bar */}
          <View style={s.summaryBar}>
            <StatPill value={openCount}    label="Open"    color={colors.open} />
            <View style={s.sumDiv} />
            <StatPill value={closedCount}  label="Closed"  color={colors.textMuted} />
            <View style={s.sumDiv} />
            <StatPill value={groomedCount} label="Groomed" color={colors.highlight} />
            <TouchableOpacity style={s.resetBtn} onPress={resetCamera}>
              <Text style={s.resetTxt}>⌖ Reset</Text>
            </TouchableOpacity>
          </View>

          {/* Filter chips */}
          <ScrollView
            horizontal showsHorizontalScrollIndicator={false}
            style={s.chipBar} contentContainerStyle={s.chipBarContent}
          >
            {TRAIL_FILTERS.map(f => (
              <TouchableOpacity
                key={f.key}
                style={[s.chip, trailFilter === f.key && s.chipOn]}
                onPress={() => setTrailFilter(f.key)}
              >
                <Text style={[s.chipTxt, trailFilter === f.key && s.chipTxtOn]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[s.chip, showFacilities && s.chipOn]}
              onPress={() => setShowFacilities(p => !p)}
            >
              <Text style={[s.chipTxt, showFacilities && s.chipTxtOn]}>🏠 Lodge</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Selected trail detail card */}
          {selected && (
            <View style={s.detailCard}>
              <View style={s.detailTop}>
                <DifficultyBadge difficulty={selected.difficulty} size={16} />
                <Text style={s.detailName} numberOfLines={1}>{selected.name}</Text>
                <TouchableOpacity onPress={() => setSelected(null)} hitSlop={{top:8,bottom:8,left:8,right:8}}>
                  <Text style={s.detailX}>✕</Text>
                </TouchableOpacity>
              </View>
              <View style={s.detailGrid}>
                {[
                  { lbl: 'DAY',     val: selected.dayOpen   ? 'Open' : 'Closed', open: selected.dayOpen },
                  { lbl: 'NIGHT',   val: selected.nightOpen ? 'Open' : 'Closed', open: selected.nightOpen },
                  { lbl: 'SURFACE', val: selected.surface || '—', open: null },
                  { lbl: 'GROOMED', val: selected.groomed ? '🧹 Yes' : 'No',    open: null },
                ].map(item => (
                  <View key={item.lbl} style={s.detailCell}>
                    <Text style={s.detailLbl}>{item.lbl}</Text>
                    <Text style={[
                      s.detailVal,
                      item.open === true  && { color: colors.open },
                      item.open === false && { color: colors.textMuted },
                    ]} numberOfLines={1}>{item.val}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Legend */}
          <View style={s.legend}>
            {[
              { bg: colors.green, label: 'Easy' },
              { bg: colors.blue,  label: 'Mid'  },
              { bg: '#1a1a1a',    label: 'Hard' },
              { bg: '#888',       label: 'Closed' },
            ].map(l => (
              <View key={l.label} style={s.legendRow}>
                <View style={[s.legendDot, { backgroundColor: l.bg }]} />
                <Text style={s.legendTxt}>{l.label}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {/* ── RADAR MODE UI ── */}
      {mode === 'radar' && (
        <>
          {/* Radar header */}
          <View style={s.radarHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.radarTitle}>PRECIPITATION RADAR</Text>
              <Text style={s.radarSub}>
                {radarLoading ? 'Loading frames…'
                  : radarError ? `Error: ${radarError}`
                  : radarFrames.length
                    ? `Frame ${radarFrameIdx + 1}/${radarFrames.length} · ${formatFrameTime(currentFrame)}`
                    : 'No data'}
              </Text>
            </View>
            {radarLoading && <ActivityIndicator color={colors.highlight} size="small" />}
            <TouchableOpacity style={s.radarRefreshBtn} onPress={fetchRadar}>
              <Text style={s.radarRefreshTxt}>↻</Text>
            </TouchableOpacity>
          </View>

          {/* Radar controls */}
          {radarFrames.length > 0 && (
            <View style={s.radarControls}>
              {/* Frame scrubber */}
              <View style={s.scrubber}>
                {radarFrames.map((f, i) => (
                  <TouchableOpacity
                    key={f.time}
                    style={[s.scrubDot, i === radarFrameIdx && s.scrubDotActive]}
                    onPress={() => { setRadarAnimating(false); clearInterval(animTimerRef.current); setRadarFrameIdx(i); }}
                  >
                    <Text style={[s.scrubTime, i === radarFrameIdx && s.scrubTimeActive]}>
                      {formatFrameTime(f)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Animate + opacity controls */}
              <View style={s.radarActions}>
                <TouchableOpacity
                  style={[s.animBtn, radarAnimating && s.animBtnActive]}
                  onPress={toggleAnimation}
                >
                  <Text style={[s.animBtnTxt, radarAnimating && { color: '#fff' }]}>
                    {radarAnimating ? '⏸ Stop' : '▶ Animate'}
                  </Text>
                </TouchableOpacity>

                <View style={s.opacityRow}>
                  <Text style={s.opacityLbl}>Opacity</Text>
                  {RADAR_OPACITIES.map(op => (
                    <TouchableOpacity
                      key={op}
                      style={[s.opBtn, radarOpacity === op && s.opBtnActive]}
                      onPress={() => setRadarOpacity(op)}
                    >
                      <Text style={[s.opBtnTxt, radarOpacity === op && { color: '#fff' }]}>
                        {Math.round(op * 100)}%
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* Radar legend */}
          <View style={s.radarLegend}>
            <Text style={s.radarLegendTitle}>Intensity:</Text>
            {[
              { color: '#00d8ff', label: 'Light' },
              { color: '#00ff00', label: 'Mod' },
              { color: '#ffff00', label: 'Heavy' },
              { color: '#ff8800', label: 'Very heavy' },
              { color: '#ff0000', label: 'Extreme' },
            ].map(l => (
              <View key={l.label} style={s.radarLegendItem}>
                <View style={[s.radarLegendColor, { backgroundColor: l.color }]} />
                <Text style={s.radarLegendTxt}>{l.label}</Text>
              </View>
            ))}
            <Text style={s.radarAttrib}>RainViewer</Text>
          </View>

          {/* Center-on-mountain button */}
          <TouchableOpacity
            style={s.centerBtn}
            onPress={() => mapRef.current?.animateToRegion(
              { latitude: 42.543, longitude: -76.12, latitudeDelta: 1.2, longitudeDelta: 1.0 }, 500
            )}
          >
            <Text style={s.centerBtnTxt}>📍 Greek Peak</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

// ── Mini stat pill ────────────────────────────────────────────────────────────
function StatPill({ value, label, color }) {
  return (
    <View style={sp.wrap}>
      <Text style={[sp.val, { color }]}>{value}</Text>
      <Text style={sp.lbl}>{label}</Text>
    </View>
  );
}
const sp = StyleSheet.create({
  wrap: { alignItems: 'center', flex: 1 },
  val:  { fontSize: 18, fontWeight: '800' },
  lbl:  { fontSize: 9, color: 'rgba(255,255,255,0.55)', fontWeight: '700', letterSpacing: 0.4, marginTop: 1 },
});

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  map:  { flex: 1 },

  // Mode toggle
  modeBar: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    zIndex: 10,
  },
  modeBtn:        { flex: 1, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  modeBtnActive:  { backgroundColor: colors.accent },
  modeBtnTxt:     { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.6)' },
  modeBtnTxtActive:{ color: '#fff' },

  // Trail markers
  dot: {
    width: 13, height: 13, borderRadius: 7,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)',
  },
  dotSelected: { width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: '#fff' },
  dotClosed:   { opacity: 0.4 },

  facilityPin:  { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 10, padding: 2, borderWidth: 1, borderColor: '#ccc' },
  facilityIcon: { fontSize: 13 },

  // Callout bubble
  callout: {
    backgroundColor: '#fff', borderRadius: radius.md,
    padding: spacing.sm + 2, minWidth: 140, maxWidth: 200,
    ...shadows.header,
  },
  calloutRow:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  calloutName:   { fontSize: 13, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  calloutStatus: { fontSize: 12, fontWeight: '700' },
  statusOpen:    { color: colors.open },
  statusClosed:  { color: '#999' },
  calloutMeta:   { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

  // Summary bar (trails mode)
  summaryBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg, paddingVertical: 8, gap: spacing.sm,
  },
  sumDiv:   { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.15)' },
  resetBtn: { backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, marginLeft: 4 },
  resetTxt: { color: '#fff', fontSize: 11, fontWeight: '700' },

  // Filter chips
  chipBar:        { maxHeight: 46, backgroundColor: colors.surface, borderBottomWidth: 0.5, borderBottomColor: colors.divider },
  chipBarContent: { paddingHorizontal: spacing.md, paddingVertical: 8, gap: 8, flexDirection: 'row', alignItems: 'center' },
  chip:    { paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn:  { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTxt: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  chipTxtOn: { color: '#fff' },

  // Trail detail card
  detailCard: {
    position: 'absolute', bottom: 38, left: spacing.lg, right: spacing.lg,
    backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.md,
    ...shadows.header,
  },
  detailTop:  { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  detailName: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  detailX:    { fontSize: 16, color: colors.textMuted, paddingLeft: 6 },
  detailGrid: { flexDirection: 'row' },
  detailCell: { flex: 1, alignItems: 'center' },
  detailLbl:  { fontSize: 9, fontWeight: '800', color: colors.textMuted, letterSpacing: 0.8 },
  detailVal:  { fontSize: 12, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },

  // Trail legend
  legend: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)', paddingVertical: 6,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  legendTxt: { fontSize: 10, color: '#fff', fontWeight: '600' },

  // Radar header
  radarHeader: {
    backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: spacing.lg, paddingVertical: 10, gap: spacing.sm,
  },
  radarTitle: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1 },
  radarSub:   { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  radarRefreshBtn: { padding: 6 },
  radarRefreshTxt: { fontSize: 20, color: 'rgba(255,255,255,0.7)' },

  // Radar controls panel
  radarControls: {
    backgroundColor: 'rgba(0,0,0,0.82)',
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm,
  },
  scrubber: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  scrubDot: {
    flex: 1, alignItems: 'center', paddingVertical: 4,
    borderBottomWidth: 2, borderBottomColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 2,
  },
  scrubDotActive: { borderBottomColor: colors.accent },
  scrubTime:      { fontSize: 10, color: 'rgba(255,255,255,0.5)', fontWeight: '600' },
  scrubTimeActive:{ color: '#fff' },

  radarActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  animBtn: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'transparent',
  },
  animBtnActive:  { backgroundColor: colors.accent, borderColor: colors.accent },
  animBtnTxt:     { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },

  opacityRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end' },
  opacityLbl: { fontSize: 11, color: 'rgba(255,255,255,0.5)', fontWeight: '600' },
  opBtn:      { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  opBtnActive:{ backgroundColor: colors.accent, borderColor: colors.accent },
  opBtnTxt:   { fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },

  // Radar legend bar
  radarLegend: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(0,0,0,0.75)', paddingVertical: 6, paddingHorizontal: spacing.lg,
  },
  radarLegendTitle:  { fontSize: 10, color: 'rgba(255,255,255,0.6)', fontWeight: '700', marginRight: 2 },
  radarLegendItem:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  radarLegendColor:  { width: 10, height: 10, borderRadius: 2 },
  radarLegendTxt:    { fontSize: 9, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  radarAttrib:       { marginLeft: 'auto', fontSize: 9, color: 'rgba(255,255,255,0.35)' },

  // Center button (radar mode)
  centerBtn: {
    position: 'absolute', top: 80, right: spacing.lg,
    backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: radius.pill, ...shadows.card,
  },
  centerBtnTxt: { fontSize: 12, fontWeight: '700', color: '#fff' },
});
