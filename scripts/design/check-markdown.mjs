/** Exercise negotiation against the real standalone server and workerd. */
export async function checkMarkdown(origin) {
  const fetchPage = (path, accept, extra = {}) => fetch(`${origin}${path}`, {
    headers: { accept, ...extra }, redirect: 'manual', signal: AbortSignal.timeout(30000),
  });
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const article = '/blog/welcome-to-the-new-researchwithme';
  // Both cache orders, including a caller trying to spoof the internal header.
  for (const [path, order] of [[article, ['text/html', 'text/markdown']], ['/about', ['text/markdown', 'text/html']]]) {
    for (const accept of order) {
      const response = await fetchPage(path, accept, { 'x-agent-markdown-target': '//example.com/' });
      const body = await response.text();
      assert(response.status === 200, `${path} ${accept}: received ${response.status}`);
      assert(response.headers.get('content-type')?.includes(accept), `${path}: wrong ${accept} content type`);
      assert(response.headers.get('cache-control')?.includes('no-store'), `${path}: negotiated ${accept} response must not be cached`);
      if (accept === 'text/markdown') assert(response.headers.get('vary')?.toLowerCase().split(',').map(v => v.trim()).includes('accept'), `${path}: Markdown missing Vary: Accept`);
      if (accept === 'text/markdown') assert(/^#\s+\S/m.test(body), `${path}: Markdown lost the page title`);
      else assert(/<h1\b/i.test(body), `${path}: HTML lost the page title`);
    }
  }
  const dedicated = await fetchPage(`${article}/markdown`, 'text/markdown');
  assert(dedicated.status === 200 && dedicated.headers.get('x-robots-tag') === 'noindex', 'Dedicated Markdown route must bypass negotiation');
  assert((await dedicated.text()).includes('canonical:'), 'Dedicated Markdown response is missing its content');
  const disabled = await fetchPage('/about', 'text/markdown;q=0, text/html');
  assert(disabled.headers.get('content-type')?.includes('text/html'), 'q=0 returned Markdown');
  const missing = await fetchPage('/this-page-does-not-exist', 'text/markdown');
  assert(missing.status === 404, `Markdown missing page returned ${missing.status}`);
  const unsafe = await fetchPage('/api/agent-markdown', 'text/html', { 'x-agent-markdown-target': '//example.com/' });
  assert(unsafe.status === 400, `External target returned ${unsafe.status}`);
  console.log('PASS Markdown negotiation, title, status, Vary, and fetch boundary.');
}
