import { ADSENSE_ADS_TXT_LINE } from '@/lib/adsense';

/**
 * `/ads.txt` — IAB Tech Lab Authorized Digital Sellers declaration.
 *
 * Served as a static App Router route handler (`force-static`, matching
 * `/llms.txt` and `/.well-known/security.txt`) so both standalone Next.js and
 * Cloudflare Workers (`OpenNext`) apply `next.config.ts` `MACHINE_ROUTES_CSP`
 * (`script-src 'none'`) and feed caching headers instead of bypassing them via
 * the raw static `ASSETS` binding.
 */
export const dynamic = 'force-static';

export function GET() {
  return new Response(`${ADSENSE_ADS_TXT_LINE}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
