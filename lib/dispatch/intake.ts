/**
 * Dispatch intake (v4.1 brief §8.3.2, S9).
 *
 * The endpoint is a *service*, not a stored mailbox: it validates a dispatch
 * (email + message), passes it through an accessible honeypot, rate-limits it
 * per hashed client IP, and forwards it to a delivery webhook configured by
 * the operator (`DISPATCH_WEBHOOK_URL`). Nothing is persisted here — no
 * database, no logs of content, no cookies — which is what lets the site keep
 * its "no form that quietly stores your address" promise while still offering
 * a real, implementable POST endpoint instead of only issue links.
 *
 * When no webhook is configured the endpoint answers 503
 * (`dispatch_not_configured`) rather than pretending to deliver.
 */

export const DISPATCH_LIMITS = {
  emailMax: 254,
  messageMin: 1,
  messageMax: 5000,
  /** Refuse oversized bodies before parsing them. */
  bodyMax: 64 * 1024,
  /** Hidden form field; non-empty means a bot filled what humans cannot see. */
  honeypotField: 'website',
} as const;

/** Deliberately permissive-but-shape-checked: the delivery backend owns final acceptance. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface DispatchPayload {
  email: string;
  message: string;
  /** True when the hidden honeypot field was filled. */
  honeypot: boolean;
}

export type IntakeResult =
  | { ok: true; payload: DispatchPayload }
  | { ok: false; status: number; code: string };

const fail = (status: number, code: string): IntakeResult => ({ ok: false, status, code });

function field(value: FormData | Record<string, unknown>, name: string): string {
  const raw = value instanceof FormData ? value.get(name) : value[name];
  return typeof raw === 'string' ? raw : '';
}

/**
 * Parse and validate a dispatch request body (JSON or form-encoded).
 * Validation errors carry stable codes and never echo submitted content.
 */
export async function parseDispatchRequest(request: Request): Promise<IntakeResult> {
  const contentType = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const isJson = contentType === 'application/json' || contentType.endsWith('+json');
  const isForm = contentType === 'application/x-www-form-urlencoded';
  if (!isJson && !isForm) return fail(415, 'unsupported_media_type');

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(declared) && declared > DISPATCH_LIMITS.bodyMax) return fail(413, 'payload_too_large');

  let body: string;
  try {
    body = await request.text();
  } catch {
    return fail(400, 'unreadable_body');
  }
  if (new TextEncoder().encode(body).byteLength > DISPATCH_LIMITS.bodyMax) return fail(413, 'payload_too_large');

  let parsed: FormData | Record<string, unknown>;
  if (isForm) {
    try {
      parsed = Object.fromEntries(new URLSearchParams(body));
    } catch {
      return fail(400, 'malformed_body');
    }
  } else {
    try {
      const json: unknown = JSON.parse(body);
      if (typeof json !== 'object' || json === null || Array.isArray(json)) return fail(400, 'malformed_body');
      parsed = json as Record<string, unknown>;
    } catch {
      return fail(400, 'malformed_body');
    }
  }

  const honeypot = field(parsed, DISPATCH_LIMITS.honeypotField).trim().length > 0;
  const email = field(parsed, 'email').trim();
  const message = field(parsed, 'message').trim();

  if (email.length === 0 || email.length > DISPATCH_LIMITS.emailMax || !EMAIL_SHAPE.test(email)) {
    return fail(400, 'invalid_email');
  }
  if (message.length < DISPATCH_LIMITS.messageMin || message.length > DISPATCH_LIMITS.messageMax) {
    return fail(400, 'invalid_message');
  }
  return { ok: true, payload: { email, message, honeypot } };
}

export type DeliveryResult = 'delivered' | 'not-configured' | 'upstream-error';

/**
 * Forward an accepted dispatch to the operator's webhook. Transient only:
 * no credentials, no redirects, bounded wait, and the message content leaves
 * the platform exactly once, to the configured destination.
 */
export async function deliverDispatch(
  payload: Pick<DispatchPayload, 'email' | 'message'>,
  options: {
    webhookUrl?: string;
    fetcher?: typeof fetch;
    timeoutMs?: number;
    now?: Date;
  } = {},
): Promise<DeliveryResult> {
  const webhookUrl = options.webhookUrl?.trim();
  if (!webhookUrl) return 'not-configured';
  let parsed: URL;
  try {
    parsed = new URL(webhookUrl);
  } catch {
    return 'not-configured';
  }
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1')) {
    // Delivery targets must be HTTPS; the http exception exists only for
    // local development and workerd preview testing.
    return 'not-configured';
  }
  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await fetcher(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email: payload.email,
        message: payload.message,
        dispatchedAt: (options.now ?? new Date()).toISOString(),
        origin: 'researchwith.me/api/dispatch',
      }),
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
    return response.ok ? 'delivered' : 'upstream-error';
  } catch {
    return 'upstream-error';
  }
}
