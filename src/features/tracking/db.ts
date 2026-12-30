import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { ANALYSIS, analyze } from './analyze';
import type { Reason } from './autofinish';
import type { Fix, Session } from './types';

/** A finished session as listed in the app. */
export interface SavedSession {
  id: string;
  session: Session;
  /** The account it belongs to. Null until it has been sent to one. */
  owner: string | null;
  /** Friends have the latest version. */
  synced: boolean;
  backedUp: boolean;
  /** Set when recording stopped by itself. */
  endedBy: Reason | null;
}

/** Days that haven't gone to an account yet are yours too. Others were recorded by someone else who signed in on this phone. */
export const isYours = (day: Pick<SavedSession, 'owner'>, me: string) => !day.owner || day.owner === me;

let db: SQLiteDatabase | null = null;

const SESSION = `
  id TEXT PRIMARY KEY NOT NULL,
  started INTEGER NOT NULL,
  summary TEXT,
  synced INTEGER NOT NULL DEFAULT 0`;

/** Opened on first use, because the location task can run before any screen does. */
function open(): SQLiteDatabase {
  if (db) return db;
  const d = openDatabaseSync('ski.db');
  d.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (${SESSION});
    CREATE TABLE IF NOT EXISTS fixes (
      session TEXT NOT NULL,
      t INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      speed REAL,
      acc REAL,
      PRIMARY KEY (session, t)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS deleted (id TEXT PRIMARY KEY NOT NULL);
  `);
  const version = d.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version < 1) {
    d.withTransactionSync(() => d.execSync(`
      ALTER TABLE sessions ADD COLUMN analysis INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE sessions ADD COLUMN owner TEXT;
      ALTER TABLE sessions ADD COLUMN backed INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sessions ADD COLUMN ended_by TEXT;
      ALTER TABLE deleted ADD COLUMN owner TEXT;
      PRAGMA user_version = 1;
    `));
  }
  db = d;
  return d;
}

const listeners = new Set<() => void>();
let list: SavedSession[] | null = null;

function changed() {
  list = null;
  listeners.forEach(l => l());
}

/** The session being recorded, if there is one. It has no summary yet. */
export function activeSession(): { id: string; started: number } | null {
  return open().getFirstSync<{ id: string; started: number }>(
    'SELECT id, started FROM sessions WHERE summary IS NULL ORDER BY started DESC',
  );
}

export function beginSession(id: string, started: number) {
  open().runSync('INSERT INTO sessions (id, started) VALUES (?, ?)', id, started);
}

function insertFixes(d: SQLiteDatabase, session: string, fixes: readonly Fix[]) {
  const add = d.prepareSync('INSERT OR IGNORE INTO fixes (session, t, lat, lon, speed, acc) VALUES (?, ?, ?, ?, ?, ?)');
  try {
    for (const f of fixes) add.executeSync(session, f.t, f.lat, f.lon, f.speed, f.acc);
  } finally {
    add.finalizeSync();
  }
}

export function addFixes(session: string, fixes: readonly Fix[]) {
  const d = open();
  d.withTransactionSync(() => insertFixes(d, session, fixes));
}

export function readFixes(session: string): Fix[] {
  return open().getAllSync<Fix>('SELECT t, lat, lon, speed, acc FROM fixes WHERE session = ? ORDER BY t', session);
}

export function finishSession(id: string, session: Session, endedBy: Reason | null = null) {
  open().runSync(
    'UPDATE sessions SET summary = ?, started = ?, analysis = ?, ended_by = ?, synced = 0, backed = 0 WHERE id = ?',
    JSON.stringify(session), session.start, ANALYSIS, endedBy, id,
  );
  changed();
}

/** Goes back to recording a day that was finished too early. */
export function reopenSession(id: string) {
  open().runSync('UPDATE sessions SET summary = NULL, ended_by = NULL WHERE id = ?', id);
  changed();
}

export function deleteSession(id: string) {
  const d = open();
  d.withTransactionSync(() => {
    d.runSync('DELETE FROM fixes WHERE session = ?', id);
    // Remember it, so the shared copy and the backup get removed as well.
    d.runSync('INSERT OR IGNORE INTO deleted (id, owner) SELECT id, owner FROM sessions WHERE id = ? AND owner IS NOT NULL', id);
    d.runSync('DELETE FROM sessions WHERE id = ?', id);
  });
  changed();
}

/** Works out days again that were saved before the app got better at it. */
export async function refreshOldSessions() {
  const old = open().getAllSync<{ id: string }>('SELECT id FROM sessions WHERE summary IS NOT NULL AND analysis < ?', ANALYSIS);
  for (const { id } of old) {
    await new Promise(r => setTimeout(r, 50)); // let the screen draw in between
    const fixes = readFixes(id);
    if (fixes.length < 2) continue;
    open().runSync(
      'UPDATE sessions SET summary = ?, analysis = ?, synced = 0, backed = 0 WHERE id = ?',
      JSON.stringify(analyze(fixes)), ANALYSIS, id,
    );
  }
  if (old.length) changed();
}

interface Row { id: string; summary: string; synced: number; backed: number; owner: string | null; ended_by: Reason | null }

/** Finished sessions, newest first. */
export function savedSessions(): SavedSession[] {
  list ??= open()
    .getAllSync<Row>(
      'SELECT id, summary, synced, backed, owner, ended_by FROM sessions WHERE summary IS NOT NULL ORDER BY started DESC',
    )
    .map(r => ({
      id: r.id, session: JSON.parse(r.summary) as Session, owner: r.owner,
      synced: r.synced === 1, backedUp: r.backed === 1, endedBy: r.ended_by,
    }));
  return list;
}

export function subscribeSessions(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function markSynced(id: string, owner: string) {
  open().runSync('UPDATE sessions SET synced = 1, owner = ? WHERE id = ?', owner, id);
  changed();
}

export function markBackedUp(id: string, owner: string) {
  open().runSync('UPDATE sessions SET backed = 1, owner = ? WHERE id = ?', owner, id);
  changed();
}

/** After the server's backups are deleted, so turning them on again sends everything. */
export function forgetBackups(owner: string) {
  open().runSync('UPDATE sessions SET backed = 0 WHERE owner = ?', owner);
  changed();
}

/** After an account is deleted: its days stay on the phone and belong to nobody. */
export function releaseSessions(owner: string) {
  const d = open();
  d.withTransactionSync(() => {
    d.runSync('UPDATE sessions SET owner = NULL, synced = 0, backed = 0 WHERE owner = ?', owner);
    d.runSync('DELETE FROM deleted WHERE owner = ?', owner);
  });
  changed();
}

/** Adds a day from a backup. Does nothing if it is already here. */
export function restoreSession(id: string, owner: string, session: Session, analysis: number, fixes: readonly Fix[]) {
  const d = open();
  d.withTransactionSync(() => {
    const { changes } = d.runSync(
      'INSERT OR IGNORE INTO sessions (id, started, summary, analysis, owner, synced, backed) VALUES (?, ?, ?, ?, ?, 1, 1)',
      id, session.start, JSON.stringify(session), analysis, owner,
    );
    if (changes) insertFixes(d, id, fixes);
  });
  changed();
}

/** Clears away the made-up days of the test profiles, without telling any server. */
export function dropSessions(prefix: string) {
  const d = open();
  d.withTransactionSync(() => {
    for (const [table, key] of [['fixes', 'session'], ['sessions', 'id'], ['deleted', 'id']]) {
      d.runSync(`DELETE FROM ${table} WHERE substr(${key}, 1, ?) = ?`, prefix.length, prefix);
    }
  });
  changed();
}

export const hasSession = (id: string) => !!open().getFirstSync('SELECT 1 FROM sessions WHERE id = ?', id);

export function pendingDeletes(owner: string): string[] {
  return open().getAllSync<{ id: string }>('SELECT id FROM deleted WHERE owner = ? OR owner IS NULL', owner).map(r => r.id);
}

export function clearPendingDelete(id: string) {
  open().runSync('DELETE FROM deleted WHERE id = ?', id);
}
