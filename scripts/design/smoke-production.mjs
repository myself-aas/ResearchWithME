import { checkAuthMd } from './check-auth-md.mjs';
import { checkMarkdown } from '../design/check-markdown.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { withProductionServer } from './production-server.mjs';
import { readFileSync } from 'node:fs';

const routes = ['/', '/blog', '/tags', '/about', '/search', '/assistant', '/lab/genui', '/rss.xml', '/feed.json', '/llms.txt', '/robots.txt', '/ads.txt', '/sitemap.xml', '/search-index.json', '/blog/welcome-to-the-new-researchwithme', '/blog/welcome-to-the-new-researchwithme/markdown', '/.well-known/security.txt'];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkRoutes(origin) {
  for (const route of routes) {
    const response = await fetch(origin + route, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    assert(response.status === 200, `${route}: expected 200, received ${response.status}`);
    await response.arrayBuffer();
    console.log(`PASS ${route}`);
  }
}

async function checkHeaders(origin) {
  const response = await fetch(origin, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
  assert(response.headers.get('content-signal') === 'search=yes, ai-input=yes, ai-train=yes', 'Missing or changed Content-Signal.');
  assert(response.headers.get('cache-control')?.includes('no-store'), 'Negotiated HTML must not be cached.');
  assert(response.headers.has('strict-transport-security'), 'Missing HSTS.');
}

async function checkSearchPayload(origin) {
  // Native fetch decodes gzip; curl's size_download is the on-wire measurement.
  const measured = spawnSync('curl', ['--fail', '--silent', '--show-error', '--max-time', '15', '-H', 'Accept-Encoding: gzip', '-o', '/dev/null', '-w', '%{size_download}', `${origin}/search`], { encoding: 'utf8' });
  assert(measured.status === 0, `Search payload request failed: ${measured.stderr}`);
  const searchBytes = Number(measured.stdout);
  assert(Number.isFinite(searchBytes) && searchBytes > 0 && searchBytes < 60000, `Search HTML exceeds budget: ${measured.stdout}`);
  const index = await fetch(`${origin}/search-index.json`, { signal: AbortSignal.timeout(15000) });
  assert((await index.arrayBuffer()).byteLength > 0, 'Archive index is empty.');
  console.log(`PASS search payload: ${searchBytes} bytes gzip`);
}

/**
 * Strict CSP certification at the HTTP level (v4.1 brief Gate 7, audit item
 * 3): every executable inline script on the served page must be sanctioned by
 * the served policy (request nonce or build-time SHA-256 hash), external
 * scripts must all be same-origin (sanctioned by 'self'), machine routes must
 * forbid scripts entirely, and markdown negotiation must keep the policy.
 * A stale `csp:gen` manifest fails here — cached pages would lose their
 * scripts — rather than silently shipping a page without JavaScript. The
 * CSP_RUNTIME_HASHES table is re-validated against the *served* pages on
 * every runtime: bundlers transpile differently per target, so a digest that
 * only matches the standalone build's bytes fails loudly on workerd instead
 * of silently blocking a script in production.
 */
const sha256 = (bytes) => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

function cspDirectives(header) {
  const directives = {};
  for (const part of String(header ?? '').split(';')) {
    const [name, ...rest] = part.trim().split(/\s+/);
    if (name) directives[name] = rest;
  }
  return directives;
}

/** Executable inline scripts (JSON-LD and other data blocks are not code). */
function inlineScripts(html) {
  const out = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1];
    if (/\bsrc\s*=/.test(attrs)) continue;
    const type = attrs.match(/\btype\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const kind = (type ? (type[1] ?? type[2] ?? '') : '').trim().toLowerCase();
    if (kind !== '' && !/^(?:text\/javascript|module|application\/javascript)$/.test(kind)) continue;
    out.push({ body: match[2], nonce: (attrs.match(/nonce\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find(Boolean)) ?? null });
  }
  return out;
}

function assertCspCoverage(origin, path, label, { expectNonce } = {}) {
  return fetch(origin + path, { signal: AbortSignal.timeout(15000) }).then(async (response) => {
    const html = await response.text();
    const directives = cspDirectives(response.headers.get('content-security-policy'));
    const scriptSrc = directives['script-src'] ?? [];
    assert(Boolean(html), `${label}: empty page`);
    assert(!scriptSrc.includes("'unsafe-inline'") && !scriptSrc.includes("'unsafe-eval'"), `${label}: script-src must not allow inline/eval`);
    assert(scriptSrc.includes("'self'"), `${label}: script-src must include 'self' for same-origin chunks`);
    assert(!scriptSrc.includes("'strict-dynamic'"), `${label}: strict-dynamic would ignore 'self' and block cached chunk tags`);
    assert(scriptSrc.includes("'wasm-unsafe-eval'"), `${label}: script-src must keep wasm-unsafe-eval`);
    const hashes = new Set(scriptSrc.filter(s => s.startsWith("'sha256-")).map(s => s.slice(1, -1)));
    const nonces = new Set(scriptSrc.filter(s => s.startsWith("'nonce-")).map(s => s.slice(7, -1)));
    const inline = inlineScripts(html);
    assert(inline.length > 0, `${label}: no executable inline scripts found`);
    const unsanctioned = inline.filter(s => !(s.nonce && nonces.has(s.nonce)) && !hashes.has(sha256(s.body)));
    assert(unsanctioned.length === 0, `${label}: ${unsanctioned.length}/${inline.length} inline scripts unsanctioned by the served CSP`);
    if (expectNonce) {
      assert(nonces.size === 1, `${label}: expected exactly one request nonce`);
      assert(inline.some(s => s.nonce && nonces.has(s.nonce)), `${label}: expected nonced inline scripts`);
    }
    for (const match of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]+)"/gi)) {
      assert(match[1].startsWith('/') && !match[1].startsWith('//'), `${label}: cross-origin script ${match[1]}`);
    }
    console.log(`PASS csp ${label}: ${inline.length} inline scripts sanctioned, ${scriptSrc.length} sources`);
  });
}

async function checkCsp(origin) {
  await assertCspCoverage(origin, '/', 'landing (prerendered)');
  await assertCspCoverage(origin, '/blog', 'blog index (prerendered)');
  await assertCspCoverage(origin, '/search?q=csp', 'search (dynamic)', { expectNonce: true });
  await assertCspCoverage(origin, '/definitely-not-a-page-csp', '404 (fallback hashes)');
  // The CSP_RUNTIME_HASHES table (generated from the emitted HTML by
  // `npm run csp:gen`) must be a superset of every prerendered page's inline
  // scripts on every runtime: bundlers transpile differently per target
  // (standalone vs workerd), and this is the check that catches a target
  // that re-serializes a script the digest table missed. The table is parsed
  // straight from the generated TypeScript source — no bundler needed.
  const manifestSource = readFileSync(new URL('../../lib/security/csp-manifest.generated.ts', import.meta.url), 'utf8');
  const table = manifestSource.match(/export const CSP_RUNTIME_HASHES[^=]*=\s*\{\s*inline:\s*\[([^\]]*)\]/);
  assert(table, 'CSP_RUNTIME_HASHES table not found in the generated manifest');
  const runtime = new Set(table[1].match(/"[A-Za-z0-9+/]{43}="/g)?.map(t => t.slice(1, -1)) ?? []);
  assert(runtime.size > 0, 'CSP_RUNTIME_HASHES table is empty');
  for (const path of ['/', '/blog', '/definitely-not-a-page-csp']) {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
    const html = await response.text();
    const missing = inlineScripts(html).filter(s => !runtime.has(sha256(s.body).slice(7)));
    assert(missing.length === 0, `${path}: ${missing.length} inline scripts missing from CSP_RUNTIME_HASHES`);
  }
  console.log(`PASS csp runtime table: ${runtime.size} digests cover every prerendered inline script on this runtime`);
  for (const path of ['/api/health', '/feed.json', '/llms.txt', '/ads.txt']) {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
    assert((response.headers.get('content-security-policy') ?? '').includes("script-src 'none'"), `${path}: machine routes must forbid scripts`);
  }
  const markdown = await fetch(origin + '/', { headers: { accept: 'text/markdown' }, signal: AbortSignal.timeout(15000) });
  assert(markdown.headers.get('content-security-policy'), 'markdown negotiation must keep the CSP');
  assert((markdown.headers.get('content-type') ?? '').includes('markdown'), 'markdown negotiation must convert');
}

async function checkDispatch(origin) {
  // The dispatch service must answer its contract, validate input, silently
  // drop honeypot submissions, and rate-limit bursts — all without a delivery
  // webhook configured (CI and local smoke runs set none).
  const post = (body) => fetch(`${origin}/api/dispatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  const contract = await fetch(`${origin}/api/dispatch`, { signal: AbortSignal.timeout(15000) });
  assert(contract.status === 200, `Dispatch contract: expected 200, received ${contract.status}.`);
  assert(contract.headers.get('allow') === 'POST', 'Dispatch contract: missing Allow: POST.');
  const contractBody = await contract.json();
  assert(String(contractBody.rateLimit ?? '').startsWith('5 POSTs'), 'Dispatch contract: missing rate-limit description.');

  const invalid = await post({ email: 'nope', message: 'hi' });
  assert(invalid.status === 400, `Dispatch validation: expected 400, received ${invalid.status}.`);
  assert((await invalid.json()).error === 'invalid_email', 'Dispatch validation: unexpected error code.');

  const honeypot = await post({ email: 'bot@example.invalid', message: 'buy stuff', website: 'http://spam.test' });
  assert(honeypot.status === 202, `Dispatch honeypot: expected 202, received ${honeypot.status}.`);

  const valid = await post({ email: 'smoke@example.invalid', message: 'Production smoke-test dispatch.' });
  assert([202, 502, 503].includes(valid.status), `Dispatch delivery: unexpected status ${valid.status}.`);
  assert(valid.headers.get('ratelimit-limit') === '5', 'Dispatch: missing RateLimit-Limit header.');

  // Burst until refused: the fixed window allows 5 POSTs per 10 minutes per
  // hashed client, and the smoke server is freshly started on every run.
  let limited = null;
  for (let i = 0; i < 12; i += 1) {
    const response = await post({ email: `burst-${i}@example.invalid`, message: 'rate-limit probe' });
    if (response.status === 429) { limited = response; break; }
    await response.arrayBuffer();
  }
  assert(limited, 'Dispatch rate limit: 429 never triggered within 12 POSTs.');
  assert(Number(limited.headers.get('retry-after')) > 0, 'Dispatch rate limit: 429 without Retry-After.');
  console.log('PASS dispatch: contract, validation, honeypot, delivery, rate limit');
}

function checkBrowser(origin) {
  const result = spawnSync('npm', ['run', 'design:browser'], {
    stdio: 'inherit', env: { ...process.env, DESIGN_BASE_URL: origin }, timeout: 300000,
  });
  assert(result.status === 0, `Browser checks failed: ${result.error?.message ?? result.status}`);
}

await withProductionServer(async origin => {
  await checkRoutes(origin);
  await checkMarkdown(origin);
  await checkAuthMd(origin);
  await checkHeaders(origin);
  await checkSearchPayload(origin);
  await checkCsp(origin);
  await checkDispatch(origin);
  checkBrowser(origin);
}, { port: 3100 });
