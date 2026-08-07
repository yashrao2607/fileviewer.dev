import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPayload,
  deleteState,
  ensureFresh,
  linkEmail,
  pullState,
  pushState,
  type SyncConfig,
  type SyncSession,
  signInAnonymously,
  syncConfig,
} from './syncClient';

const CONFIG: SyncConfig = { url: 'https://project.supabase.co', anonKey: 'anon-key' };

/** A token whose payload carries a real `sub`, since the client reads it. */
const TOKEN = [
  'header',
  Buffer.from(JSON.stringify({ sub: '00000000-0000-4000-8000-000000000001' })).toString(
    'base64url',
  ),
  'signature',
].join('.');

const SESSION: SyncSession = {
  userId: '00000000-0000-4000-8000-000000000001',
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresAt: Date.now() + 3_600_000,
};

/** A transport that records what was asked of it and answers from a script. */
function fakeTransport(responses: { status?: number; body?: unknown }[]) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  let index = 0;

  const transport = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    const next = responses[Math.min(index++, responses.length - 1)] ?? {};

    return {
      ok: (next.status ?? 200) < 400,
      status: next.status ?? 200,
      json: async () => next.body ?? {},
    } as Response;
  });

  return { transport: transport as unknown as typeof fetch, calls };
}

/** Everything a request could carry, as one string to search. */
function sent(calls: { url: string; init: RequestInit | undefined }[]): string {
  return calls.map((call) => `${call.url} ${String(call.init?.body ?? '')}`).join('\n');
}

describe('sync configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is absent unless both the URL and the key are set', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

    // A URL with no key produces a request that fails on every call, which is
    // worse than the feature simply not existing.
    expect(syncConfig()).toBeNull();
  });

  it('trims a trailing slash, so no URL is ever built with a double slash', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'key');

    expect(syncConfig()?.url).toBe('https://project.supabase.co');
  });
});

describe('anonymous identity', () => {
  it('reads a session out of the sign-up response', async () => {
    const { transport } = fakeTransport([
      { body: { access_token: TOKEN, refresh_token: 'r', expires_in: 3600 } },
    ]);

    const session = await signInAnonymously(CONFIG, transport);

    expect(session?.accessToken).toBe(TOKEN);
    // The row's primary key comes from the token, not from a second request.
    expect(session?.userId).toBe('00000000-0000-4000-8000-000000000001');
    expect(session?.expiresAt).toBeGreaterThan(Date.now());
  });

  it('returns null rather than throwing when sign-up is refused', async () => {
    const { transport } = fakeTransport([{ status: 422 }]);

    // Anonymous sign-ins are a project setting. If they are off, sync must be
    // unavailable, not broken — the app still works entirely without it.
    await expect(signInAnonymously(CONFIG, transport)).resolves.toBeNull();
  });

  it('leaves a session alone while it is still fresh', async () => {
    const { transport, calls } = fakeTransport([{}]);

    expect(await ensureFresh(CONFIG, SESSION, transport)).toBe(SESSION);
    expect(calls).toHaveLength(0);
  });

  it('refreshes one close to expiry, before a slow request can race it', async () => {
    const { transport, calls } = fakeTransport([
      { body: { access_token: TOKEN, refresh_token: 'r2', expires_in: 3600 } },
    ]);
    const expiring: SyncSession = { ...SESSION, expiresAt: Date.now() + 10_000 };

    const refreshed = await ensureFresh(CONFIG, expiring, transport);

    expect(refreshed?.accessToken).toBe(TOKEN);
    expect(calls[0]?.url).toContain('grant_type=refresh_token');
  });
});

describe('what actually goes over the wire', () => {
  /**
   * The assertion the whole feature answers to. If document content ever
   * reaches a persisted store, this is the last thing between it and a server.
   */
  it('never transmits document content, even when a store holds it', async () => {
    const canary = 'CANARY-8f3a91c4-do-not-transmit';
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    await pushState(
      CONFIG,
      SESSION,
      {
        'fileview-settings': { state: { theme: 'dark', leakedDocument: canary } },
        'fileview-queries': { state: { saved: [], history: [{ expression: canary }] } },
        'fileview-recent-files': { state: { files: [`${canary}.json`] } },
      },
      transport,
    );

    expect(sent(calls), 'document content reached the network').not.toContain(canary);
  });

  it('never transmits a filename', async () => {
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    await pushState(
      CONFIG,
      SESSION,
      {
        'fileview-recent-files': { state: { files: ['payroll-2026.json'] } },
        'fileview-schemas': {
          state: { schemas: [{ name: 'user' }], validations: [{ dataFile: 'payroll-2026.json' }] },
        },
      },
      transport,
    );

    expect(sent(calls), 'a filename reached the network').not.toContain('payroll-2026.json');
  });

  it('sends the permitted fields, so sync is not merely safe but useful', async () => {
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    await pushState(
      CONFIG,
      SESSION,
      { 'fileview-settings': { state: { theme: 'nord', fontSize: 15 } } },
      transport,
    );

    expect(sent(calls)).toContain('nord');
    expect(calls[0]?.url).toContain('/rest/v1/sync_state');
  });

  it('skips the request entirely when nothing is permitted', async () => {
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    const ok = await pushState(
      CONFIG,
      SESSION,
      { 'fileview-recent-files': { state: { files: ['a.json'] } } },
      transport,
    );

    // Nothing to say, so nothing is said — rather than an empty write that
    // still tells the server this user was active.
    expect(ok).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('authenticates as the user, not as the anonymous key', async () => {
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    await pushState(
      CONFIG,
      SESSION,
      { 'fileview-views': { state: { splitMode: 'off' } } },
      transport,
    );

    const headers = calls[0]?.init?.headers as Record<string, string>;
    // The anon key alone would land the write on whatever row RLS lets it
    // reach; the user's token is what scopes it to their own.
    expect(headers.Authorization).toBe('Bearer access');
  });

  it('builds a payload containing only allow-listed keys', () => {
    const payload = buildPayload({
      'fileview-themes': { state: { activeThemeId: 'nord', customThemes: [] } },
      'fileview-licence': { state: { key: 'PRO-123' } },
      'unknown-store': { state: { anything: true } },
    });

    expect(Object.keys(payload)).toEqual(['fileview-themes']);
  });
});

describe('reading state back', () => {
  it('filters what the server returns, not just what it sends', async () => {
    const { transport } = fakeTransport([
      {
        body: [
          {
            state: {
              'fileview-themes': { state: { activeThemeId: 'nord', injected: 'from elsewhere' } },
              'fileview-recent-files': { state: { files: ['secret.json'] } },
            },
          },
        ],
      },
    ]);

    const pulled = await pullState(CONFIG, SESSION, transport);

    // The server is not the authority on what belongs on this device. A row
    // written by an older client — or by anything else holding this token —
    // must not be able to introduce a key the allow-list does not name.
    expect(pulled).toEqual({ 'fileview-themes': { state: { activeThemeId: 'nord' } } });
  });

  it('returns null when the user has nothing stored', async () => {
    const { transport } = fakeTransport([{ body: [] }]);

    expect(await pullState(CONFIG, SESSION, transport)).toBeNull();
  });

  it('returns null on an error rather than throwing into the app', async () => {
    const { transport } = fakeTransport([{ status: 500 }]);

    await expect(pullState(CONFIG, SESSION, transport)).resolves.toBeNull();
  });

  it('can delete everything stored for the user', async () => {
    const { transport, calls } = fakeTransport([{ status: 204 }]);

    expect(await deleteState(CONFIG, SESSION, transport)).toBe(true);
    expect(calls[0]?.init?.method).toBe('DELETE');
    // PostgREST rejects an unfiltered DELETE with 21000 regardless of what RLS
    // would have permitted, so the filter is required rather than defensive.
    expect(calls[0]?.url).toContain(`user_id=eq.${SESSION.userId}`);
  });
});

describe('recovery', () => {
  it('links an email to the anonymous identity without changing the user', async () => {
    const { transport, calls } = fakeTransport([{ status: 200 }]);

    expect(await linkEmail(CONFIG, SESSION, 'someone@example.test', transport)).toBe(true);

    expect(calls[0]?.url).toContain('/auth/v1/user');
    expect(calls[0]?.init?.method).toBe('PUT');
    // Authenticated as the existing user: this attaches an email to the account
    // that already holds the data, rather than creating a second one.
    const headers = calls[0]?.init?.headers as Record<string, string> | undefined;
    expect(headers?.Authorization).toBe('Bearer access');
  });

  it('reports failure rather than pretending the account is recoverable', async () => {
    const { transport } = fakeTransport([{ status: 422 }]);

    // Telling someone their data is recoverable when it is not is worse than
    // telling them it is not.
    expect(await linkEmail(CONFIG, SESSION, 'taken@example.test', transport)).toBe(false);
  });
});

describe('naming the row', () => {
  /**
   * The failure found on first real contact. Without `user_id` the insert
   * leaves the primary key null, `auth.uid() = user_id` is false, and Postgres
   * refuses the row with 42501 — a rejection no fake transport would produce.
   */
  it('sends the user id, or the policy has nothing to match', async () => {
    const { transport, calls } = fakeTransport([{ status: 201 }]);

    await pushState(
      CONFIG,
      SESSION,
      { 'fileview-views': { state: { splitMode: 'off' } } },
      transport,
    );

    const body = JSON.parse(String(calls[0]?.init?.body)) as { user_id?: string };
    expect(body.user_id).toBe(SESSION.userId);
  });

  it('refuses a token with no subject rather than guessing one', async () => {
    const noSub = [
      'h',
      Buffer.from(JSON.stringify({ role: 'authenticated' })).toString('base64url'),
      's',
    ].join('.');
    const { transport } = fakeTransport([
      { body: { access_token: noSub, refresh_token: 'r', expires_in: 3600 } },
    ]);

    expect(await signInAnonymously(CONFIG, transport)).toBeNull();
  });
});
