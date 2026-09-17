import { useState, useEffect, useCallback } from 'react';

/**
 * useConditions — fetches live data from the local Greek Peak server.
 *
 * HOW TO SET THE SERVER URL:
 *  1. Start the server:  cd greek-peak-server && npm install && node server.js
 *  2. The server prints your Mac's local IP, e.g. http://192.168.1.42:3000
 *  3. Paste that IP below in SERVER_IP (keep port 3000).
 *  4. Your phone must be on the same Wi-Fi network as your Mac.
 *
 * Set to null to use the built-in fallback data only.
 */
const SERVER_IP   = '192.168.0.194';            // ← PASTE YOUR MAC'S IP HERE, e.g. '192.168.1.42'
const SERVER_PORT = 3000;
const SERVER_URL  = SERVER_IP ? `http://${SERVER_IP}:${SERVER_PORT}` : null;

// ── Weather from Open-Meteo (free, no key, works everywhere) ─────────────────
const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast' +
  '?latitude=42.5415&longitude=-76.1199' +
  '&current=temperature_2m,apparent_temperature,relative_humidity_2m,' +
  'wind_speed_10m,wind_direction_10m,weather_code,cloud_cover,visibility' +
  '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,weather_code' +
  '&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch' +
  '&timezone=America%2FNew_York&forecast_days=5';

// ── Static fallback (used when server is unreachable) ────────────────────────
const FALLBACK_SNAPSHOT = {
  updatedAt:           'Fallback data',
  snowDepthNatural:    '5-9"',
  snowDepthSnowmaking: '28-56"',
  newSnow24hr:         '0"',
  weather:             'Cloudy',
  surface:             'MG, PP',
  daysOpen:            '34',
};

const FALLBACK_LIFTS = [
  { name: 'Visions Express', status: 'open',   dayOpen: true,  nightOpen: true,  hours: '10:00 AM – 9:00 PM' },
  { name: 'Lift 3',          status: 'open',   dayOpen: true,  nightOpen: true,  hours: '9:30 AM – 9:00 PM'  },
  { name: 'Lift 4',          status: 'open',   dayOpen: true,  nightOpen: true,  hours: '10:30 AM – 8:30 PM' },
  { name: 'Magic Carpet',    status: 'open',   dayOpen: true,  nightOpen: true,  hours: '9:45 AM – 8:00 PM'  },
  { name: 'Boardwalk',       status: 'open',   dayOpen: true,  nightOpen: true,  hours: '9:45 AM – 8:30 PM'  },
  { name: 'Lift 1',          status: 'closed', dayOpen: false, nightOpen: false, hours: null },
  { name: 'Lift 2',          status: 'closed', dayOpen: false, nightOpen: false, hours: null },
  { name: 'Lift 5',          status: 'closed', dayOpen: false, nightOpen: false, hours: null },
];

import { TRAIL_SNAPSHOT_LIST } from '../data/trailData';

export function useConditions() {
  const [conditions, setConditions] = useState(FALLBACK_SNAPSHOT);
  const [lifts,      setLifts]      = useState(FALLBACK_LIFTS);
  const [trails,     setTrails]     = useState(TRAIL_SNAPSHOT_LIST);
  const [weather,    setWeather]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [liveTrails,   setLiveTrails]   = useState(false);
  const [lastFetched,  setLastFetched]  = useState(null);
  const [alert,        setAlert]        = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);

    // 1. Weather (always available, no server needed)
    try {
      const wr = await fetch(WEATHER_URL);
      if (wr.ok) setWeather(await wr.json());
    } catch (_) {}

    // 2. Conditions from local server
    if (SERVER_URL) {
      try {
        const cr = await fetch(`${SERVER_URL}/conditions`, { timeout: 8000 });
        if (cr.ok) {
          const d = await cr.json();
          setServerOnline(true);
          setAlert(d.alert || null);

          if (d.snapshot && Object.keys(d.snapshot).length > 0) {
            setConditions(prev => ({ ...prev, ...d.snapshot }));
          }
          if (d.lifts?.length > 0)  setLifts(d.lifts);
          if (d.trails?.length > 0) {
            setTrails(d.trails);
            setLiveTrails(d.liveTrails ?? true);
          }
          setLastFetched(new Date(d.serverFetchedAt || d.fetchedAt));
        }
      } catch (err) {
        console.log('Server unreachable:', err.message);
        setServerOnline(false);
      }
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
    // Refresh every 10 minutes while app is open
    const timer = setInterval(fetchAll, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchAll]);

  const openTrails   = trails.filter(t => t.dayOpen).length;
  const totalTrails  = trails.length;
  const groomedTrails = trails.filter(t => t.groomed && t.dayOpen).length;
  const openLifts    = lifts.filter(l => l.status === 'open' || l.dayOpen).length;

  return {
    conditions,
    lifts,
    trails,
    weather,
    loading,
    serverOnline,
    liveTrails,
    lastFetched,
    alert,
    refetch: fetchAll,
    stats: {
      openTrails,
      totalTrails,
      groomedTrails,
      openLifts,
      totalLifts: lifts.length,
    },
  };
}
