import type { Camera } from 'react-native-maps';
import { fromXY, toXY, type LatLon } from './geo';

/**
 * Maps open facing up the hill, with the lodges at the bottom, like the
 * resort's own trail map. This compass direction lines up best with the lifts
 * and buildings on the resort's 2026-27 picture.
 */
export const UPHILL = 204;

const RAD = Math.PI / 180;
const COS = Math.cos(UPHILL * RAD);
const SIN = Math.sin(UPHILL * RAD);
/** Apple's camera sees 30 degrees from top to bottom. */
const VIEW = 2 * Math.tan(15 * RAD);

/** A map facing uphill. `scale` is metres to a point on the screen. */
export function facingUphill([latitude, longitude]: LatLon, scale: number, height: number): Camera {
  return {
    center: { latitude, longitude },
    heading: UPHILL,
    pitch: 0,
    altitude: (scale * height) / VIEW, // for Apple's maps
    zoom: Math.log2((156_543.03 * Math.cos(latitude * RAD)) / scale), // for Google's
  };
}

/** The same, just close enough to fit all of these. `margin` is the share of the screen to leave free. */
export function fitUphill(points: readonly LatLon[], { width, height }: { width: number; height: number }, margin = 0.1, leastM = 0): Camera {
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [lat, lon] of points) {
    const [east, north] = toXY(lat, lon);
    const x = east * COS - north * SIN;
    const y = east * SIN + north * COS;
    [left, right, low, high] = [Math.min(left, x), Math.max(right, x), Math.min(low, y), Math.max(high, y)];
  }
  const x = (left + right) / 2;
  const y = (low + high) / 2;
  const room = 1 - margin * 2;
  const scale = Math.max(Math.max(right - left, leastM) / (width * room), Math.max(high - low, leastM) / (height * room));
  return facingUphill(fromXY([x * COS + y * SIN, y * COS - x * SIN]), scale, height);
}
