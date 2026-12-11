import type { JWT } from 'next-auth/jwt';

/**
 * Server-side half of token refresh (runs inside NextAuth's session route, never in the browser, so the refresh token
 * stays in the encrypted httpOnly cookie).
 *
 * Failure handling matters more than the happy path:
 *  - the API says "no" (401/403/400/404): the session is over for good  -> `error` is set and the person is sent to sign in;
 *  - the API cannot be reached, is overloaded (429) or errors (5xx)      -> NOTHING is changed; the browser retries later.
 *    A flaky network must never sign someone out.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4200';
const TIMEOUT_MS = 10_000;

type Fresh = Pick<JWT, 'accessToken' | 'refreshToken' | 'accessTokenExpires' | 'accessTokenLifetimeMs' | 'refreshTokenExpires'>;

/** Refreshes already in progress in this server process, keyed by the refresh token they started from. */
const inflight = new Map<string, Promise<Fresh | 'denied' | null>>();
/** Result of a refresh that just finished: a second request still carrying the OLD token gets the same answer instead of rotating again. */
const recent = new Map<string, { at: number; fresh: Fresh }>();
const RECENT_MS = 15_000;

const remember = (oldToken: string, fresh: Fresh) => {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > RECENT_MS) recent.delete(k);
  recent.set(oldToken, { at: now, fresh });
};

const callApi = async (token: JWT): Promise<Fresh | 'denied' | null> => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token.tenantSlug ? { 'X-Tenant-Slug': token.tenantSlug } : {}) },
      body: JSON.stringify({ refreshToken: token.refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) {
      const body = await res.json();
      const d = body?.data ?? body;
      if (typeof d?.token !== 'string' || typeof d?.refreshToken !== 'string') return null; // malformed answer: treat as transient
      return {
        accessToken: d.token,
        refreshToken: d.refreshToken,
        accessTokenExpires: Date.now() + (Number(d.expiresIn) || 900) * 1000,
        accessTokenLifetimeMs: (Number(d.expiresIn) || 900) * 1000,
        refreshTokenExpires: d.refreshExpiresAt ? Date.parse(d.refreshExpiresAt) : undefined,
      };
    }
    // Refused: the token is unknown, used, revoked, expired, or belongs to a deactivated person.
    if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) return 'denied';
    return null;
  } catch {
    return null; // offline, DNS, timeout
  }
};

export async function refreshAccessToken(token: JWT): Promise<JWT> {
  const old = token.refreshToken;
  if (!old || token.error) return token;

  const cached = recent.get(old);
  if (cached && Date.now() - cached.at < RECENT_MS) return { ...token, ...cached.fresh, error: undefined };

  let pending = inflight.get(old);
  if (!pending) {
    pending = callApi(token).finally(() => inflight.delete(old));
    inflight.set(old, pending);
  }
  const result = await pending;

  if (result === 'denied') return { ...token, error: 'RefreshAccessTokenError' };
  if (!result) return token;
  remember(old, result);
  return { ...token, ...result, error: undefined };
}

/** Best effort: tells the API this sign-in is over, using the refresh token only the server holds. */
export async function revokeRefreshToken(token: Partial<JWT> | null | undefined): Promise<void> {
  if (!token?.refreshToken) return;
  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token.tenantSlug ? { 'X-Tenant-Slug': token.tenantSlug } : {}) },
      body: JSON.stringify({ refreshToken: token.refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // the session simply expires on its own
  }
}
