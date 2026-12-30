export interface Hour { time: string; temp: number; snow: number; chance: number; code: number; wind: number; dark: boolean }
export interface Day { date: string; code: number; high: number; low: number; snow: number; rain: number; chance: number }
export interface Spot {
  temp: number; feels: number; wind: number; gust: number; windDir: number;
  humidity: number; cloud: number; visibilityMi: number | null; code: number; dark: boolean;
}
export interface Weather { base: Spot; summit: Spot; hours: Hour[]; days: Day[] }

type Json = Record<string, any>;

function spot(c: Json): Spot {
  return {
    temp: c.temperature_2m, feels: c.apparent_temperature, wind: c.wind_speed_10m, gust: c.wind_gusts_10m,
    windDir: c.wind_direction_10m, humidity: c.relative_humidity_2m, cloud: c.cloud_cover, code: c.weather_code, dark: c.is_day === 0,
    // Asking for inches switches this field from metres to feet.
    visibilityMi: typeof c.visibility === 'number' ? c.visibility / 5280 : null,
  };
}

export function parseWeather(json: Json[]): Weather {
  const [base, summit] = json;
  if (!base?.current || !summit?.current) throw new Error('The forecast came back empty');
  const { hourly: h, daily: d } = summit as { hourly: Json; daily: Json };
  return {
    base: spot(base.current),
    summit: spot(summit.current),
    hours: (h.time as string[]).map((time, i) => ({
      time, temp: h.temperature_2m[i], snow: h.snowfall[i] ?? 0,
      chance: h.precipitation_probability[i] ?? 0, code: h.weather_code[i], wind: h.wind_speed_10m[i], dark: h.is_day?.[i] === 0,
    })),
    days: (d.time as string[]).map((date, i) => ({
      date, code: d.weather_code[i], high: d.temperature_2m_max[i], low: d.temperature_2m_min[i],
      snow: d.snowfall_sum[i] ?? 0, rain: d.rain_sum[i] ?? 0, chance: d.precipitation_probability_max[i] ?? 0,
    })),
  };
}

/** WMO weather codes, with an icon for each platform. */
export function describe(code: number, dark = false): { label: string; ios: string; android: string } {
  if (code === 0) return { label: 'Clear', ...(dark ? { ios: 'moon.stars.fill', android: 'clear_night' } : { ios: 'sun.max.fill', android: 'sunny' }) };
  if (code <= 2) return { label: 'Partly cloudy', ...(dark ? { ios: 'cloud.moon.fill', android: 'partly_cloudy_night' } : { ios: 'cloud.sun.fill', android: 'partly_cloudy_day' }) };
  if (code === 3) return { label: 'Cloudy', ios: 'cloud.fill', android: 'cloud' };
  if (code <= 48) return { label: 'Fog', ios: 'cloud.fog.fill', android: 'foggy' };
  if (code <= 57) return { label: code >= 56 ? 'Freezing drizzle' : 'Drizzle', ios: 'cloud.drizzle.fill', android: 'rainy' };
  if (code <= 67) return { label: code >= 66 ? 'Freezing rain' : 'Rain', ios: 'cloud.rain.fill', android: 'rainy' };
  if (code <= 77) return { label: code === 75 ? 'Heavy snow' : 'Snow', ios: 'cloud.snow.fill', android: 'weather_snowy' };
  if (code <= 82) return { label: 'Showers', ios: 'cloud.heavyrain.fill', android: 'rainy' };
  if (code <= 86) return { label: 'Snow showers', ios: 'cloud.snow.fill', android: 'weather_snowy' };
  return { label: 'Thunderstorm', ios: 'cloud.bolt.rain.fill', android: 'thunderstorm' };
}

export const compass = (deg: number) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]!;
