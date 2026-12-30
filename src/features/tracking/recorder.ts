import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { randomId } from '@/lib/id';
import { analyze } from './analyze';
import { DayWatch, type Reason } from './autofinish';
import { activeSession, addFixes, beginSession, deleteSession, finishSession, readFixes, reopenSession } from './db';
import { LiveSession } from './live';
import type { Fix, Session } from './types';

/**
 * Records a day on the mountain.
 *
 * Every reading at the mountain goes to the database as it arrives, so a crash
 * or a flat battery loses at most the last few seconds. Readings from anywhere
 * else are used to notice that you've left, and never saved.
 */

const TASK = 'record-session';
/** Expo Go can't track in the background on iOS. A real build can. */
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const REDO_MS = 4000;
/** How long the phone is kept awake to wrap up after a day ends by itself. */
const WRAP_UP_MS = 10_000;

export type Problem = 'denied' | 'imprecise' | 'services-off' | 'failed';

export interface RecorderState {
  recording: boolean;
  /** False when a session was found after a restart but tracking isn't running. */
  tracking: boolean;
  startedAt: number | null;
  live: Session | null;
  last: Fix | null;
  /** Whether the last reading was at the mountain. */
  here: boolean;
  /** Whether tracking carries on with the phone locked. */
  background: boolean;
  problem: Problem | null;
}

const IDLE: RecorderState = {
  recording: false, tracking: false, startedAt: null, live: null, last: null, here: false,
  background: !IN_EXPO_GO, problem: null,
};

let state = IDLE;
let sessionId: string | null = null;
let live: LiveSession | null = null;
let watch: DayWatch | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let watcher: Location.LocationSubscription | null = null;
let redo: ReturnType<typeof setTimeout> | null = null;
let redoneAt = 0;
const listeners = new Set<() => void>();
const fixListeners = new Set<(fix: Fix | null) => void>();
const endListeners = new Set<(id: string, reason: Reason) => Promise<unknown>>();

function set(next: Partial<RecorderState>) {
  state = { ...state, ...next };
  listeners.forEach(l => l());
}

function recompute() {
  redo = null;
  redoneAt = Date.now();
  if (live) set({ live: live.read() });
}

const toFix = (l: Location.LocationObject): Fix => ({
  t: Math.round(l.timestamp),
  lat: l.coords.latitude,
  lon: l.coords.longitude,
  speed: l.coords.speed !== null && l.coords.speed >= 0 ? l.coords.speed : null,
  acc: l.coords.accuracy,
});

function receive(locations: Location.LocationObject[]) {
  // The system can start the app just to deliver this, with nothing set up yet.
  if (!sessionId && !adopt()) return;
  const fixes = locations.map(toFix).filter(f => f.t >= (state.startedAt ?? 0) - 10_000);
  const last = fixes[fixes.length - 1];
  if (!last) return;
  const kept = fixes.filter(f => watch!.add(f));
  if (kept.length) {
    addFixes(sessionId!, kept);
    live!.add(kept);
  }
  const here = kept[kept.length - 1] === last;
  set({ last, here, tracking: true });
  if (here) fixListeners.forEach(l => l(last));
  if (endIfOver(last.t)) return;
  // Nobody is looking while the phone is locked, so save the battery.
  if (AppState.currentState === 'active') {
    redo ??= setTimeout(recompute, Math.max(0, REDO_MS - (Date.now() - redoneAt)));
  }
}

/** Finishes the day if you've left, or haven't skied for hours. */
function endIfOver(now: number): boolean {
  const reason = watch?.over(now);
  if (!reason) return false;
  void end(reason);
  return true;
}

function begin(id: string, startedAt: number, fixes: readonly Fix[] = []) {
  sessionId = id;
  live = new LiveSession();
  live.add(fixes);
  watch = new DayWatch(startedAt);
  for (const f of fixes) watch.add(f);
  // A phone lying still sends no readings, so look at the clock as well.
  if (ticker) clearInterval(ticker);
  ticker = setInterval(() => endIfOver(Date.now()), 60_000);
}

/** Picks up a session that was being recorded when the app last closed. */
function adopt(): boolean {
  const active = activeSession();
  if (!active) return false;
  const fixes = readFixes(active.id);
  begin(active.id, active.started, fixes);
  set({ recording: true, startedAt: active.started, last: fixes[fixes.length - 1] ?? null, here: fixes.length > 0 });
  return true;
}

/** Saves the day and stops tracking. Returns its id, or null if there was nothing worth keeping. */
async function end(reason: Reason | null): Promise<string | null> {
  const id = sessionId;
  if (!id) return null;
  // Save first: once tracking stops, a locked phone may suspend the app at any moment.
  sessionId = null;
  live = null;
  watch = null;
  if (ticker) clearInterval(ticker);
  if (redo) clearTimeout(redo);
  ticker = null;
  redo = null;
  const fixes = readFixes(id);
  const session = fixes.length < 2 ? null : analyze(fixes);
  // Recording that was started by mistake and forgotten isn't a ski day.
  const keep = session && (!reason || session.runs.length + session.rides.length > 0);
  if (keep) finishSession(id, session, reason);
  else deleteSession(id);
  set(IDLE);
  fixListeners.forEach(l => l(null));
  if (keep && reason) {
    // Tracking is what keeps a locked phone awake, so tell people and upload the day before it stops.
    const work = Promise.allSettled([...endListeners].map(l => l(id, reason)));
    await Promise.race([work, new Promise(r => setTimeout(r, WRAP_UP_MS))]);
  }
  // Unless recording was started again in the meantime.
  if (!sessionId) await stopTracking().catch(() => {});
  return keep ? id : null;
}

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (!error && data?.locations?.length) receive(data.locations);
});

AppState.addEventListener('change', s => { if (s === 'active' && live && !endIfOver(Date.now())) recompute(); });

async function startTracking() {
  if (IN_EXPO_GO) {
    watcher?.remove();
    watcher = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 1000 },
      l => receive([l]),
    );
    return;
  }
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.Highest,
    activityType: Location.ActivityType.OtherNavigation,
    distanceInterval: 5,
    timeInterval: 1000,
    pausesUpdatesAutomatically: false, // or it stops during a long lunch and never restarts
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Recording your ski day',
      notificationBody: 'Tracking runs and lifts. Open the app to finish.',
      notificationColor: '#C8102E',
    },
  });
}

async function stopTracking() {
  watcher?.remove();
  watcher = null;
  if (!IN_EXPO_GO && await Location.hasStartedLocationUpdatesAsync(TASK)) {
    await Location.stopLocationUpdatesAsync(TASK);
  }
}

async function permission(): Promise<Problem | null> {
  if (!await Location.hasServicesEnabledAsync()) return 'services-off';
  const p = await Location.requestForegroundPermissionsAsync();
  if (!p.granted) return 'denied';
  if (p.ios?.accuracy === 'reduced' || p.android?.accuracy === 'coarse') return 'imprecise';
  return null;
}

export const recorder = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },

  /** Hears each reading at the mountain, then null when recording stops. */
  onFix(listener: (fix: Fix | null) => void) {
    fixListeners.add(listener);
    return () => { fixListeners.delete(listener); };
  },

  /** Hears about days that finished by themselves. The phone stays awake until the promise is done, within reason. */
  onAutoFinish(listener: (id: string, reason: Reason) => Promise<unknown>) {
    endListeners.add(listener);
    return () => { endListeners.delete(listener); };
  },

  /** Call once when the app opens. */
  async restore() {
    if (!sessionId && !adopt()) return;
    if (endIfOver(Date.now())) return; // yesterday's, left running when the app was closed
    recompute();
    const running = !IN_EXPO_GO && await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
    if (running) set({ tracking: true });
    else await this.resume();
  },

  async resume() {
    const problem = await permission().catch((): Problem => 'failed');
    if (problem) return set({ problem, tracking: false });
    try {
      await startTracking();
      set({ tracking: true, problem: null });
    } catch {
      set({ tracking: false, problem: 'failed' });
    }
  },

  async start() {
    if (state.recording) return;
    set({ problem: null });
    const problem = await permission().catch((): Problem => 'failed');
    if (problem) return set({ problem });
    const startedAt = Date.now();
    const id = randomId();
    beginSession(id, startedAt);
    begin(id, startedAt);
    set({ recording: true, tracking: true, startedAt, live: null, last: null, here: false });
    try {
      await startTracking();
    } catch {
      await end(null);
      set({ problem: 'failed' });
    }
  },

  /** Carries on with a day that finished too early, such as over a long lunch. */
  async reopen(id: string) {
    if (state.recording) return;
    reopenSession(id);
    if (!adopt()) return;
    watch = new DayWatch(Date.now()); // or it would end again straight away
    recompute();
    await this.resume();
  },

  /** Stops and saves. Returns the session's id, or null if there was nothing worth keeping. */
  finish: () => end(null),
};

export function useRecorder(): RecorderState {
  return useSyncExternalStore(recorder.subscribe, recorder.get);
}
