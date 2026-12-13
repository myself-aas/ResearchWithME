/** Check the public, self-contained agent auth contract over the actual runtime. */
export async function checkAuthMd(origin) {
  const response = await fetch(`${origin}/auth.md`, {
    redirect: 'manual', signal: AbortSignal.timeout(15000),
  });
  if (response.status !== 200) throw new Error(`auth.md: expected HTTP 200, got ${response.status}`);
  if (!/^text\/markdown(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('auth.md: expected text/markdown');
  }
  const body = await response.text();
  for (const [label, pattern] of [
    ['H1', /^#\s+[^\n]*auth\.md\b/im],
    ['audience', /## Agent audience/i],
    ['registration', /No registration or provisioning is required/i],
    ['access methods', /Anonymous HTTP GET/i],
    ['credential use', /No credentials are used, issued, or accepted for agent access/i],
  ]) {
    if (!pattern.test(body)) throw new Error(`auth.md: missing ${label}`);
  }
  console.log('PASS auth.md: HTTP 200 Markdown, anonymous access and registration contract.');
}
