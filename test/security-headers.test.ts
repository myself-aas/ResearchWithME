import { describe, expect, it } from 'vitest';
import {
  contentSecurityPolicy,
  createSecurityHeaders,
  MACHINE_ROUTES_CSP,
  scriptSrc,
} from '@/lib/security/headers';
import { THEME_INIT_SCRIPT, themeInitScriptHash } from '@/lib/theme';

const headerMap = () => new Map(createSecurityHeaders().map(header => [header.key, header.value]));

describe('first-party security and isolation headers', () => {
  it('requires cross-origin isolation and same-origin resource delivery', () => {
    const headers = headerMap();
    expect(headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(headers.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    expect(headers.get('X-DNS-Prefetch-Control')).toBe('off');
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
  it('permits only self-hosted, nonced, WASM-compiled and hashed scripts in production', () => {
    const policy = contentSecurityPolicy({ nonce: 'test-nonce', scriptHashes: ['test-hash'] });
    expect(policy).toContain("script-src 'self' 'nonce-test-nonce' 'wasm-unsafe-eval' 'sha256-test-hash'");
    // The strictness: no unsafe-inline/unsafe-eval, and no strict-dynamic
    // (it would make browsers ignore 'self' and block the cached chunk tags
    // that prerendered pages serve — see lib/security/headers.ts).
    expect(scriptSrc()).not.toContain('unsafe-inline');
    expect(scriptSrc()).not.toContain("'unsafe-eval'");
    expect(scriptSrc()).not.toContain('strict-dynamic');
    expect(scriptSrc({ nonce: 'n' })).toContain("'self'");
    // The rest of the production policy is unchanged and still strict.
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("img-src 'self' data:");
    expect(policy).toContain("worker-src 'self' blob:");
    expect(policy).toContain("frame-src 'none'");
    expect(policy).toContain("'wasm-unsafe-eval'");
    expect(policy).not.toContain('https:');
    // Inline styles remain until the token migration retires them.
    expect(policy).toContain("style-src 'self' 'unsafe-inline'");
  });

  it('keeps the permissive legacy script policy in development only', () => {
    const policy = contentSecurityPolicy({ development: true });
    expect(policy).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'");
    expect(contentSecurityPolicy({ development: true })).not.toContain('nonce-');
    expect(contentSecurityPolicy()).not.toContain('nonce-');
  });

  it('hashes the theme boot script from the exact rendered constant', async () => {
    // The hash must be derived from the same serialized constant the layout
    // renders, never a pinned copy: bundler minification differs per target,
    // so a hardcoded digest would be wrong somewhere. The production smoke
    // run asserts the served page's inline scripts actually satisfy the
    // served CSP (hash/nonce coverage), which is the drift-proof check.
    const expected = await (async () => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(THEME_INIT_SCRIPT));
      return btoa(String.fromCharCode(...new Uint8Array(digest)));
    })();
    expect(await themeInitScriptHash()).toBe(expected);
    expect(await themeInitScriptHash()).toBe(expected); // deterministic
    expect(contentSecurityPolicy({ nonce: 'n', scriptHashes: [expected] })).toContain(`'sha256-${expected}'`);
    expect(THEME_INIT_SCRIPT).toContain("dataset.js='true'");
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
