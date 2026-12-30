/** A winter picture of the mountain that comes with the app. Made by `npm run build:terrain`. */
export const TERRAIN: number = require('@/assets/terrain.png');

// Also written in scripts/build-terrain.mjs. Keep them the same.
export const TERRAIN_BOX = { south: 42.4835, west: -76.1665, north: 42.5215, east: -76.1105 };
export const TERRAIN_SIZE = { width: 1500, height: 1378 };

/** Where a place falls on the picture, in its own pixels. */
export function onTerrain(lat: number, lon: number): [x: number, y: number] {
  const { south, west, north, east } = TERRAIN_BOX;
  return [
    ((lon - west) / (east - west)) * TERRAIN_SIZE.width,
    ((north - lat) / (north - south)) * TERRAIN_SIZE.height,
  ];
}
