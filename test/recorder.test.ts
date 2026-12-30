import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { Fix, Session } from '../src/features/tracking/types';
import { recorder } from '../src/features/tracking/recorder';
import { simulate } from './simulate';

/** The recorder with a pretend phone: its GPS, its background task and its database. */

const mockDays = new Map<string, { started: number; fixes: Fix[]; session: Session | null; endedBy: string | null }>();
jest.mock('../src/features/tracking/db', () => ({
  activeSession: () => {
    const [id, day] = [...mockDays].find(([, d]) => !d.session) ?? [];
    return id ? { id, started: day!.started } : null;
  },
  beginSession: (id: string, started: number) => mockDays.set(id, { started, fixes: [], session: null, endedBy: null }),
  addFixes: (id: string, fixes: Fix[]) => mockDays.get(id)!.fixes.push(...fixes),
  readFixes: (id: string) => mockDays.get(id)?.fixes ?? [],
  finishSession: (id: string, session: Session, endedBy: string | null) => Object.assign(mockDays.get(id)!, { session, endedBy }),
  reopenSession: (id: string) => Object.assign(mockDays.get(id)!, { session: null, endedBy: null }),
  deleteSession: (id: string) => mockDays.delete(id),
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { executionEnvironment: 'standalone' }, ExecutionEnvironment: { StoreClient: 'storeClient' } }));
jest.mock('expo-location', () => ({
  Accuracy: {}, ActivityType: {},
  hasServicesEnabledAsync: async () => true,
  requestForegroundPermissionsAsync: async () => ({ granted: true }),
  hasStartedLocationUpdatesAsync: async () => true,
  startLocationUpdatesAsync: jest.fn(async () => {}),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

const deliver = jest.mocked(TaskManager.defineTask).mock.calls[0]![1] as unknown as (body: unknown) => Promise<void>;
const start = jest.mocked(Location.startLocationUpdatesAsync);
const stop = jest.mocked(Location.stopLocationUpdatesAsync);
const send = (fixes: Fix[]) => deliver({
  error: null,
  data: { locations: fixes.map(f => ({ timestamp: f.t, coords: { latitude: f.lat, longitude: f.lon, speed: f.speed, accuracy: f.acc } })) },
});

const T0 = Date.UTC(2027, 0, 9, 15);
const MIN = 60_000;
const skiing = simulate([{ ride: 'lift-1' }, { wait: 30 }, { ski: ['odyssey'] }], { start: T0 });
const end = skiing[skiing.length - 1]!.t;
const driving = Array.from({ length: 14 }, (_, i): Fix => ({ t: end + (i + 1) * MIN, lat: 42.55 + i * 0.01, lon: -76.18, speed: 20, acc: 8 }));

/** Records a lap, then drives off. Returns what lets the wrap-up finish. */
async function lapThenLeave() {
  let wrapUp = () => {};
  const heard = jest.fn(() => new Promise<void>(r => { wrapUp = r; }));
  const off = recorder.onAutoFinish(heard);
  jest.setSystemTime(T0);
  await recorder.start();
  const [id] = [...mockDays.keys()];
  await send(skiing);
  await send(driving);
  off();
  return { id: id!, heard, wrapUp: async () => { wrapUp(); await jest.advanceTimersByTimeAsync(0); } };
}

beforeEach(() => { jest.useFakeTimers(); mockDays.clear(); start.mockClear(); stop.mockClear(); });
afterEach(async () => { await recorder.finish(); jest.useRealTimers(); });

test('leaving saves the day, and the phone stays awake until that is wrapped up', async () => {
  const { id, heard, wrapUp } = await lapThenLeave();
  expect(heard).toHaveBeenCalledWith(id, 'left');
  const day = mockDays.get(id)!;
  expect(day).toMatchObject({ endedBy: 'left', session: { runs: [{}] } });
  expect(Math.max(...day.fixes.map(f => f.t))).toBe(end); // none of the drive
  expect(recorder.get().recording).toBe(false);
  expect(stop).not.toHaveBeenCalled();
  await wrapUp();
  expect(stop).toHaveBeenCalledTimes(1);
});

test('a wrap-up that hangs does not keep tracking on', async () => {
  await lapThenLeave();
  await jest.advanceTimersByTimeAsync(11_000);
  expect(stop).toHaveBeenCalledTimes(1);
});

test('"keep recording" straight after an automatic stop keeps tracking on', async () => {
  const { id, wrapUp } = await lapThenLeave();
  await recorder.reopen(id);
  await wrapUp();
  await jest.advanceTimersByTimeAsync(11_000);
  expect(stop).not.toHaveBeenCalled();
  expect(recorder.get()).toMatchObject({ recording: true, tracking: true });
  // Still away, so it must not end again until it has been back.
  await send([{ ...driving[13]!, t: driving[13]!.t + 20 * MIN }]);
  expect(recorder.get().recording).toBe(true);
});

test('finishing by hand stops tracking at once and tells nobody it was automatic', async () => {
  const heard = jest.fn(async () => {});
  const off = recorder.onAutoFinish(heard);
  jest.setSystemTime(T0);
  await recorder.start();
  await send(skiing);
  const id = await recorder.finish();
  off();
  expect(mockDays.get(id!)!.session!.runs).toHaveLength(1);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(heard).not.toHaveBeenCalled();
});
