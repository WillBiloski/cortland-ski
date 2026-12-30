import { BASE } from '@/features/mountain';
import { createResource } from '@/lib/resource';
import { parseWeather, type Weather } from './parse';

const SUMMIT = [42.4957, -76.1482] as const;
const BASE_M = 350; // 1,148 ft
const SUMMIT_M = 640; // 2,100 ft

const URL = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: `${BASE[0]},${SUMMIT[0]}`,
  longitude: `${BASE[1]},${SUMMIT[1]}`,
  elevation: `${BASE_M},${SUMMIT_M}`,
  current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code,cloud_cover,visibility,is_day',
  hourly: 'temperature_2m,snowfall,precipitation_probability,weather_code,wind_speed_10m,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,rain_sum,precipitation_probability_max',
  temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch',
  timezone: 'America/New_York', forecast_days: '7', forecast_hours: '24',
}).toString();

export const weather = createResource<Weather>({
  key: 'weather.v2',
  load: async signal => {
    const res = await fetch(URL, { signal });
    if (!res.ok) throw new Error(`The weather service answered ${res.status}`);
    return parseWeather(await res.json());
  },
  freshMs: 15 * 60_000,
  keepMs: 6 * 3_600_000,
});
