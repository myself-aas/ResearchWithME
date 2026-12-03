import { checkMarkdown } from '../design/check-markdown.mjs';
import { spawnSync } from 'node:child_process';
import { withProductionServer } from './production-server.mjs';

const routes = ['/', '/blog', '/tags', '/about', '/search', '/assistant', '/lab/genui', '/rss.xml', '/feed.json', '/llms.txt', '/robots.txt', '/sitemap.xml', '/search-index.json', '/blog/welcome-to-the-new-researchwithme', '/blog/welcome-to-the-new-researchwithme/markdown', '/.well-known/security.txt'];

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
  await checkHeaders(origin);
  await checkSearchPayload(origin);
  await checkDispatch(origin);
  checkBrowser(origin);
}, { port: 3100 });
