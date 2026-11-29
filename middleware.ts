import { NextResponse, type NextRequest } from 'next/server';

/**
 * Content negotiation for agents.
 *
 * Requests that include `Accept: text/markdown` get a markdown
 * representation of the page (Cloudflare's "Markdown for Agents" output
 * contract, applied at the application so it works regardless of zone-level
 * conversion). Requests without the header — browsers — get the HTML that
 * was already going to be served, untouched.
 *
 * Next 15 middleware cannot read the outgoing response, so the conversion
 * happens in the internal `/api/agent-markdown` route handler: this
 * middleware rewrites agent requests there, forwarding the original
 * target in a request header, and that route fetches the page as plain
 * HTML and returns the markdown representation with the contract headers.
 *
 * Non-HTML targets (the machine-readable routes llms.txt, feed.json,
 * rss.xml, sitemap, robots, security.txt, the per-essay `/markdown`
 * routes, static assets, `/api/`, `/mcp` (the MCP JSON-RPC endpoint), and `.md` files — which are already
 * Markdown and must be served byte-exact, e.g. the Agent Skills
 * discovery artifacts under `/.well-known/agent-skills/`) are left alone
 * by the matcher.
 */

/** Prefer Markdown only when explicitly offered with a nonzero quality. */
export function wantsMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  let markdown = -1;
  let html = -1;
  for (const part of accept.split(',')) {
    const [media, ...params] = part.trim().toLowerCase().split(';').map((value) => value.trim());
    const quality = params.find((param) => param.startsWith('q='));
    const raw = quality ? quality.slice(2) : '1';
    const q = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(raw) ? Number(raw) : 0;
    if (media === 'text/markdown') markdown = Math.max(markdown, q);
    if (media === 'text/html') html = Math.max(html, q);
  }
  return markdown > 0 && markdown >= html;
}

const INTERNAL_ROUTE = '/api/agent-markdown';
const TARGET_HEADER = 'x-agent-markdown-target';

export async function middleware(request: NextRequest) {
  if (!wantsMarkdown(request.headers.get('accept'))) {
    const response = NextResponse.next();
    response.headers.append('Vary', 'Accept');
    return response;
  }

  // Pass the target as a *request* header, overwriting any client-supplied value.
  const headers = new Headers(request.headers);
  headers.set(TARGET_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.rewrite(new URL(INTERNAL_ROUTE, request.nextUrl.origin), {
    request: { headers },
  });
  response.headers.append('Vary', 'Accept');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/(?:static|image|data|chunks)|blog/[^/]+/markdown(?:/|$)|api/|mcp(?:/|$)|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|woff2?|ttf|eot|json|xml|txt|webmanifest|md)$).*)',
  ],
};
