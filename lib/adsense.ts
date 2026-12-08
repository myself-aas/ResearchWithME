/**
 * Google AdSense configuration and route eligibility.
 *
 * Single source of truth for the publisher account ID, the ads.txt seller
 * record, the Auto Ads loader URL, and which routes are eligible to load
 * AdSense. Non-content / interactive-tool / error surfaces (such as
 * `/assistant`, `/search`, `/lab/genui`, and 404/error pages) never load the
 * AdSense script — both to satisfy Google Publisher Policies (no ads on
 * search-result, tool-only, or error screens) and to preserve strict
 * cross-origin isolation (`Cross-Origin-Embedder-Policy: require-corp`) on
 * `/assistant`.
 */

export const ADSENSE_PUBLISHER_ID = 'pub-3421664752658150' as const;
export const ADSENSE_CLIENT_ID = `ca-${ADSENSE_PUBLISHER_ID}` as const;
export const ADSENSE_CERTIFICATION_AUTHORITY_ID = 'f08c47fec0942fa0' as const;
export const ADSENSE_ADS_TXT_LINE =
  `google.com, ${ADSENSE_PUBLISHER_ID}, DIRECT, ${ADSENSE_CERTIFICATION_AUTHORITY_ID}` as const;
export const ADSENSE_SCRIPT_ORIGIN = 'https://pagead2.googlesyndication.com' as const;
export const ADSENSE_SCRIPT_SRC =
  `${ADSENSE_SCRIPT_ORIGIN}/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}` as const;

/**
 * Origins Google AdSense (`adsbygoogle.js`) loads scripts, frames, beacons,
 * and creative assets from when Auto Ads are active on public content pages.
 */
export const ADSENSE_CSP_SCRIPT_ORIGINS = [
  'https://pagead2.googlesyndication.com',
  'https://adservice.google.com',
  'https://www.googletagservices.com',
  'https://ep2.adtrafficquality.google',
  'https://fundingchoicesmessages.google.com',
] as const;

export const ADSENSE_CSP_FRAME_ORIGINS = [
  'https://googleads.g.doubleclick.net',
  'https://tpc.googlesyndication.com',
  'https://pagead2.googlesyndication.com',
  'https://ep2.adtrafficquality.google',
  'https://fundingchoicesmessages.google.com',
  'https://www.google.com',
] as const;

export const ADSENSE_CSP_IMG_ORIGINS = [
  'https://pagead2.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
  'https://tpc.googlesyndication.com',
  'https://adservice.google.com',
  'https://ep1.adtrafficquality.google',
  'https://ep2.adtrafficquality.google',
  'https://www.google.com',
] as const;

export const ADSENSE_CSP_CONNECT_ORIGINS = [
  'https://pagead2.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
  'https://adservice.google.com',
  'https://tpc.googlesyndication.com',
  'https://ep1.adtrafficquality.google',
  'https://ep2.adtrafficquality.google',
  'https://fundingchoicesmessages.google.com',
] as const;

/**
 * Normalize a URL pathname for route-policy checks (`//blog/` -> `/blog`).
 */
export function normalizeRoutePathname(pathname: string): string {
  return pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
}

/**
 * True when `pathname` belongs to `/assistant`, which keeps strict
 * first-party-only CSP and `Cross-Origin-Embedder-Policy: require-corp` so
 * `window.crossOriginIsolated` stays `true` for the local capability probe.
 */
export function isIsolatedAssistantRoute(pathname: string): boolean {
  const normalized = normalizeRoutePathname(pathname);
  return normalized === '/assistant' || normalized.startsWith('/assistant/');
}

/**
 * True when `pathname` is a public, editorial HTML route eligible to load the
 * AdSense script. Excludes `/assistant` (isolated chat tool), `/search`
 * (`noindex` query results), `/lab/genui` (`noindex` test fixtures), error
 * routes, and machine/API endpoints.
 */
export function isAdSenseRoute(pathname: string): boolean {
  const normalized = normalizeRoutePathname(pathname);
  if (normalized === '/') return true;
  if (
    normalized === '/about' ||
    normalized === '/blog' ||
    normalized === '/contact' ||
    normalized === '/lab' ||
    normalized === '/privacy' ||
    normalized === '/tags'
  ) {
    return true;
  }
  if (/^\/blog\/[^/]+$/.test(normalized)) return true;
  if (/^\/tags\/[^/]+$/.test(normalized)) return true;
  return false;
}
