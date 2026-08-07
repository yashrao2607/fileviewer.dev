import { isSyncable, pickSyncable, SYNCABLE } from './syncable';

/**
 * Talking to Supabase, without Supabase's SDK.
 *
 * `@supabase/supabase-js` is roughly 40 KB gzipped and carries clients for auth,
 * PostgREST, realtime and storage. This feature needs one table, one row, and an
 * anonymous token — so the SDK would be almost entirely dead weight in a bundle
 * that already measures 10 s to largest paint on a throttled connection.
 *
 * There is a second reason, specific to this product. The privacy claim is that
 * the app contacts nothing, and `e2e/privacy.spec.ts` enforces it by watching
 * real requests. A third-party SDK is a standing risk to that: a future version
 * can add an endpoint, a heartbeat or a telemetry call, and the failure would be
 * a dependency bump rather than a decision anyone made. Every request this file
 * makes is one somebody wrote here.
 *
 * Nothing below runs unless both environment variables are set, so the default
 * build contacts no server and the existing privacy test is untouched.
 */

export interface SyncConfig {
  url: string;
  anonKey: string;
}

export interface SyncSession {
  /** The user this token belongs to, from its `sub` claim. */
  userId: string;
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

/** Injectable so tests exercise the real request-building without a network. */
export type Transport = typeof fetch;

/** Refresh this far before expiry, so a slow request does not race the clock. */
const REFRESH_MARGIN_MS = 60_000;

/**
 * Whether sync is available in this build.
 *
 * Both variables, not either: a URL without a key produces requests that fail
 * on every call, which is worse than the feature being absent.
 */
export function syncConfig(): SyncConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  return { url: url.replace(/\/+$/, ''), anonKey };
}

function authHeaders(config: SyncConfig, session?: SyncSession): Record<string, string> {
  return {
    apikey: config.anonKey,
    Authorization: `Bearer ${session?.accessToken ?? config.anonKey}`,
    'Content-Type': 'application/json',
  };
}

/**
 * The `sub` claim out of an access token.
 *
 * Read rather than requested: the row's primary key must be the user id, and
 * asking the server for it would be a second round trip for something already
 * sitting in the token. Not a security boundary — the value is only a claim
 * until Postgres checks it — which is why the policy compares it to
 * `auth.uid()` rather than trusting what the client sends.
 */
function userIdFrom(accessToken: string): string | null {
  const payload = accessToken.split('.')[1];
  if (!payload) return null;

  try {
    const claims = JSON.parse(
      // A JWT payload is base64url; atob wants base64, and the padding the
      // encoder omitted has to be put back.
      atob(
        payload
          .replace(/-/g, '+')
          .replace(/_/g, '/')
          .padEnd(Math.ceil(payload.length / 4) * 4, '='),
      ),
    ) as { sub?: unknown };
    return typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}

function sessionFrom(payload: unknown): SyncSession | null {
  if (payload === null || typeof payload !== 'object') return null;

  const body = payload as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== 'string' || typeof body.refresh_token !== 'string') return null;

  const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 3600;

  const userId = userIdFrom(body.access_token);
  if (!userId) return null;

  return {
    userId,
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

/**
 * Create an anonymous identity.
 *
 * No email, no password, no prompt. Supabase still issues a real user row and a
 * real JWT, which is what makes row-level security work — a generated id kept in
 * local storage would be a bearer token with no expiry, no revocation, and no
 * survival past the storage clear this whole feature exists to survive.
 *
 * Requires anonymous sign-ins to be enabled in the project's auth settings.
 */
export async function signInAnonymously(
  config: SyncConfig,
  transport: Transport = fetch,
): Promise<SyncSession | null> {
  const response = await transport(`${config.url}/auth/v1/signup`, {
    method: 'POST',
    headers: authHeaders(config),
    body: JSON.stringify({ data: {} }),
  });

  if (!response.ok) return null;
  return sessionFrom(await response.json());
}

export async function refreshSession(
  config: SyncConfig,
  session: SyncSession,
  transport: Transport = fetch,
): Promise<SyncSession | null> {
  const response = await transport(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(config),
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });

  if (!response.ok) return null;
  return sessionFrom(await response.json());
}

/** Refresh when the token is close enough to expiry to matter. */
export async function ensureFresh(
  config: SyncConfig,
  session: SyncSession,
  transport: Transport = fetch,
): Promise<SyncSession | null> {
  if (session.expiresAt - Date.now() > REFRESH_MARGIN_MS) return session;
  return refreshSession(config, session, transport);
}

/**
 * Build the payload, taking only what the allow-list permits.
 *
 * The filter happens here, once, on the way out — not at each call site. A
 * caller cannot opt out of it, and a caller that forgets it does not exist.
 */
export function buildPayload(snapshot: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(snapshot)) {
    if (!isSyncable(key)) continue;
    const picked = pickSyncable(key, value);
    if (picked !== null) payload[key] = picked;
  }

  return payload;
}

/** Push the permitted subset. Returns whether the server accepted it. */
export async function pushState(
  config: SyncConfig,
  session: SyncSession,
  snapshot: Record<string, unknown>,
  transport: Transport = fetch,
): Promise<boolean> {
  const state = buildPayload(snapshot);
  if (Object.keys(state).length === 0) return true;

  const response = await transport(`${config.url}/rest/v1/sync_state`, {
    method: 'POST',
    headers: {
      ...authHeaders(config, session),
      // Upsert: one row per user, and the client neither knows nor needs to
      // know whether this is the first write from this device.
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    // `user_id` is the primary key and the column the policy checks. Without
    // it the insert leaves it null, `auth.uid() = user_id` is false, and the
    // row is refused — which is what happened the first time this ran against
    // a real project. Sending it is not a weakening: the policy still compares
    // it to the token's own subject, so a client naming someone else's id is
    // rejected exactly as before.
    body: JSON.stringify({
      user_id: session.userId,
      state,
      updated_at: new Date().toISOString(),
    }),
  });

  return response.ok;
}

/** Fetch this user's row, or null when there is nothing stored yet. */
export async function pullState(
  config: SyncConfig,
  session: SyncSession,
  transport: Transport = fetch,
): Promise<Record<string, unknown> | null> {
  const response = await transport(`${config.url}/rest/v1/sync_state?select=state&limit=1`, {
    headers: authHeaders(config, session),
  });

  if (!response.ok) return null;

  const rows = (await response.json()) as { state?: Record<string, unknown> }[];
  const state = rows[0]?.state;
  if (!state) return null;

  // Filter on the way in as well as out. The server is not the authority on
  // what belongs on this device: a row written by an older client, or by
  // anything else holding this user's token, must not be able to introduce a
  // key the allow-list does not name.
  const accepted: Record<string, unknown> = {};
  for (const entry of SYNCABLE) {
    const value = state[entry.key];
    if (value === undefined) continue;
    const picked = pickSyncable(entry.key, value);
    if (picked !== null) accepted[entry.key] = picked;
  }

  return Object.keys(accepted).length > 0 ? accepted : null;
}

/** Delete everything stored for this user. */
export async function deleteState(
  config: SyncConfig,
  session: SyncSession,
  transport: Transport = fetch,
): Promise<boolean> {
  // Filtered, because PostgREST refuses an unfiltered DELETE outright — it
  // returns 21000, "DELETE requires a WHERE clause", as a guard against a
  // request that would otherwise empty a table. Row-level security would have
  // narrowed this to one row anyway; PostgREST declines to rely on that, and it
  // is right not to.
  const response = await transport(
    `${config.url}/rest/v1/sync_state?user_id=eq.${encodeURIComponent(session.userId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(config, session),
    },
  );

  return response.ok;
}

/**
 * Attach an email to the anonymous identity.
 *
 * The recovery path, and the reason anonymous auth is worth more than a
 * generated device id. Until this is used the account exists only as a token in
 * this browser: clearing site data destroys it, and with it any hope of reaching
 * the row from a second device. That is precisely the failure the whole
 * persistence effort set out to fix, so leaving no way out of it would be
 * building the bug back in one layer up.
 *
 * Deliberately optional and never prompted. Someone who only ever uses one
 * browser gains nothing from an email, and asking for one is the friction the
 * "no sign-in" decision was avoiding.
 *
 * Supabase sends a confirmation; the identity remains anonymous, and the same
 * user id, until the link is followed.
 */
export async function linkEmail(
  config: SyncConfig,
  session: SyncSession,
  email: string,
  transport: Transport = fetch,
): Promise<boolean> {
  const response = await transport(`${config.url}/auth/v1/user`, {
    method: 'PUT',
    headers: authHeaders(config, session),
    body: JSON.stringify({ email }),
  });

  return response.ok;
}
