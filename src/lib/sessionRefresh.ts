import { getCsrfToken, getSession } from 'next-auth/react';
import type { Session } from 'next-auth';

/**
 * Browser-side half of token refresh.
 *
 * Why not `useSession().update()`: it flips the whole SessionProvider into "loading" while it runs, which would replace the
 * dashboard with a loading screen (and throw away whatever someone is typing) every few minutes. This talks to Auth.js's
 * own session endpoint directly instead; the endpoint, the cookie and the server-side refresh logic are the same.
 */

/** What the browser needs to know about its sign-in, kept outside the SessionProvider so refreshing never makes the app flash. */
export interface LiveAuth {
  accessToken: string;
  /** Browser-clock time the access token expires (server-measured time left + now, so clock skew does not matter). */
  expiresAtLocal: number;
  refreshable: boolean;
  /** Full lifetime of one access token (sets how early to refresh). */
  lifetimeMs?: number;
  error?: 'RefreshAccessTokenError';
}

export const liveFrom = (s: Session): LiveAuth => ({
  accessToken: s.accessToken,
  expiresAtLocal: s.accessTokenExpiresInMs === undefined ? Number.POSITIVE_INFINITY : Date.now() + s.accessTokenExpiresInMs,
  refreshable: !!s.refreshable,
  lifetimeMs: s.accessTokenLifetimeMs,
  error: s.error,
});

/**
 * How long before expiry to refresh: a minute for the usual 15-minute token, but never more than a quarter of the lifetime,
 * so a deliberately short token (say 30 seconds) does not make the browser refresh in a loop.
 */
export const refreshLeadMs = (lifetimeMs?: number): number => Math.min(60_000, Math.max(2_000, (lifetimeMs ?? 900_000) * 0.25));
/** Random spread added to the lead so many tabs and devices do not call the API in the same instant. */
export const refreshJitterMs = (lifetimeMs?: number): number => Math.min(15_000, (lifetimeMs ?? 900_000) * 0.1);

/** Asks the server to refresh the sign-in. `null` = the request failed (offline, server down): nothing changed, retry later. */
export async function postSessionRefresh(force: boolean): Promise<Session | null | 'signed-out'> {
  try {
    const csrfToken = await getCsrfToken();
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ csrfToken, data: { refresh: true, force } }),
    });
    if (!res.ok) return null;
    const session = (await res.json()) as Session | null;
    return session && session.user ? session : 'signed-out'; // no session any more: the cookie is gone or invalid
  } catch {
    return null;
  }
}

/** Reads the shared cookie's current session without rotating anything (another tab may already have refreshed). */
export async function peekSession(): Promise<Session | null> {
  try {
    return await getSession({ broadcast: false });
  } catch {
    return null;
  }
}
