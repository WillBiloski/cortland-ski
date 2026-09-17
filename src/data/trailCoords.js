/**
 * Approximate GPS coordinates for each Greek Peak trail
 * derived from the official trail map (greekpeak.net/trail-map).
 * Coordinates are center-points of each trail's run line.
 * Base area: 42.5415° N, 76.1199° W
 */

// Mountain bounding box for the map view
export const MOUNTAIN_REGION = {
  latitude:       42.5430,
  longitude:     -76.1210,
  latitudeDelta:  0.022,
  longitudeDelta: 0.018,
};

// Each trail: name must exactly match trailData.js
export const TRAIL_COORDS = {
  // ── Beginner (Green) ──────────────────────────────────────────
  'Alpha':               { latitude: 42.5408, longitude: -76.1172 },
  'Castor':              { latitude: 42.5422, longitude: -76.1165 },
  'Castor Connection':   { latitude: 42.5418, longitude: -76.1160 },
  'Castor Lower':        { latitude: 42.5410, longitude: -76.1163 },
  'Crisaen Way':         { latitude: 42.5435, longitude: -76.1230 },
  'East Alpha':          { latitude: 42.5406, longitude: -76.1168 },
  'East Meadow':         { latitude: 42.5412, longitude: -76.1178 },
  'Epicurus Way':        { latitude: 42.5440, longitude: -76.1200 },
  'Karyatis Way':        { latitude: 42.5438, longitude: -76.1215 },
  'Lambi':               { latitude: 42.5415, longitude: -76.1185 },
  'Ligo':                { latitude: 42.5416, longitude: -76.1190 },
  'Lower Arcadian Gate': { latitude: 42.5445, longitude: -76.1240 },
  'Lower Pollux':        { latitude: 42.5420, longitude: -76.1195 },
  'Lower Poseidon':      { latitude: 42.5413, longitude: -76.1205 },
  'Marathon':            { latitude: 42.5428, longitude: -76.1188 },
  'Meadow':              { latitude: 42.5425, longitude: -76.1182 },
  'Platonic':            { latitude: 42.5432, longitude: -76.1175 },
  'Platonic Lower':      { latitude: 42.5424, longitude: -76.1173 },
  'Upper Mars Hill':     { latitude: 42.5450, longitude: -76.1220 },
  'Upper Poseidon':      { latitude: 42.5448, longitude: -76.1210 },
  'Zephyr':              { latitude: 42.5442, longitude: -76.1225 },

  // ── Intermediate (Blue) ───────────────────────────────────────
  "Cristy's Run":        { latitude: 42.5436, longitude: -76.1170 },
  'Elysian Fields':      { latitude: 42.5430, longitude: -76.1168 },
  'Keres':               { latitude: 42.5446, longitude: -76.1235 },
  'Lower Atlas':         { latitude: 42.5420, longitude: -76.1215 },
  'Lower Electra':       { latitude: 42.5418, longitude: -76.1225 },
  'Lower Thanatos':      { latitude: 42.5422, longitude: -76.1220 },
  'Lower Zeus':          { latitude: 42.5426, longitude: -76.1208 },
  'Mars Hill':           { latitude: 42.5452, longitude: -76.1218 },
  'Mars Hill Connection':{ latitude: 42.5449, longitude: -76.1215 },
  'Medusa':              { latitude: 42.5444, longitude: -76.1205 },
  'Stoic':               { latitude: 42.5434, longitude: -76.1195 },
  'Thantos':             { latitude: 42.5440, longitude: -76.1230 },
  'Trojan':              { latitude: 42.5438, longitude: -76.1198 },
  'Upper Arcadian Gate': { latitude: 42.5455, longitude: -76.1245 },
  'Upper Pollux':        { latitude: 42.5450, longitude: -76.1200 },

  // ── Expert (Black) ────────────────────────────────────────────
  "Aesop's Glade":       { latitude: 42.5458, longitude: -76.1232 },
  'Alcmene':             { latitude: 42.5442, longitude: -76.1188 },
  'Alcmene Lower':       { latitude: 42.5435, longitude: -76.1185 },
  'Alsos Glade':         { latitude: 42.5460, longitude: -76.1240 },
  'Arethusa Way':        { latitude: 42.5456, longitude: -76.1228 },
  'Atlas':               { latitude: 42.5454, longitude: -76.1222 },
  'Down & Dirty':        { latitude: 42.5448, longitude: -76.1242 },
  'Electra':             { latitude: 42.5446, longitude: -76.1228 },
  'Iliad':               { latitude: 42.5440, longitude: -76.1192 },
  'Khione':              { latitude: 42.5462, longitude: -76.1248 },
  'Middle Pollux':       { latitude: 42.5445, longitude: -76.1202 },
  'Odyssey':             { latitude: 42.5444, longitude: -76.1195 },
  'Trident':             { latitude: 42.5452, longitude: -76.1210 },
  'Trident Lower':       { latitude: 42.5444, longitude: -76.1208 },
  "Wendy's Way":         { latitude: 42.5436, longitude: -76.1178 },
  'Zeus':                { latitude: 42.5450, longitude: -76.1212 },

  // ── Double Black Diamond ─────────────────────────────────────
  'Hercules':            { latitude: 42.5464, longitude: -76.1252 },
  'Labyrinth Glade':     { latitude: 42.5460, longitude: -76.1248 },
  'Nemesis':             { latitude: 42.5466, longitude: -76.1255 },
  'Olympian':            { latitude: 42.5462, longitude: -76.1250 },
  'Spartan':             { latitude: 42.5458, longitude: -76.1246 },
};

// Key facilities
export const FACILITIES = [
  { name: 'Base Lodge',       latitude: 42.5408, longitude: -76.1198, icon: '🏠' },
  { name: 'Hope Lake Lodge',  latitude: 42.5402, longitude: -76.1185, icon: '🏨' },
  { name: 'Ticket Window',    latitude: 42.5410, longitude: -76.1200, icon: '🎫' },
  { name: 'Rental Center',    latitude: 42.5411, longitude: -76.1202, icon: '⛷'  },
  { name: 'Visions Express',  latitude: 42.5420, longitude: -76.1190, icon: '🚡' },
  { name: 'Lift 3',           latitude: 42.5415, longitude: -76.1210, icon: '🚡' },
  { name: 'Lift 4',           latitude: 42.5440, longitude: -76.1215, icon: '🚡' },
];
