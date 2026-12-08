import { createSecurityHeaders, MACHINE_ROUTES_CSP } from './lib/security/headers';
import { homepageLinkHeader } from './lib/api-catalog';
import { buildLegacyRedirects } from './lib/redirects';
import { withAui } from '@assistant-ui/next';
import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const securityHeaders = createSecurityHeaders();
const isolatedSecurityHeaders = createSecurityHeaders({ isolated: true });

/**
 * Non-HTML routes the middleware matcher skips (machine-readable artifacts,
 * APIs, the MCP endpoint, per-essay markdown). These responses are JSON or
 * text and never execute scripts, so they get the strictest static policy
 * instead of the per-request nonce policy `middleware.ts` sets on HTML.
 */
const machineRouteSources = [
  '/api/:path*',
  '/mcp/:path*',
  '/.well-known/:path*',
  '/llms.txt',
  '/robots.txt',
  '/ads.txt',
  '/sitemap.xml',
  '/feed.json',
  '/rss.xml',
  '/search-index.json',
  '/auth.md',
  '/blog/:path*/markdown',
];

/**
 * Caching policy.
 *
 * Negotiated pages: no-store. Next can drop Vary: Accept from prerendered
 * HTML, so allowing a shared cache to store either representation is unsafe.
 * Feeds and machine artifacts: an hour, with a day of tolerance.
 * Hashed build assets: immutable, which they are by construction.
 */
const HTML_CACHE = 'private, no-store';
const FEED_CACHE = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';
const ASSET_CACHE = 'public, max-age=31536000, immutable';

const feedRoutes = [
  '/rss.xml',
  '/feed.json',
  '/llms.txt',
  '/sitemap.xml',
  '/robots.txt',
  '/ads.txt',
  '/.well-known/security.txt',
  '/.well-known/api-catalog',
  '/.well-known/api-catalog/openapi/:path*',
  '/auth.md',
  '/.well-known/agent-card.json',
  '/.well-known/agent-skills/index.json',
  '/.well-known/agent-skills/:path*',
  '/.well-known/mcp/server-card.json',
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /**
   * Pinned build identity. The prerendered HTML embeds the buildId in one
   * RSC flight script per page, and the strict CSP manifest
   * (`scripts/design/csp-manifest.mjs`) hashes that HTML byte-for-byte —
   * a random buildId would make every rebuild produce different hashes and
   * the committed manifest would never match the build that bundles it.
   * Nothing here consumes build identity: no `pages/` data routes, hashed
   * asset filenames, `no-store` HTML, and the CSP manifest check is the
   * consumer that requires stability.
   */
  generateBuildId: () => 'reme-v4.1',
  // `next dev` blocks cross-origin requests for its own assets and HMR socket.
  // The sandboxed preview is proxied from a different origin, so allow that
  // origin family in development only; production configuration is unchanged.
  ...(process.env.NODE_ENV === 'development' ? { allowedDevOrigins: ['*.e2b.app'] } : {}),
  poweredByHeader: false,
  compress: true,
  // Render blocking <head> metadata for all HTTP clients instead of streaming
  // <meta> tags into <body>.
  htmlLimitedBots: /.*/,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    localPatterns: [{ pathname: '/images/**' }],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'motion'],
  },
  output: 'standalone',
  /**
   * MDX posts are read from disk at build time. Next's file tracer has to carry
   * `content/` into the standalone/OpenNext bundle, otherwise a Worker build
   * would render empty pages.
   */
  outputFileTracingIncludes: {
    '/**': ['./content/**/*'],
  },
  async redirects() {
    // Legacy URLs from the multi-author platform first: explicit per-slug
    // entries must precede the `/post/:slug` wildcard, otherwise a renamed
    // slug falls through to the wildcard and lands on a 404.
    const legacy = await buildLegacyRedirects()();
    // One hop, permanent. `/blog` is the canonical article tree; the 1.0
    // refactor briefly used `/posts`, and the multi-author platform used
    // `/post`, so both collapse here. A slug change must add its own entry in
    // the same commit that renames the file.
    return [
      ...legacy,
      { source: '/posts', destination: '/blog', permanent: true },
      { source: '/posts/:slug', destination: '/blog/:slug', permanent: true },
      { source: '/post/:slug', destination: '/blog/:slug', permanent: true },
      { source: '/articles', destination: '/blog', permanent: true },
      { source: '/articles/:slug', destination: '/blog/:slug', permanent: true },
      { source: '/feed', destination: '/blog', permanent: true },
      { source: '/topics', destination: '/tags', permanent: true },
      { source: '/topics/:slug', destination: '/tags/:slug', permanent: true },
      { source: '/blog/category/:slug', destination: '/tags/:slug', permanent: true },
      { source: '/category/:slug', destination: '/tags', permanent: true },
      { source: '/authors', destination: '/about', permanent: true },
      { source: '/author/:id', destination: '/about', permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: '/feed.xml', destination: '/rss.xml' }];
  },
  async headers() {
    return [
      // Default to no-store for all potentially negotiated page routes. Feed and
      // immutable asset exceptions below are excluded by the middleware matcher.
      // The CSP for these routes is set per-request by `middleware.ts`; the
      // static machine-route policies below cover what the matcher skips.
      { source: '/:path*', headers: [...securityHeaders, { key: 'Vary', value: 'Accept' }, { key: 'Cache-Control', value: HTML_CACHE }] },
      { source: '/assistant', headers: isolatedSecurityHeaders },
      { source: '/assistant/:path*', headers: isolatedSecurityHeaders },
      ...machineRouteSources.map((source) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: MACHINE_ROUTES_CSP }],
      })),
      { source: '/_next/static/:path*', headers: [{ key: 'Cache-Control', value: ASSET_CACHE }] },
      ...feedRoutes.map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: FEED_CACHE }],
      })),
      // RFC 8288 / RFC 9727 §3: advertise the machine-readable resources an
      // agent can discover, right on the homepage response.
      {
        source: '/',
        headers: [{ key: 'Link', value: homepageLinkHeader() }],
      },
    ];
  },
};

export default withAui(nextConfig, { backendless: true, rules: ['*.generative.ts', '*.generative.tsx'] });

// Exposes Cloudflare bindings to `next dev` via getCloudflareContext().
if (process.env.NODE_ENV === 'development') {
  try {
    initOpenNextCloudflareForDev();
  } catch {
    // Ignore when running outside of wrangler dev environment.
  }
}
