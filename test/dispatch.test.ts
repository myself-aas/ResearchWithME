import { describe, expect, it, vi } from 'vitest';
import {
  deliverDispatch,
  DISPATCH_LIMITS,
  parseDispatchRequest,
} from '@/lib/dispatch/intake';
import {
  checkRateLimit,
  clientIpFromHeaders,
  createRateLimitStore,
  hashClientIp,
  rateLimitSalt,
  DISPATCH_RATE_LIMIT,
} from '@/lib/dispatch/rate-limit';

const request = (init: RequestInit) =>
  new Request('https://researchwith.me/api/dispatch', { method: 'POST', ...init });

const jsonRequest = (body: unknown) =>
  request({
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const formRequest = (body: Record<string, string>) =>
  request({
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  });

describe('dispatch intake validation', () => {
  it('accepts a valid JSON dispatch', async () => {
    const result = await parseDispatchRequest(jsonRequest({ email: 'reader@example.com', message: 'A question about the corpus.' }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.email).toBe('reader@example.com');
      expect(result.payload.honeypot).toBe(false);
    }
  });

  it('accepts form-encoded bodies and reports a filled honeypot', async () => {
    const result = await parseDispatchRequest(formRequest({ email: 'r@e.com', message: 'hello', website: 'http://spam.test' }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.honeypot).toBe(true);
  });

  it('rejects missing, malformed, and oversized fields with stable codes', async () => {
    const cases: [Request, string][] = [
      [jsonRequest({ message: 'hi' }), 'invalid_email'],
      [jsonRequest({ email: 'not-an-email', message: 'hi' }), 'invalid_email'],
      [jsonRequest({ email: 'r@e.com' }), 'invalid_message'],
      [jsonRequest({ email: 'r@e.com', message: '   ' }), 'invalid_message'],
      [jsonRequest({ email: `${'a'.repeat(300)}@e.com`, message: 'hi' }), 'invalid_email'],
      [jsonRequest({ email: 'r@e.com', message: 'x'.repeat(DISPATCH_LIMITS.messageMax + 1) }), 'invalid_message'],
      [jsonRequest(['array']), 'malformed_body'],
      [jsonRequest(null), 'malformed_body'],
      [request({ headers: { 'Content-Type': 'application/json' }, body: '{oops' }), 'malformed_body'],
      [request({ headers: { 'Content-Type': 'text/plain' }, body: 'hi' }), 'unsupported_media_type'],
      [request({ method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': String(DISPATCH_LIMITS.bodyMax + 1) } }), 'payload_too_large'],
    ];
    for (const [req, code] of cases) {
      const result = await parseDispatchRequest(req);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe(code);
    }
  });

  it('rejects bodies larger than the intake limit even without a Content-Length header', async () => {
    const oversized = 'x'.repeat(DISPATCH_LIMITS.bodyMax + 16);
    const result = await parseDispatchRequest(
      jsonRequest({ email: 'r@e.com', message: oversized }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('payload_too_large');
  });
});

describe('dispatch rate limiting', () => {
  it('allows up to the limit inside a fixed window, then refuses with Retry-After', () => {
    const store = createRateLimitStore();
    const now = Date.UTC(2026, 10, 22, 12, 5, 0); // inside a stable window
    for (let i = 0; i < DISPATCH_RATE_LIMIT.limit; i += 1) {
      const decision = checkRateLimit(store, 'client-a', { now });
      expect(decision.allowed).toBe(true);
      expect(decision.remaining).toBe(DISPATCH_RATE_LIMIT.limit - i - 1);
    }
    const blocked = checkRateLimit(store, 'client-a', { now: now + 1000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(DISPATCH_RATE_LIMIT.windowMs / 1000);
  });

  it('admits again once the window rolls over', () => {
    const store = createRateLimitStore();
    const now = Date.UTC(2026, 10, 22, 12, 5, 0);
    for (let i = 0; i < DISPATCH_RATE_LIMIT.limit; i += 1) checkRateLimit(store, 'client-b', { now });
    expect(checkRateLimit(store, 'client-b', { now: now + 1 }).allowed).toBe(false);
    const nextWindow = now + DISPATCH_RATE_LIMIT.windowMs;
    expect(checkRateLimit(store, 'client-b', { now: nextWindow }).allowed).toBe(true);
  });

  it('tracks distinct clients independently', () => {
    const store = createRateLimitStore();
    const now = Date.UTC(2026, 10, 22, 12, 5, 0);
    for (let i = 0; i < DISPATCH_RATE_LIMIT.limit; i += 1) checkRateLimit(store, 'client-c', { now });
    expect(checkRateLimit(store, 'client-d', { now }).allowed).toBe(true);
  });

  it('keys clients by a salted hash, not the raw IP', async () => {
    const ip = '203.0.113.7';
    const salt = rateLimitSalt(new Date('2026-11-22T00:00:00Z'));
    const key = await hashClientIp(ip, salt);
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain(ip);
    expect(salt).toContain('2026-11-22');
    // A rotated (daily) salt must not collide with the same day's salt.
    expect(await hashClientIp(ip, rateLimitSalt(new Date('2026-11-23T00:00:00Z')))).not.toBe(key);
  });

  it('prefers platform IP headers in order and falls back to a shared unknown bucket', () => {
    expect(clientIpFromHeaders(new Headers({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1');
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '2.2.2.2' }))).toBe('2.2.2.2');
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '3.3.3.3, 4.4.4.4' }))).toBe('3.3.3.3');
    expect(clientIpFromHeaders(new Headers())).toBe('unknown');
  });

  it('prunes expired keys instead of growing without bound', () => {
    const store = createRateLimitStore();
    const start = Date.UTC(2026, 10, 22, 12, 0, 0);
    checkRateLimit(store, 'old-client', { now: start });
    const later = start + DISPATCH_RATE_LIMIT.windowMs * 2;
    checkRateLimit(store, 'new-client', { now: later });
    expect(store.hits.size).toBe(1);
  });
});

describe('dispatch delivery webhook', () => {
  const payload = { email: 'r@e.com', message: 'hello' };

  it('reports not-configured when no webhook URL is set', async () => {
    expect(await deliverDispatch(payload, {})).toBe('not-configured');
    expect(await deliverDispatch(payload, { webhookUrl: '  ' })).toBe('not-configured');
  });

  it('refuses non-HTTPS targets except loopback for local preview', async () => {
    expect(await deliverDispatch(payload, { webhookUrl: 'http://webhook.test/hook' })).toBe('not-configured');
    expect(await deliverDispatch(payload, { webhookUrl: 'not a url' })).toBe('not-configured');
    const fetcher = vi.fn(async () => new Response(null, { status: 200 }));
    expect(await deliverDispatch(payload, { webhookUrl: 'http://127.0.0.1:8787/hook', fetcher })).toBe('delivered');
  });

  it('posts a bounded, credential-free request and maps response outcomes', async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 200 }));
    expect(await deliverDispatch(payload, { webhookUrl: 'https://hooks.example/dispatch', fetcher })).toBe('delivered');
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://hooks.example/dispatch');
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('omit');
    expect(init?.redirect).toBe('error');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({ email: payload.email, message: payload.message, origin: 'researchwith.me/api/dispatch' });

    expect(await deliverDispatch(payload, { webhookUrl: 'https://hooks.example/dispatch', fetcher: vi.fn(async () => new Response(null, { status: 500 })) })).toBe('upstream-error');
    expect(await deliverDispatch(payload, { webhookUrl: 'https://hooks.example/dispatch', fetcher: vi.fn(async () => { throw new Error('network down'); }) })).toBe('upstream-error');
  });
});
