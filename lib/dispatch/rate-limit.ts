/**
 * Dispatch intake rate limiting (v4.1 brief §8.3.2).
 *
 * The platform gate is a Cloudflare edge rate-limiting rule on `/api/dispatch`
 * (5 POSTs / 10 min per client IP, configured in the dashboard — see
 * docs/design/AUDIT-v4.1.md). This module is the application-level second
 * gate that also works off-Cloudflare (standalone server, workerd preview):
 * a fixed-window counter keyed by a *salted hash* of the client IP, so no raw
 * IP — and therefore no PII — is ever persisted, and the salt rotates daily so
 * keys cannot be linked across days.
 *
 * The store is in-isolate memory: best-effort per Worker instance, which is
 * exactly why the edge rule remains the authoritative limit.
 */

export const DISPATCH_RATE_LIMIT = {
  /** Maximum accepted POSTs per window per hashed client. */
  limit: 5,
  /** Fixed window length in milliseconds (10 minutes). */
  windowMs: 10 * 60 * 1000,
} as const;

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  /** Requests left in the current window for this key. */
  remaining: number;
  /** Whole seconds until the window resets; 0 when allowed. */
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  hits: Map<string, RateLimitEntry>;
}

export function createRateLimitStore(): RateLimitStore {
  return { hits: new Map() };
}

/**
 * Daily salt. Deterministic from the UTC date, so every isolate derives the
 * same hash for the same IP within a day (comparable keys), while nothing
 * linkable survives midnight.
 */
export function rateLimitSalt(now: Date = new Date()): string {
  return `dispatch-${now.toISOString().slice(0, 10)}`;
}

/** SHA-256 hex digest, truncated to 32 chars — enough entropy, small keys. */
export async function hashClientIp(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

/**
 * Client IP from the platform headers, most specific first. Returns
 * 'unknown' when no forwarding header is present; local and preview traffic
 * then shares one conservative bucket instead of bypassing the limiter.
 */
export function clientIpFromHeaders(headers: Headers): string {
  const connecting = headers.get('cf-connecting-ip');
  if (connecting) return connecting.trim();
  const realIp = headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

/**
 * Fixed-window admission. Expired entries for the key are dropped before the
 * increment, and the whole store is pruned whenever it grows past a small cap
 * so a spray of distinct keys cannot accumulate unboundedly in one isolate.
 */
export function checkRateLimit(
  store: RateLimitStore,
  key: string,
  options: { limit?: number; windowMs?: number; now?: number } = {},
): RateLimitDecision {
  const limit = options.limit ?? DISPATCH_RATE_LIMIT.limit;
  const windowMs = options.windowMs ?? DISPATCH_RATE_LIMIT.windowMs;
  const now = options.now ?? Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetAt = windowStart + windowMs;
  const windowKey = `${key}:${windowStart}`;

  for (const [stored, entry] of store.hits) {
    if (entry.resetAt <= now) store.hits.delete(stored);
  }
  if (store.hits.size > 10_000) {
    for (const [stored, entry] of store.hits) {
      if (entry.resetAt <= resetAt) store.hits.delete(stored);
    }
  }

  const entry = store.hits.get(windowKey);
  if (!entry) {
    store.hits.set(windowKey, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  entry.count += 1;
  if (entry.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    };
  }
  return { allowed: true, remaining: limit - entry.count, retryAfterSeconds: 0 };
}
