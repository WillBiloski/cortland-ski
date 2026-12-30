/**
 * Builds src/data/mountain.json and src/data/dem.json.
 *
 *   npm run build:mountain
 *
 * Trail and lift lines come from OpenStreetMap (ODbL, credited in the app).
 * Elevation comes from the USGS 3D Elevation Program (public domain).
 *
 * Trail names and ratings follow the resort's own conditions page. Where
 * OpenStreetMap uses a different name, `osm` lists the names to look for. The
 * pairings were checked against the resort's 2026-27 trail map.
 */
import { writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const BBOX = { south: 42.49, west: -76.16, north: 42.514, east: -76.12 };
const STEP = 0.0001; // degrees per elevation cell, about 11 m x 8 m

const g = 'green', b = 'blue', k = 'black', kk = 'double_black';

/**
 * name:     exactly as the conditions page spells it
 * osm:      OpenStreetMap names, when different
 * covers:   other rows on the conditions page that share this line, because no
 *           source says where one part ends and the next begins
 * label:    corrected spelling to show in the app
 * listed:   false when the trail is not on the conditions page
 */
const TRAILS = [
  { name: 'Alpha', level: g },
  { name: 'Castor', level: g },
  { name: 'Castor Connection', level: g },
  { name: 'Castor Lower', label: 'Lower Castor', level: g, osm: ['Lower Castor'] },
  { name: 'Crisaen Way', level: g, osm: ['Crisean Way'] },
  { name: 'East Alpha', level: g },
  { name: 'East Meadow', level: g },
  { name: 'Epicurus Way', level: g },
  { name: 'Karyatis Way', level: g },
  { name: 'Lambi', level: g },
  { name: 'Ligo', level: g },
  { name: 'Lower Arcadian Gate', level: g },
  { name: 'Lower Pollux', level: g },
  { name: 'Lower Poseidon', level: g },
  { name: 'Marathon', level: g },
  { name: 'Meadow', level: g },
  { name: 'Platonic', level: g, covers: ['Platonic Lower'] },
  { name: 'Upper Mars Hill', level: g },
  { name: 'Upper Poseidon', level: g, osm: ['Poseidon'] },
  { name: 'Zephyr', level: g },
  { name: "Cristy's Run", level: b },
  { name: 'Elysian Fields', level: b },
  { name: 'Keres', level: b, glade: true },
  { name: 'Lower Atlas', level: b },
  { name: 'Lower Electra', level: b },
  { name: 'Lower Thanatos', level: b, osm: ['Lower Thanatos Glade'], glade: true },
  { name: 'Lower Zeus', level: b, osm: ['Lower Zerus'] },
  { name: 'Mars Hill', level: b },
  { name: 'Mars Hill Connection', level: b },
  { name: 'Medusa', level: b, glade: true },
  { name: 'Stoic', level: b },
  { name: 'Thantos', label: 'Thanatos', level: b, osm: ['Thanatos'], glade: true },
  { name: 'Trojan', level: b },
  { name: 'Upper Arcadian Gate', level: b },
  { name: 'Upper Pollux', level: b },
  { name: "Aesop's Glade", level: k, glade: true },
  { name: "Al's Way", level: k, osm: ['Alcmene'], covers: ["Al's Way Lower"] },
  { name: 'Alsos Glade', level: k, glade: true },
  { name: 'Arethusa Way', level: k },
  { name: 'Atlas', level: k },
  { name: 'Down & Dirty', level: k, osm: ["Down n' Dirty"], glade: true },
  { name: 'Electra', level: k },
  { name: 'Iliad', level: k },
  { name: 'Khione', level: k, glade: true },
  { name: 'Middle Pollux', level: k },
  { name: 'Odyssey', level: k },
  { name: 'Trident', level: k, covers: ['Trident Lower'], glade: true },
  { name: "Wendy's Way", level: k },
  { name: 'Zeus', level: k },
  { name: 'Hercules', level: kk },
  { name: 'Labyrinth Glade', level: kk, glade: true },
  { name: 'Nemesis', level: kk, glade: true },
  { name: 'Olympian', level: kk },
  { name: 'Spartan', level: kk, glade: true },
  // Skiable lines the conditions page does not report on.
  { name: 'Freebird', level: b, listed: false },
  { name: 'Lower Freebird', level: k, listed: false },
  { name: 'Pipe Cutter', level: b, listed: false },
];

const LIFTS = [
  { name: 'Visions', label: 'Visions Express', osm: 'Lift 1A - Visions Express' },
  { name: 'Lift 1', osm: 'Lift 1' },
  { name: 'Lift 2', osm: 'Lift 2' },
  { name: 'Lift 3', osm: 'Lift 3' },
  { name: 'Lift 4', osm: 'Lift 4' },
  { name: 'Lift 5', osm: 'Lift 5' },
  { name: 'Boardwalk', osm: 'Boardwalk' },
  { name: 'Magic Carpet', osm: 'Magic Carpet' },
];

const PLACES = [
  { name: 'Main Lodge', kind: 'lodge', at: [42.50851, -76.14494] },
  { name: 'A-Frame', kind: 'lodge', at: [42.5069, -76.14518] },
  { name: 'Adventure Center', kind: 'tubing', at: [42.50957, -76.15144] },
  { name: 'Hope Lake Lodge', kind: 'hotel', at: [42.51234, -76.14771] },
];

const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-');
const round = (n, p) => Number(n.toFixed(p));

async function osm() {
  const box = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  const query = `[out:json][timeout:60];(way["piste:type"](${box});way["aerialway"](${box}););out tags geom;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'cortland-ski-build/1.0' },
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`Overpass returned ${res.status}`);
  return (await res.json()).elements;
}

async function elevation() {
  const cols = Math.round((BBOX.east - BBOX.west) / STEP);
  const rows = Math.round((BBOX.north - BBOX.south) / STEP);
  const url = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'
    + new URLSearchParams({
      bbox: [BBOX.west, BBOX.south, BBOX.east, BBOX.north].join(','),
      bboxSR: '4326', imageSR: '4326',
      size: `${cols},${rows}`, // square pixels, or the server stretches the box
      format: 'bsq', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', f: 'image',
    });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`USGS returned ${res.status}`);
  const raw = Buffer.from(await res.arrayBuffer());
  if (raw.length < cols * rows * 4) throw new Error('USGS returned a short grid');
  const cells = new Int16Array(cols * rows);
  for (let i = 0; i < cells.length; i++) {
    const m = raw.readFloatLE(i * 4);
    if (!(m > 200 && m < 900)) throw new Error(`Implausible elevation ${m} at cell ${i}`);
    cells[i] = Math.round(m * 10);
  }
  return { cols, rows, cells };
}

const { cols, rows, cells } = await elevation();
function heightAt([lat, lon]) {
  const y = Math.min(rows - 1.001, Math.max(0, (BBOX.north - lat) / STEP - 0.5));
  const x = Math.min(cols - 1.001, Math.max(0, (lon - BBOX.west) / STEP - 0.5));
  const r = Math.floor(y), c = Math.floor(x), dy = y - r, dx = x - c;
  const at = (i, j) => cells[i * cols + j] / 10;
  return (at(r, c) * (1 - dx) + at(r, c + 1) * dx) * (1 - dy)
    + (at(r + 1, c) * (1 - dx) + at(r + 1, c + 1) * dx) * dy;
}
const metres = (p, q) => Math.hypot(
  (p[0] - q[0]) * 111_132,
  (p[1] - q[1]) * 111_320 * Math.cos((42.502 * Math.PI) / 180),
);
const lengthOf = line => line.slice(1).reduce((sum, p, i) => sum + metres(line[i], p), 0);

const elements = await osm();
const linesNamed = (names, test) => elements
  .filter(e => test(e.tags) && names.includes(e.tags.name))
  .map(e => e.geometry.map(p => [round(p.lat, 6), round(p.lon, 6)]));

const missing = [];
const trails = TRAILS.map(t => {
  const lines = linesNamed(t.osm ?? [t.name], tags => tags['piste:type'])
    .sort((p, q) => heightAt(q[0]) - heightAt(p[0]));
  if (!lines.length) { missing.push(t.name); return null; }
  for (const line of lines) {
    if (heightAt(line[0]) < heightAt(line.at(-1))) throw new Error(`${t.name} is drawn uphill`);
  }
  const length = lines.reduce((sum, l) => sum + lengthOf(l), 0);
  const drop = lines.reduce((sum, l) => sum + heightAt(l[0]) - heightAt(l.at(-1)), 0);
  return {
    id: slug(t.label ?? t.name),
    name: t.label ?? t.name,
    siteNames: t.listed === false ? [] : [t.name, ...(t.covers ?? [])],
    level: t.level,
    glade: t.glade ?? false,
    lengthM: Math.round(length),
    dropM: Math.round(drop),
    lines,
  };
}).filter(Boolean);

const lifts = LIFTS.map(l => {
  const [line] = linesNamed([l.osm], tags => tags.aerialway);
  if (!line) { missing.push(l.name); return null; }
  return {
    id: slug(l.label ?? l.name),
    name: l.label ?? l.name,
    siteName: l.name,
    lengthM: Math.round(lengthOf(line)),
    riseM: Math.round(heightAt(line.at(-1)) - heightAt(line[0])),
    line,
  };
}).filter(Boolean);

if (missing.length) throw new Error(`No line found for: ${missing.join(', ')}`);

await writeFile(path.join(OUT, 'mountain.json'), JSON.stringify({ trails, lifts, places: PLACES }));
await writeFile(path.join(OUT, 'dem.json'), JSON.stringify({
  north: BBOX.north, west: BBOX.west, step: STEP, rows, cols,
  decimetres: Buffer.from(cells.buffer).toString('base64'),
}));

const listed = trails.filter(t => t.siteNames.length);
console.log(`${trails.length} trail lines (${listed.length} cover ${listed.flatMap(t => t.siteNames).length} rows on the conditions page), ${lifts.length} lifts, ${rows}x${cols} elevation cells`);
