/**
 * Draws assets/terrain.png: the mountain in winter, seen from above.
 *
 *   npm run build:terrain
 *
 * The app shows it under the trails when there's no signal for satellite
 * pictures, and behind the day's runs on share cards.
 *
 * Shape of the ground: USGS 3D Elevation Program (public domain).
 * Trees: USDA Forest Service, NLCD Tree Canopy Cover (public domain).
 * Water, roads, buildings and runs: OpenStreetMap (ODbL, credited in the app).
 */
import { writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Also written in src/features/mountain/terrain.ts. Keep them the same.
const BOX = { south: 42.4835, west: -76.1665, north: 42.5215, east: -76.1105 };
const W = 1500;
const LON_M = 111_320 * Math.cos((42.5025 * Math.PI) / 180);
const LAT_M = 111_132;
const M = ((BOX.east - BOX.west) * LON_M) / W; // metres per pixel
const H = Math.round(((BOX.north - BOX.south) * LAT_M) / M);

const xy = p => [((p.lon - BOX.west) * LON_M) / M, ((BOX.north - p.lat) * LAT_M) / M];

/** These public servers are often briefly busy, so try a few times. */
async function download(url, options) {
  for (let tries = 1; ; tries++) {
    const res = await fetch(url, options);
    if (res.ok) return res;
    if (tries === 4 || res.status < 500 && res.status !== 429) throw new Error(`${new URL(url).host} returned ${res.status}`);
    await new Promise(r => setTimeout(r, tries * 5000));
  }
}

/** Downloads a grid covering the box, and returns a function that reads it smoothly at any pixel. */
async function grid(service, step, bytes, read, options) {
  const cols = Math.round((BOX.east - BOX.west) / step);
  const rows = Math.round((BOX.north - BOX.south) / step);
  const res = await download(`${service}/exportImage?` + new URLSearchParams({
    bbox: [BOX.west, BOX.south, BOX.east, BOX.north].join(','), bboxSR: '4326', imageSR: '4326',
    size: `${cols},${rows}`, format: 'bsq', interpolation: 'RSP_BilinearInterpolation', f: 'image', ...options,
  }));
  const raw = Buffer.from(await res.arrayBuffer());
  if (raw.length < cols * rows * bytes) throw new Error(`${new URL(service).host} returned a short grid`);
  const at = (r, c) => read(raw, (Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))) * bytes);
  return (px, py) => {
    const c = (px / W) * cols - 0.5, r = (py / H) * rows - 0.5;
    const c0 = Math.floor(c), r0 = Math.floor(r), dc = c - c0, dr = r - r0;
    return (at(r0, c0) * (1 - dc) + at(r0, c0 + 1) * dc) * (1 - dr) + (at(r0 + 1, c0) * (1 - dc) + at(r0 + 1, c0 + 1) * dc) * dr;
  };
}

async function features() {
  const box = `${BOX.south},${BOX.west},${BOX.north},${BOX.east}`;
  const query = `[out:json][timeout:90];(way["highway"](${box});way["building"](${box});way["natural"="water"](${box});`
    + `way["amenity"="parking"](${box});way["waterway"="stream"](${box});way["piste:type"](${box}););out tags geom;`;
  const res = await download('https://overpass-api.de/api/interpreter', {
    method: 'POST', headers: { 'User-Agent': 'cortland-ski-build/1.0' }, body: new URLSearchParams({ data: query }),
  });
  return (await res.json()).elements.map(e => ({ tags: e.tags, pts: e.geometry.map(xy) }));
}

/** How much of each pixel a set of shapes covers, 0 to 1, with soft edges. */
function area(shapes) {
  const out = new Float32Array(W * H);
  const SUB = 3;
  for (const pts of shapes) {
    const ys = pts.map(p => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      for (let s = 0; s < SUB; s++) {
        const sy = y + (s + 0.5) / SUB;
        const xs = [];
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[j];
          if ((ay > sy) !== (by > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = Math.max(0, xs[k]), b = Math.min(W, xs[k + 1]);
          for (let x = Math.floor(a); x < b; x++) out[y * W + x] += (Math.min(b, x + 1) - Math.max(a, x)) / SUB;
        }
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i]);
  return out;
}

/** The same for lines of a width in metres. */
function lines(shapes, metres, soft = 1) {
  const out = new Float32Array(W * H);
  const r = Math.max(0.6, metres / M / 2);
  for (const pts of shapes) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1, pad = r + soft;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - pad)); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by) + pad)); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - pad)); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx) + pad)); x++) {
          const t = Math.min(1, Math.max(0, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / len2));
          const d = Math.hypot(ax + t * dx - x - 0.5, ay + t * dy - y - 0.5);
          const v = Math.min(1, Math.max(0, (r + soft / 2 - d) / soft));
          if (v > out[y * W + x]) out[y * W + x] = v;
        }
      }
    }
  }
  return out;
}

const height = await grid('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer',
  0.0001, 4, (b, i) => b.readFloatLE(i), { pixelType: 'F32' });
// Percent of the ground under trees, in 30 metre squares.
const trees = await grid('https://imagery.geoplatform.gov/iipp/rest/services/Vegetation/USFS_EDW_NLCD_TCC_CONUS/ImageServer',
  0.0003, 1, (b, i) => (b[i] > 100 ? 0 : b[i]), { pixelType: 'U8' });
const all = await features();
const pick = test => all.filter(f => test(f.tags)).map(f => f.pts);
const water = area(pick(t => t.natural === 'water'));
const parking = area(pick(t => t.amenity === 'parking'));
const buildings = area(pick(t => t.building));
const glade = t => /glade/i.test(t.name ?? '') || t['piste:grooming'] === 'backcountry';
const runs = lines(pick(t => t['piste:type'] === 'downhill' && t.area !== 'yes' && !glade(t)), 30, 5);
const roads = lines(pick(t => /^(secondary|tertiary|unclassified|residential)$/.test(t.highway ?? '')), 9);
const lanes = lines(pick(t => t.highway === 'service'), 5);
const streams = lines(pick(t => t.waterway === 'stream'), 3);

const SNOW = [244, 247, 250], WOOD = [166, 186, 182], WATER = [158, 190, 214], ROAD = [120, 131, 143];
const LOT = [206, 212, 219], BUILDING = [92, 104, 118], CONTOUR = [96, 118, 136];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const rgb = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x, px = x + 0.5, py = y + 0.5;
    const h = height(px, py);
    const gx = (height(px + 2, py) - height(px - 2, py)) / (4 * M), gy = (height(px, py + 2) - height(px, py - 2)) / (4 * M);
    // Light from the northwest, as maps have always been drawn, with the relief stretched to show.
    const k = 2.2, n = Math.hypot(gx * k, gy * k, 1);
    const light = (gx * k * 0.5 + gy * k * 0.5 + 0.707) / n / 0.707;

    const cover = Math.min(1, Math.max(0, (trees(px, py) - 25) / 45));
    let c = mix(SNOW, WOOD, cover * (1 - runs[i]) * (1 - parking[i]));
    c = mix(c, LOT, parking[i]);
    c = c.map(v => v * (0.55 + 0.45 * Math.min(1.12, light)));
    // Contour lines every 10 metres, heavier every 50.
    const slope = Math.hypot(gx, gy) * M;
    for (const [every, strong] of [[10, 0.16], [50, 0.34]]) {
      const d = Math.abs(((h / every + 0.5) % 1) - 0.5) * every;
      c = mix(c, CONTOUR, strong * Math.min(1, Math.max(0, 1.1 - d / Math.max(slope, 0.02))));
    }
    c = mix(c, WATER, Math.max(water[i], streams[i] * 0.7));
    c = mix(c, ROAD, Math.max(roads[i] * 0.8, lanes[i] * 0.45));
    c = mix(c, BUILDING, buildings[i]);
    // Fewer shades make a much smaller file, and nobody can see the difference.
    c.forEach((v, j) => { rgb[y * (W * 3 + 1) + 1 + x * 3 + j] = Math.min(255, Math.max(0, Math.round(v / 3) * 3)); });
  }
}

/** PNG rows predict from the pixel above or to the left, whichever leaves less to store. */
function filtered(raw) {
  const row = W * 3 + 1, out = Buffer.alloc(raw.length);
  for (let y = 0; y < H; y++) {
    const at = (x, up) => (x < 0 || y - up < 0 ? 0 : raw[(y - up) * row + 1 + x]);
    let best = null, least = Infinity;
    for (const type of [1, 2, 4]) {
      const line = Buffer.alloc(row);
      line[0] = type;
      let sum = 0;
      for (let x = 0; x < W * 3; x++) {
        const a = at(x - 3, 0), b = at(x, 1), c = x < 3 ? 0 : at(x - 3, 1);
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        const guess = type === 1 ? a : type === 2 ? b : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        const v = (raw[y * row + 1 + x] - guess) & 255;
        line[1 + x] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) { least = sum; best = line; }
    }
    best.copy(out, y * row);
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
const head = Buffer.alloc(13);
head.writeUInt32BE(W, 0);
head.writeUInt32BE(H, 4);
head.set([8, 2, 0, 0, 0], 8);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(filtered(rgb), { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]);
await writeFile(path.join(ROOT, 'assets/terrain.png'), png);
console.log(`Wrote assets/terrain.png, ${W} x ${H}, ${M.toFixed(2)} m per pixel, ${Math.round(png.length / 1024)} KB`);
