import { expect, test } from '@playwright/test';

/**
 * Strict CSP certification (v4.1 brief Gate 7: zero CSP violations across
 * static and hydrated routes; audit item 3).
 *
 * The policy is per-request (`middleware.ts`): a nonce for whatever Next
 * renders at request time, build-time SHA-256 hashes for the prerendered
 * pages' cached inline scripts (`lib/security/csp-manifest.generated.ts`),
 * `'self'` for the same-origin chunks, and `wasm-unsafe-eval` for optional
 * WebAssembly — with no `'unsafe-inline'` and no `'unsafe-eval'` anywhere.
 *
 * These specs assert the browser agrees: no violation may reach the console,
 * the pre-paint theme script must run (proving hash/nonce coverage of inline
 * scripts), and the RSC flight array must exist (proving the flight scripts
 * were sanctioned too). A stale hash manifest fails here loudly instead of
 * silently shipping a page without JavaScript.
 */

const routes: { path: string; status?: number }[] = [
  { path: '/' },
  { path: '/blog/welcome-to-the-new-researchwithme' },
  { path: '/lab/genui' },
  { path: '/assistant' },
  { path: '/search?q=benchmark' },
  { path: '/definitely-not-a-page', status: 404 },
];

for (const { path, status } of routes) {
  test(`CSP: ${path} loads with zero violations and working boot scripts`, async ({ page }) => {
    await page.route('https://pagead2.googlesyndication.com/**', route =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
    );
    const violations: string[] = [];
    const errors: string[] = [];
    page.on('console', message => {
      if (message.text().includes('Content Security Policy')) violations.push(message.text());
    });
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status(), path).toBe(status ?? 200);

    // Wait for hydration-relevant globals rather than networkidle: the 404
    // page streams slowly, and 'load' plus this check is the real signal.
    await page.waitForFunction(() => document.documentElement.dataset.js === 'true' && typeof (window as unknown as { __next_f?: unknown }).__next_f !== 'undefined', null, { timeout: 15000 });
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(['reme-light', 'reme-dark'], path).toContain(theme);

    expect(violations, path).toEqual([]);
    expect(errors, path).toEqual([]);
  });
}

test('CSP: served policy is strict on an HTML route', async ({ page, baseURL }) => {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  const response = await page.goto('/');
  const policy = response?.headers()['content-security-policy'] ?? '';
  expect(policy).toBeTruthy();
  const scriptSrc = policy.split(';').map(part => part.trim()).find(part => part.startsWith('script-src')) ?? '';
  expect(scriptSrc).toContain("'self'");
  expect(scriptSrc).toMatch(/'nonce-[^']+'/);
  expect(scriptSrc).toContain("'wasm-unsafe-eval'");
  expect(scriptSrc).toMatch(/'sha256-[^']+'/);
  expect(scriptSrc).toContain('https://pagead2.googlesyndication.com');
  expect(scriptSrc).not.toContain("'unsafe-inline'");
  expect(scriptSrc).not.toContain("'unsafe-eval'");
  expect(scriptSrc).not.toContain('strict-dynamic');
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("object-src 'none'");

  const assistant = await page.goto('/assistant');
  const assistantPolicy = assistant?.headers()['content-security-policy'] ?? '';
  expect(assistantPolicy).not.toContain('googlesyndication');
  expect(assistantPolicy).toContain("frame-src 'none'");
  expect(baseURL).toBeTruthy();
});

test('CSP: machine routes forbid scripts entirely', async ({ request }) => {
  for (const path of ['/api/health', '/feed.json', '/llms.txt', '/ads.txt']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()['content-security-policy'] ?? '', path).toContain("script-src 'none'");
  }
});
