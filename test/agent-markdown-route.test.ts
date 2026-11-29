import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/agent-markdown/route';

function request(target?: string) {
  return new NextRequest('https://researchwith.me/api/agent-markdown', {
    headers: target ? { 'x-agent-markdown-target': target } : {},
  });
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('agent markdown fetch boundary', () => {
  it.each(['//example.com/private', '/\\example.com/private', '/api/agent-markdown', '/api/health', '/_next/static/file'])(
    'rejects unsafe target %s without fetching', async (target) => {
      const fetcher = vi.fn();
      vi.stubGlobal('fetch', fetcher);
      expect((await GET(request(target))).status).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it('uses a same-origin URL and does not follow redirects', async () => {
    vi.stubEnv('PORT', '3456');
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: 'https://example.com/' } }));
    vi.stubGlobal('fetch', fetcher);
    const response = await GET(request('/blog/old?x=1'));
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://example.com/');
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0][0].href).toBe('http://127.0.0.1:3456/blog/old?x=1');
    expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
  });

  it('does not use an attacker-controlled incoming origin as the fetch host', async () => {
    vi.stubEnv('PORT', '3456');
    const fetcher = vi.fn().mockResolvedValue(new Response('ok', { headers: { 'content-type': 'text/plain' } }));
    vi.stubGlobal('fetch', fetcher);
    await GET(new NextRequest('https://attacker.example/api/agent-markdown', { headers: { 'x-agent-markdown-target': '/about' } }));
    expect(fetcher.mock.calls[0][0].href).toBe('http://127.0.0.1:3456/about');
  });

  it('converts an HTML response and preserves its status and varying header', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<main><header><h1>Title</h1></header><p>Text</p></main>', {
      status: 404, headers: { 'content-type': 'text/html', vary: 'RSC' },
    })));
    const response = await GET(request('/missing'));
    expect(response.status).toBe(404);
    expect(response.headers.get('vary')).toContain('Accept');
    expect(response.headers.get('content-type')).toContain('text/markdown');
    expect(await response.text()).toContain('# Title');
  });
});
