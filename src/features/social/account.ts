import { useSyncExternalStore } from 'react';
import { forgetBackups, releaseSessions } from '@/features/tracking/db';
import { client, friendly, myProfile, SocialError, updateProfile, type MyProfile } from './api';
import { supabase, testServer } from './client';
import { syncDays } from './sync';

export interface AccountState {
  /** 'off' means this build has no server set up. */
  status: 'off' | 'loading' | 'signed-out' | 'needs-username' | 'ready' | 'error';
  /** Known from the moment the app opens, before the profile has loaded. */
  id: string | null;
  profile: MyProfile | null;
  email: string | null;
  error: string | null;
}

const SIGNED_OUT: AccountState = { status: supabase ? 'signed-out' : 'off', id: null, profile: null, email: null, error: null };
let state: AccountState = { ...SIGNED_OUT, status: supabase || testServer?.active() ? 'loading' : 'off' };
const listeners = new Set<() => void>();
const leaving = new Set<() => Promise<void>>();
function set(next: Partial<AccountState>) {
  state = { ...state, ...next };
  listeners.forEach(l => l());
}

async function load() {
  try {
    const profile = await myProfile();
    set({ status: profile ? 'ready' : 'needs-username', id: profile?.id ?? state.id, profile, error: null });
    account.sync().catch(() => {}); // tried again next time the app opens
  } catch (e) {
    set({ status: 'error', error: friendly(e) });
  }
}

let user: string | null = null;
supabase?.auth.onAuthStateChange((_event, session) => {
  if (testServer?.active()) return;
  const next = session?.user.id ?? null;
  if (next === user && state.status !== 'loading') return;
  user = next;
  if (!session) set(SIGNED_OUT);
  else {
    set({ status: 'loading', id: next, email: session.user.email ?? null });
    // Supabase holds a lock while this callback runs, so ask for more afterwards.
    setTimeout(load, 0);
  }
});

if (testServer?.active()) setTimeout(load, 0);

const auth = () => client().auth;

export const account = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  reload: load,
  setProfile(profile: MyProfile) {
    set({ status: 'ready', profile });
    account.sync().catch(() => {});
  },
  /** Sends new days and brings back any this phone is missing. Safe to call often. */
  async sync() {
    if (state.status === 'ready' && state.profile) await syncDays(state.profile);
  },
  /** Turning backups off makes the server delete the ones it has and refuse new ones. */
  async setBackup(on: boolean) {
    const profile = await updateProfile({ keeps_backup: on });
    account.setProfile(profile); // first, so nothing else gets sent
    if (on) return;
    await account.sync().catch(() => {}); // let a day that was on its way finish
    forgetBackups(profile.id);
  },
  /** Signs in as one of the made-up people. Only when the app is run from a computer. */
  async tryProfile(id: string) {
    if (testServer?.active()) await account.signOut(); // takes the last one's ski days with it
    testServer?.signIn(id);
    set({ status: 'loading', id, email: null });
    await load();
  },
  async signIn(email: string, password: string) {
    const { error } = await auth().signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  },
  /** Returns true when an email has to be confirmed before signing in. */
  async signUp(email: string, password: string): Promise<boolean> {
    if (password.length < 8) throw new SocialError('Use a password with at least 8 characters.');
    const { data, error } = await auth().signUp({ email: email.trim(), password });
    if (error) throw error;
    return !data.session;
  },
  async sendReset(email: string) {
    const { error } = await auth().resetPasswordForEmail(email.trim());
    if (error) throw error;
  },
  /** Uses the code from the reset email to sign in and set a new password. */
  async reset(email: string, code: string, password: string) {
    if (password.length < 8) throw new SocialError('Use a password with at least 8 characters.');
    const check = await auth().verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (check.error) throw new SocialError('That code is wrong or has expired.');
    const { error } = await auth().updateUser({ password });
    if (error) throw error;
  },
  async signOut() {
    // Things tied to this phone that shouldn't outlive the sign-in, such as alerts.
    await Promise.allSettled([...leaving].map(work => work()));
    const trying = !!testServer?.active();
    if (trying) {
      await account.sync().catch(() => {}); // or a day still on its way would arrive after the clean-up
      set(SIGNED_OUT);
    }
    const { error } = await auth().signOut({ scope: 'local' });
    if (error) throw error;
    set(SIGNED_OUT);
    // Back to your own account, if you were signed in before trying a made-up one.
    const mine = trying ? (await supabase?.auth.getSession())?.data.session : null;
    if (mine) {
      set({ status: 'loading', id: mine.user.id, email: mine.user.email ?? null });
      await load();
    }
  },
  /** Runs before signing out, while requests still work. */
  onSignOut(work: () => Promise<void>) {
    leaving.add(work);
  },
  async deleteAccount() {
    const id = state.profile?.id;
    const { error } = await client().rpc('delete_account');
    if (error) throw error;
    if (id) releaseSessions(id);
    await account.signOut();
  },
};

export function useAccount(): AccountState {
  return useSyncExternalStore(account.subscribe, account.get);
}
