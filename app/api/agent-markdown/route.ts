import { NextResponse, type NextRequest } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { htmlToAgentMarkdown } from '@/lib/agents/markdown';

/**
 * Internal conversion endpoint for the "Markdown for Agents" content
 * negotiation. `middleware.ts` rewrites requests with `Accept:
 * text/markdown` here, forwarding the original target in the
 * `x-agent-markdown-target` request header; this handler fetches the
 * original page as plain HTML from the same origin and returns the
 * markdown representation with the Cloudflare output-contract headers.
 *
 * The upstream fetch deliberately sends `Accept: text/html` (browser
 * behavior), so the middleware leaves it untouched.
 */

/** Request header carrying the original target path + search. */
const TARGET_HEADER = 'x-agent-markdown-target';

/** Headers that describe the original HTML body and must be dropped. */
const BODY_DESCRIBING_HEADERS = [
  'content-length',
  'content-encoding',
  'content-range',
  'transfer-encoding',
  'etag',
  'last-modified',
];

export async function GET(request: NextRequest) {
  const target = request.headers.get(TARGET_HEADER);
  // This endpoint is public. A leading slash alone is insufficient: `//host`
  // and slash-backslash paths are interpreted as network-path references.
  if (!target || !target.startsWith('/') || target.startsWith('//') || /[\\\x00-\x1f\x7f]/.test(target)) {
    return new NextResponse('Missing or invalid target.', { status: 400 });
  }

  const url = new URL(target, request.nextUrl.origin);
  if (url.origin !== request.nextUrl.origin || /^\/(?:api|_next|mcp)(?:\/|$)/.test(url.pathname)) {
    return new NextResponse('Missing or invalid target.', { status: 400 });
  }

  let upstream: Response;
  try {
    const init: RequestInit = {
      headers: { accept: 'text/html,application/xhtml+xml' },
      // Never follow a same-origin redirect to another origin (or back here).
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    };
    // Workerd cannot fetch localhost/public Worker routes from itself. Use the
    // existing self-service binding; standalone Node has no Cloudflare context.
    let cloudflare = false;
    let self: { fetch(request: Request): Promise<Response> } | undefined;
    try {
      const context = getCloudflareContext();
      cloudflare = true;
      self = context.env.WORKER_SELF_REFERENCE;
    } catch {
      // Standalone Node does not install a Cloudflare context.
    }
    if (self) {
      upstream = await self.fetch(new Request(url, init));
    } else if (cloudflare) {
      // Worker previews do not support service bindings. Never fall back to
      // an untrusted Host header or a public network request in that case.
      return new NextResponse('Markdown conversion requires the Worker self binding.', { status: 503 });
    } else {
      // Connect only to the local Next server, never to the incoming Host.
      const port = process.env.PORT || '3000';
      if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
        return new NextResponse('Invalid local server port.', { status: 500 });
      }
      upstream = await fetch(new URL(target, `http://127.0.0.1:${port}`), init);
    }
  } catch {
    return new NextResponse('Unable to retrieve target.', { status: 502 });
  }

  const contentType = upstream.headers.get('content-type') ?? '';
  if (!contentType.includes('text/html')) {
    // Redirects and non-HTML responses are passed through, never followed.
    const headers = new Headers(upstream.headers);
    headers.append('Vary', 'Accept');
    headers.set('Cache-Control', 'private, no-store');
    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  }

  const html = await upstream.text();
  const { markdown, tokens } = htmlToAgentMarkdown(html);

  const headers = new Headers(upstream.headers);
  headers.set('content-type', 'text/markdown; charset=utf-8');
  headers.set('Cache-Control', 'private, no-store');
  const vary = headers.get('vary');
  headers.set('vary', vary ? `${vary}, Accept` : 'Accept');
  for (const name of BODY_DESCRIBING_HEADERS) headers.delete(name);
  headers.set('x-markdown-tokens', String(tokens));

  return new NextResponse(markdown, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}
