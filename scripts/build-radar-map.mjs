/**
 * Draws the outlines under the radar: src/features/radar/basemap.json.
 *
 *   npm run build:radar-map [folder of the downloaded files]
 *
 * States, provinces and lakes: Natural Earth (public domain).
 * Counties: US Census Bureau, through the us-atlas package (public domain).
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const FILES = {
  'ne_10m_admin_1_states_provinces_lakes.geojson': EARTH,
  'ne_10m_lakes.geojson': EARTH,
  'ne_10m_lakes_north_america.geojson': EARTH,
  'counties.json': 'https://cdn.jsdelivr.net/npm/us-atlas@3/counties-10m.json',
};

// Greek Peak is in the middle of every map. Also written in src/features/radar/frames.ts. Keep them the same.
const CENTER = [42.5082, -76.1452];
const W = 1000;
const H = 1200;
const RANGES = { near: 90, region: 300, wide: 900 }; // miles across

const R = 6_378_137;
const mercator = (lat, lon) => [(lon * Math.PI * R) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
const [CX, CY] = mercator(...CENTER);

const folder = process.argv[2];
async function load(name) {
  if (folder) return JSON.parse(await readFile(path.join(folder, name), 'utf8'));
  const url = FILES[name].endsWith('/') ? FILES[name] + name : FILES[name];
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

const rings = g => (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []);

/** TopoJSON shares borders between shapes. This puts each county's rings back together. */
function counties(topo) {
  const { scale, translate } = topo.transform;
  const arcs = topo.arcs.map(arc => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
  });
  const ring = ids => ids.flatMap((id, i) => {
    const line = id < 0 ? [...arcs[~id]].reverse() : arcs[id];
    return i ? line.slice(1) : line;
  });
  return topo.objects.counties.geometries.flatMap(g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []).flat().map(ring));
}

/** Cuts a shape to the picture, with a little left over so the cut edge doesn't show. */
function clip(points) {
  const edges = [[0, -20, 1], [0, W + 20, -1], [1, -20, 1], [1, H + 20, -1]];
  let out = points;
  for (const [axis, at, side] of edges) {
    const input = out;
    out = [];
    const inside = p => (p[axis] - at) * side >= 0;
    input.forEach((b, i) => {
      const a = input[(i + input.length - 1) % input.length];
      if (inside(a) !== inside(b)) {
        const f = (at - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      if (inside(b)) out.push(b);
    });
  }
  return out;
}

/** Drops points that don't change the shape by more than about half a pixel (Douglas and Peucker). */
function simplify(points, tolerance) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a], [bx, by] = points[b];
    const len = Math.hypot(bx - ax, by - ay);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i];
      const d = len ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len : Math.hypot(x - ax, y - ay);
      if (d > far) { far = d; at = i; }
    }
    if (far > tolerance) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

function draw(shapes, metres, { tolerance = 0.6, smallest = 6 } = {}) {
  let out = '';
  for (const ring of shapes) {
    const flat = clip(ring.map(([lon, lat]) => {
      const [x, y] = mercator(lat, lon);
      return [(x - CX) / metres + W / 2, (CY - y) / metres + H / 2];
    }));
    if (flat.length < 3) continue;
    const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
    if (Math.max(...xs) - Math.min(...xs) < smallest && Math.max(...ys) - Math.min(...ys) < smallest) continue;
    // Start at the point farthest from the first one, so a closed ring has two ends to work between.
    const far = flat.reduce((best, p, i) => (Math.hypot(p[0] - flat[0][0], p[1] - flat[0][1]) > Math.hypot(flat[best][0] - flat[0][0], flat[best][1] - flat[0][1]) ? i : best), 0);
    const thin = [...simplify(flat.slice(0, far + 1), tolerance), ...simplify([...flat.slice(far), flat[0]], tolerance).slice(1, -1)];
    if (thin.length < 3) continue;
    let [px, py] = [0, 0];
    thin.forEach(([x, y], i) => {
      const [rx, ry] = [Math.round(x), Math.round(y)];
      if (i && rx === px && ry === py) return;
      out += i ? `l${rx - px} ${ry - py}` : `M${rx} ${ry}`;
      [px, py] = [rx, ry];
    });
    out += 'z';
  }
  return out;
}

const names = Object.keys(FILES);
const [land, lakes, moreLakes, atlas] = await Promise.all(names.map(load));
const ground = land.features.filter(f => ['USA', 'CAN'].includes(f.properties.adm0_a3)).flatMap(f => rings(f.geometry));
const water = [...lakes.features, ...moreLakes.features].filter(f => f.geometry).flatMap(f => rings(f.geometry));
const borders = counties(atlas);

const out = {};
for (const [name, miles] of Object.entries(RANGES)) {
  const metres = (miles * 1609.344) / Math.cos((CENTER[0] * Math.PI) / 180) / W;
  out[name] = {
    land: draw(ground, metres),
    counties: name === 'wide' ? '' : draw(borders, metres),
    lakes: draw(water, metres, { smallest: 10 }),
  };
  console.log(name, Object.entries(out[name]).map(([k, v]) => `${k} ${(v.length / 1024).toFixed(0)} KB`).join(', '));
}
await writeFile(path.join(ROOT, 'src/features/radar/basemap.json'), JSON.stringify(out) + '\n');
