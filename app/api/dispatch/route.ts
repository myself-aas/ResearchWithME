import { deliverDispatch, parseDispatchRequest } from '@/lib/dispatch/intake';
import {
  checkRateLimit,
  clientIpFromHeaders,
  createRateLimitStore,
  hashClientIp,
  rateLimitSalt,
  DISPATCH_RATE_LIMIT,
} from '@/lib/dispatch/rate-limit';

/**
 * POST /api/dispatch — the dispatch service (v4.1 brief §8.3.2, S9).
 *
 * A service, not a mailbox: validate → rate-limit → forward to the operator's
 * delivery webhook (`DISPATCH_WEBHOOK_URL`). The request body is never stored
 * and never logged. Without a configured webhook the endpoint answers 503
 * `dispatch_not_configured` instead of pretending to deliver.
 *
 * Rate limiting is two-tiered:
 *   1. Cloudflare edge rule (authoritative): 5 POSTs / 10 min / client IP.
 *   2. This handler (defense in depth, works off-Cloudflare too): fixed
 *      10-minute window per daily-salted SHA-256 hash of the client IP — no
 *      raw IP is ever persisted, and only one Map entry per client exists in
 *      the isolate at a time.
 *
 * The contact page stays form-free by design; this endpoint exists for
 * agents and clients that need a programmatic dispatch channel, and is
 * documented in the api-catalog (`/.well-known/api-catalog`).
 */
export const dynamic = 'force-dynamic';

/** One store per isolate; best-effort by design (see lib/dispatch/rate-limit.ts). */
const store = createRateLimitStore();

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });

export async function POST(request: Request) {
  const ip = clientIpFromHeaders(request.headers);
  const key = await hashClientIp(ip, rateLimitSalt());
  const decision = checkRateLimit(store, key);
  const limitHeaders = {
    'RateLimit-Limit': String(DISPATCH_RATE_LIMIT.limit),
    'RateLimit-Remaining': String(decision.remaining),
    'RateLimit-Policy': `${DISPATCH_RATE_LIMIT.limit};w=${DISPATCH_RATE_LIMIT.windowMs / 1000}`,
  };

  if (!decision.allowed) {
    return json(
      {
        error: 'rate_limited',
        message: `Too many dispatch attempts. Retry in ${decision.retryAfterSeconds}s.`,
      },
      429,
      { ...limitHeaders, 'Retry-After': String(decision.retryAfterSeconds) },
    );
  }

  const parsed = await parseDispatchRequest(request);
  if (!parsed.ok) {
    return json({ error: parsed.code }, parsed.status, limitHeaders);
  }

  // Honeypot filled: the submission came from a bot. Answer the way a
  // successful delivery would, so bots learn nothing, but deliver nothing.
  if (parsed.payload.honeypot) {
    return json({ status: 'accepted', delivered: true }, 202, limitHeaders);
  }

  const delivery = await deliverDispatch(parsed.payload, {
    webhookUrl: process.env.DISPATCH_WEBHOOK_URL,
  });
  if (delivery === 'not-configured') {
    return json(
      {
        error: 'dispatch_not_configured',
        message: 'The dispatch delivery endpoint is not configured on this deployment.',
      },
      503,
      limitHeaders,
    );
  }
  if (delivery === 'upstream-error') {
    return json(
      { error: 'dispatch_delivery_failed', message: 'Delivery could not be completed; please retry.' },
      502,
      limitHeaders,
    );
  }
  return json({ status: 'accepted', delivered: true }, 202, limitHeaders);
}

export function GET() {
  return json(
    {
      methods: ['POST'],
      fields: {
        email: 'Required. Reply-to address for the dispatch.',
        message: 'Required, 1–5000 characters.',
        website: 'Optional hidden field. Must stay empty; non-empty is silently dropped.',
      },
      contentType: 'application/json or application/x-www-form-urlencoded',
      rateLimit: `${DISPATCH_RATE_LIMIT.limit} POSTs / ${DISPATCH_RATE_LIMIT.windowMs / 60000} min per client (hashed)`,
    },
    200,
    { Allow: 'POST' },
  );
}
