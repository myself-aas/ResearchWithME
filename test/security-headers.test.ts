import { describe, expect, it } from 'vitest';
import {
  contentSecurityPolicy,
  createSecurityHeaders,
  MACHINE_ROUTES_CSP,
  scriptSrc,
} from '@/lib/security/headers';
import { THEME_INIT_SCRIPT } from '@/lib/theme';
import { CSP_RUNTIME_HASHES } from '@/lib/security/csp-manifest.generated';

const headerMap = (isolated = false) =>
  new Map(createSecurityHeaders({ isolated }).map(header => [header.key, header.value]));

describe('first-party security and isolation headers', () => {
  it('uses AdSense-compatible headers on public routes and strict cross-origin isolation on /assistant', () => {
    const publicHeaders = headerMap(false);
    expect(publicHeaders.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');
    expect(publicHeaders.get('Cross-Origin-Embedder-Policy')).toBe('unsafe-none');
    expect(publicHeaders.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    expect(publicHeaders.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(publicHeaders.get('X-DNS-Prefetch-Control')).toBe('off');

    const isolatedHeaders = headerMap(true);
    expect(isolatedHeaders.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(isolatedHeaders.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(isolatedHeaders.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    expect(isolatedHeaders.get('Referrer-Policy')).toBe('no-referrer');
  });

  it('no longer ships a static CSP; middleware owns the per-request policy', () => {
    // A static CSP header here would either re-open unsafe-inline or block
    // every nonce-less prerendered page. Its absence is deliberate.
    expect(headerMap().has('Content-Security-Policy')).toBe(false);
    for (const key of ['Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Permissions-Policy', 'Content-Signal']) {
      expect(headerMap().get(key), key).toBeTruthy();
    }
  });
});

describe('strict page CSP (middleware)', () => {
  it('permits only self-hosted, nonced, WASM-compiled and hashed scripts on non-AdSense routes', () => {
    const policy = contentSecurityPolicy({ nonce: 'test-nonce', scriptHashes: ['test-hash'] });
    expect(policy).toContain("script-src 'self' 'nonce-test-nonce' 'wasm-unsafe-eval' 'sha256-test-hash'");
    // The strictness: no unsafe-inline/unsafe-eval, and no strict-dynamic
    // (it would make browsers ignore 'self' and block the cached chunk tags
    // that prerendered pages serve — see lib/security/headers.ts).
    expect(scriptSrc()).not.toContain('unsafe-inline');
    expect(scriptSrc()).not.toContain("'unsafe-eval'");
    expect(scriptSrc()).not.toContain('strict-dynamic');
    expect(scriptSrc({ nonce: 'n' })).toContain("'self'");
    // The rest of the isolated production policy stays strictly first-party.
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("img-src 'self' data:");
    expect(policy).toContain("worker-src 'self' blob:");
    expect(policy).toContain("frame-src 'none'");
    expect(policy).toContain("'wasm-unsafe-eval'");
    expect(policy).not.toContain('https:');
    // Inline styles remain until the token migration retires them.
    expect(policy).toContain("style-src 'self' 'unsafe-inline'");
  });

  it('allows explicit Google AdSense script, frame, image and beacon origins only when adsense is enabled', () => {
    const policy = contentSecurityPolicy({
      nonce: 'test-nonce',
      scriptHashes: ['test-hash'],
      adsense: true,
    });
    expect(policy).toContain('https://pagead2.googlesyndication.com');
    expect(policy).toContain('https://googleads.g.doubleclick.net');
    expect(policy).toContain('https://tpc.googlesyndication.com');
    expect(policy).not.toContain("'unsafe-inline' 'unsafe-eval'");
    expect(scriptSrc({ nonce: 'test-nonce', adsense: true })).not.toContain('unsafe-inline');
    expect(scriptSrc({ nonce: 'test-nonce', adsense: true })).not.toContain("'unsafe-eval'");
    expect(scriptSrc({ nonce: 'test-nonce', adsense: true })).not.toContain('strict-dynamic');
    expect(policy).not.toContain("frame-src 'none'");
  });

  it('keeps the permissive legacy script policy in development only', () => {
    const policy = contentSecurityPolicy({ development: true });
    expect(policy).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'");
    expect(contentSecurityPolicy({ development: true })).not.toContain('nonce-');
    expect(contentSecurityPolicy()).not.toContain('nonce-');
  });

  it('carries the theme boot script in the committed runtime-hash table', async () => {
    const expected = await (async () => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(THEME_INIT_SCRIPT));
      return btoa(String.fromCharCode(...new Uint8Array(digest)));
    })();
    expect(THEME_INIT_SCRIPT).toContain("dataset.js='true'");
    expect(contentSecurityPolicy({ nonce: 'n', scriptHashes: [expected] })).toContain(`'sha256-${expected}'`);
    for (const hash of CSP_RUNTIME_HASHES.inline) {
      expect(hash, 'raw base64 digest').toMatch(/^[A-Za-z0-9+/]{43}=$/);
    }
    expect(CSP_RUNTIME_HASHES.inline.length).toBeGreaterThan(0);
  });

  it('can omit script hashes for rewritten (nonce-only) responses', () => {
    const policy = contentSecurityPolicy({ nonce: 'n', scriptHashes: ['abc'], omitScriptHashes: true });
    expect(policy).toContain("'self'");
    expect(policy).toContain("'nonce-n'");
    expect(policy).not.toContain('sha256-');
    const withHashes = contentSecurityPolicy({ nonce: 'n', scriptHashes: ['abc'] });
    expect(withHashes).toContain("'sha256-abc'");
  });
});

describe('machine-route CSP', () => {
  it('forbids scripts entirely on non-HTML routes', () => {
    expect(MACHINE_ROUTES_CSP).toContain("script-src 'none'");
    expect(MACHINE_ROUTES_CSP).toContain("default-src 'none'");
    expect(MACHINE_ROUTES_CSP).toContain("frame-ancestors 'none'");
    expect(MACHINE_ROUTES_CSP).not.toContain('unsafe');
  });
});
