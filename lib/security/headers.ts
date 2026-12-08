/**
 * Response security headers (v4.1 brief §8.4).
 *
 * The Content-Security-Policy for HTML pages is owned by `middleware.ts`,
 * which generates a per-request nonce and sets the header at the edge of the
 * server, so Next can nonce the scripts it renders. `createSecurityHeaders`
 * below carries everything else (isolation, HSTS, sniffing) for every route;
 * non-HTML machine routes get the static `MACHINE_ROUTES_CSP` from
 * `next.config.ts` instead of a nonce policy, because they never serve
 * executable documents.
 *
 * Public content routes enable explicit Google AdSense CSP origins (`adsense:
 * true`) and `Cross-Origin-Embedder-Policy: unsafe-none` so AdSense scripts and
 * cross-origin ad frames can load; `/assistant` omits `adsense` and keeps
 * `Cross-Origin-Embedder-Policy: require-corp` so `window.crossOriginIsolated`
 * stays `true` for the local capability probe.
 */
import {
  ADSENSE_CSP_CONNECT_ORIGINS,
  ADSENSE_CSP_FRAME_ORIGINS,
  ADSENSE_CSP_IMG_ORIGINS,
  ADSENSE_CSP_SCRIPT_ORIGINS,
} from '../adsense';

export interface ContentSecurityPolicyOptions {
  /** Development keeps the permissive legacy script policy (HMR eval). */
  development?: boolean;
  /** Per-request nonce for the page's own and Next-rendered inline scripts. */
  nonce?: string;
  /** Base64 SHA-256 hashes of trusted static inline scripts (theme boot). */
  scriptHashes?: readonly string[];
  /**
   * When true, the SHA-256 sources are dropped and the policy keeps only
   * `'self'`, the request nonce, and `wasm-unsafe-eval`. Used when serving a
   * response whose inline scripts are all nonce-covered, to stay inside
   * HTTP header size limits (the full per-route hash list can push a single
   * header past 16 KB on some runtimes). Prerendered pages never reach this
   * path: their HTML is served byte-exact from the cache and must keep the
   * hashes, so this flag is only set for routes the middleware *rewrites*.
   */
  omitScriptHashes?: boolean;
  /**
   * Permit explicit Google AdSense origins for scripts, ad frames, beacons,
   * and creative images on eligible public editorial routes. Never enabled on
   * `/assistant`, `/search`, `/lab/genui`, or machine routes.
   */
  adsense?: boolean;
}

/**
 * Production `script-src`: `'self'` + per-request nonce + `wasm-unsafe-eval`
 * + explicit SHA-256 hashes (+ explicit Google AdSense host allowlist when
 * `adsense` is enabled) — with no `'unsafe-inline'` and no `'unsafe-eval'`,
 * which is what makes it strict.
 *
 * The source mix is empirical, not stylistic (verified in Chromium 158 and
 * required by the prerendered-page architecture):
 *
 * - `'self'` authorizes the same-origin external chunks (`/_next/static/*`).
 *   Hash sources do NOT sanction external scripts in current Chromium — a
 *   hash-only policy blocks `<script src>` tags even when the exact digest is
 *   listed.
 * - `'strict-dynamic'` is deliberately absent: it makes browsers ignore host
 *   sources, which would block the cached chunk tags that prerendered pages
 *   serve (they can never carry a request nonce) as well as allowlisted
 *   AdSense host sources.
 * - The nonce covers whatever Next renders at request time (dynamic routes,
 *   revalidated pages): Next nonces its script tags when it sees this policy
 *   on the request headers.
 * - The hashes cover the cached prerendered pages' executable inline scripts
 *   (theme boot + RSC flight), whose bytes are frozen at build time and can
 *   never match a request nonce. See `scripts/design/csp-manifest.mjs`.
 * - `wasm-unsafe-eval` permits WebAssembly compilation (the assistant's
 *   optional local-inference probe) without permitting JavaScript `eval`.
 */
export function scriptSrc(options: ContentSecurityPolicyOptions = {}): string {
  if (options.development) {
    const devSources = ["'self'", "'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'"];
    if (options.adsense) devSources.push(...ADSENSE_CSP_SCRIPT_ORIGINS);
    return devSources.join(' ');
  }
  const sources: string[] = ["'self'"];
  if (options.nonce) sources.push(`'nonce-${options.nonce}'`);
  sources.push("'wasm-unsafe-eval'");
  if (!options.omitScriptHashes) {
    for (const hash of options.scriptHashes ?? []) sources.push(`'sha256-${hash}'`);
  }
  if (options.adsense) {
    sources.push(...ADSENSE_CSP_SCRIPT_ORIGINS);
  }
  return sources.join(' ');
}

export function contentSecurityPolicy(options: ContentSecurityPolicyOptions = {}): string {
  const imgSources = ["'self'", 'data:', ...(options.adsense ? ADSENSE_CSP_IMG_ORIGINS : [])];
  const connectSources = ["'self'", ...(options.adsense ? ADSENSE_CSP_CONNECT_ORIGINS : [])];
  const frameSources = options.adsense ? [...ADSENSE_CSP_FRAME_ORIGINS] : ["'none'"];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc(options)}`,
    // Inline styles stay permitted until the token migration retires them;
    // the script policy above is the strict one this audit item targets.
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connectSources.join(' ')}`,
    "worker-src 'self' blob:",
    "media-src 'self'",
    `frame-src ${frameSources.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

/**
 * CSP for non-HTML machine routes (APIs, MCP, well-known artifacts, feeds,
 * text documents). These responses are JSON/text and never execute scripts,
 * so the strictest policy costs nothing and removes the surface entirely.
 */
export const MACHINE_ROUTES_CSP = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'none'",
  "img-src 'none'",
  "font-src 'none'",
  "connect-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

export function createSecurityHeaders(options: { isolated?: boolean } = {}) {
  const isolated = options.isolated ?? false;
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: isolated ? 'no-referrer' : 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    { key: 'X-DNS-Prefetch-Control', value: 'off' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'Cross-Origin-Opener-Policy', value: isolated ? 'same-origin' : 'same-origin-allow-popups' },
    { key: 'Cross-Origin-Embedder-Policy', value: isolated ? 'require-corp' : 'unsafe-none' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    { key: 'Content-Signal', value: 'search=yes, ai-input=yes, ai-train=yes' },
  ];
}
