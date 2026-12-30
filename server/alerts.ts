import { messagesFor, whatsNew, type Seen, type Subscriber } from '@/features/alerts/check';
import { CONDITIONS_PATH, parseConditions } from '@/features/conditions/parse';
import { resortClock } from '@/lib/resort-time';
import { fetchPage } from '@/lib/html';

/**
 * The alerts job. Supabase runs it every ten minutes: it reads the resort's
 * conditions page with the app's own reader, and tells people what changed.
 *
 * It takes no input and says nothing about anyone, and the database allows one
 * check every few minutes, so it's safe for anybody to call.
 *
 * `npm run build:alerts` turns this into supabase/functions/alerts/index.ts.
 */

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: () => Promise<Response>): void;
};

interface State extends Seen {
  /** Messages sent last time. Expo knows a little later whether each phone still has the app. */
  sent?: { id: string; token: string }[];
}

type Ticket = { status: 'ok'; id: string } | { status: 'error'; message: string; details?: { error?: string } };

const PUSH = 'https://exp.host/--/api/v2/push';

export function createJob(env: { url: string; key: string }, push = PUSH) {
  async function db(path: string, method = 'GET', body?: unknown) {
    const res = await fetch(`${env.url}/rest/v1/${path}`, {
      method,
      headers: { apikey: env.key, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!res.ok) throw new Error(`Database ${method} ${path.split('?')[0]}: ${res.status} ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function expo(path: string, body: unknown) {
    const res = await fetch(`${push}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Expo ${path}: ${res.status}`);
    return (await res.json()).data;
  }

  const forget = (tokens: string[]) => Promise.all(tokens.map(t => db(`alerts?token=eq.${encodeURIComponent(t)}`, 'DELETE')));

  /** Drops phones that have removed the app. */
  async function checkReceipts(sent: NonNullable<State['sent']>) {
    if (!sent.length) return;
    const receipts = await expo('getReceipts', { ids: sent.map(s => s.id) }) as Record<string, Ticket>;
    await forget(sent.filter(({ id }) => {
      const r = receipts[id];
      return r?.status === 'error' && r.details?.error === 'DeviceNotRegistered';
    }).map(s => s.token));
  }

  return async function run(now = new Date()): Promise<string> {
    const { minutes } = resortClock(now.getTime());
    if (minutes < 5 * 60 || minutes >= 22 * 60) return 'asleep';
    const seen = await db('rpc/claim_alert_check', 'POST', {}) as State | null;
    if (!seen) return 'too soon';

    await checkReceipts(seen.sent ?? []).catch(e => console.warn(String(e))); // only tidying up

    const report = parseConditions(await fetchPage(CONDITIONS_PATH, AbortSignal.timeout(20_000)));
    const today = now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
    const { news, next } = whatsNew(seen, report, today);
    const sent: NonNullable<State['sent']> = [];
    if (news.snow || news.trails.length || news.lifts.length) {
      const people = await db('alerts?select=token,snow_inches,trails,lifts') as Subscriber[];
      const messages = messagesFor(news, people);
      for (let i = 0; i < messages.length; i += 100) {
        const batch = messages.slice(i, i + 100);
        const tickets = await expo('send', batch) as Ticket[];
        const gone: string[] = [];
        tickets.forEach((t, n) => {
          const token = batch[n]!.to;
          if (t.status === 'ok') sent.push({ id: t.id, token });
          else if (t.details?.error === 'DeviceNotRegistered') gone.push(token);
          else console.warn(`Expo refused a message: ${t.message}`);
        });
        await forget(gone);
      }
    }
    // Saved last: if sending failed, the next check sees the same news and tries again.
    await db('alert_state?only_row=is.true', 'PATCH', { seen: { ...next, sent } satisfies State });
    return `sent ${sent.length}`;
  };
}

if (typeof Deno !== 'undefined') {
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
  const run = createJob({
    url: Deno.env.get('SUPABASE_URL')!,
    key: keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  });
  Deno.serve(async () => {
    try {
      const result = await run();
      console.log(result);
      return Response.json({ ok: true });
    } catch (e) {
      console.error(e);
      return Response.json({ ok: false }, { status: 500 });
    }
  });
}
