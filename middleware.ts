import { NextResponse, type NextRequest } from 'next/server';
import { isAdSenseRoute, isIsolatedAssistantRoute } from '@/lib/adsense';
import { contentSecurityPolicy } from '@/lib/security/headers';
import {
  CSP_FALLBACK_HASHES,
  CSP_ROUTE_HASHES,
} from '@/lib/security/csp-manifest.generated';

/**
 * Strict CSP for every HTML route (v4.1 brief §8.4 / audit item 3).
 *
 * The middleware owns the `Content-Security-Policy` header for the routes the
 * matcher covers — all HTML pages — because a per-request nonce must be
 * generated at serve time, including for prerendered pages. The policy is
 * forwarded on the *request* headers, which is where Next's render layer
 * (`get-script-nonce-from-header`) reads the nonce from, so Next nonces the
 * scripts it renders (flight data, hydration bootstraps); the static pre-paint
 * theme script is covered by its own SHA-256 hash, computed from the same
 * `lib/theme` module the layout renders, so the digest cannot drift.
 * Production `script-src` is `'self' 'nonce-…' 'wasm-unsafe-eval'` plus
 * SHA-256 hashes — the theme boot script's and the prerendered-page manifest's
 * (cached HTML can never see a request nonce) — with no `'unsafe-inline'`, no
 * `'unsafe-eval'`, and no `'strict-dynamic'` (which would make browsers ignore
 * `'self'` and block the cached chunk tags prerendered pages serve; the source
 * mix is empirical — see `lib/security/headers.ts`).
 *
 * Hash coverage is per-route and deliberately bounded: only the matched
 * prerendered route's own inline scripts (plus the not-found fallback) enter
 * the policy. A site-wide union would push the single header past the 16 KB
 * limit some runtimes enforce (undici rejects it as `HeadersOverflowError`),
 * and the nonce already covers every script on dynamically rendered routes.
 * Non-HTML machine routes are excluded by the matcher and get the static
 * `MACHINE_ROUTES_CSP` from `next.config.ts` instead.
 *
 * Base64 of 128 random bits; never reused across requests.
 */
function requestNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Build-time SHA-256 sources for the page at `pathname`.
 *
 * Prerendered pages are served from the build cache byte-exact: a
 * request-time nonce can never reach their inline scripts, so `csp:gen`
 * hashes them from the built HTML and the policy carries both (the nonce
 * covers the same page if it is ever re-rendered at request time, the hashes
 * cover the cached original). Unknown paths get the prerendered not-found
 * page's hashes; dynamically rendered routes match none and rely on the
 * nonce.
 *
 * The theme boot script is NOT hashed at request time: bundlers transpile
 * the emitted script differently per target (the standalone bundle kept the
 * `lib/theme` template literal intact, the workerd bundle re-serialized it
 * through `Function.prototype.toString`), and on the Worker runtime the
 * request-time `crypto.subtle` digest disagreed with the bytes that were
 * actually emitted, so that one script blocked on every dynamic route. The
 * committed `CSP_RUNTIME_HASHES` table (generated from the *emitted* HTML by
 * `npm run csp:gen`) is the ground truth, and the production smoke's
 * `csp:check` stage re-validates every served page against the served policy
 * on every runtime before release.
 *
 * The manifest is a committed generated artifact — `csp:verify` (CI, after
 * the build) and the production smoke CSP check keep it honest.
 */
function prerenderedHashes(pathname: string): string[] {
  const normalized = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  const route = CSP_ROUTE_HASHES[normalized] ?? CSP_FALLBACK_HASHES;
  return [...route.inline];
}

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
  const development = process.env.NODE_ENV === 'development';
  const nonce = requestNonce();
  const pathname = request.nextUrl.pathname;
  const wantMarkdown = wantsMarkdown(request.headers.get('accept'));
  const adsense = !wantMarkdown && isAdSenseRoute(pathname);
  const isolated = isIsolatedAssistantRoute(pathname);
  // The markdown rewrite renders its own response inside `/api/agent-markdown`;
  // that response's scripts (if any) are nonce-covered by Next, so its policy
  // carries no hashes and stays far below every runtime's header limit. The
  // HTML path keeps the route's prerendered hashes — its cached pages are
  // served byte-exact and can never see a request nonce.
  const policy = development
    ? contentSecurityPolicy({ development, adsense })
    : contentSecurityPolicy({
        nonce,
        omitScriptHashes: wantMarkdown,
        scriptHashes: wantMarkdown ? [] : prerenderedHashes(pathname),
        adsense,
      });
  const headers = new Headers(request.headers);
  // Next's render layer parses the nonce out of the `content-security-policy`
  // *request* header (`get-script-nonce-from-header`) and applies it to the
  // scripts and styles it renders; the same policy goes on the response so
  // the browser enforces it. Client-supplied values are overwritten.
  headers.set('Content-Security-Policy', policy);

  const applySecurityOverrides = (response: NextResponse) => {
    response.headers.append('Vary', 'Accept');
    response.headers.set('Content-Security-Policy', policy);
    if (isolated) {
      response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      response.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      response.headers.set('Referrer-Policy', 'no-referrer');
    }
    return response;
  };

  if (!wantMarkdown) {
    return applySecurityOverrides(NextResponse.next({ request: { headers } }));
  }

  // Pass the target as a *request* header, overwriting any client-supplied value.
  headers.set(TARGET_HEADER, pathname + request.nextUrl.search);
  return applySecurityOverrides(
    NextResponse.rewrite(new URL(INTERNAL_ROUTE, request.nextUrl.origin), {
      request: { headers },
    }),
  );
}

export const config = {
  matcher: [
    '/((?!_next/(?:static|image|data|chunks)|blog/[^/]+/markdown(?:/|$)|api/|mcp(?:/|$)|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|woff2?|ttf|eot|json|xml|txt|webmanifest|md)$).*)',
  ],
};
