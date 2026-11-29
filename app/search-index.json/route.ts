import { getSearchIndex } from '@/lib/content/posts';

/**
 * The full-text half of the search index.
 *
 * The search page inlines only titles, descriptions, and tags; bodies live
 * here so the page does not grow with the archive. The browser fetches this
 * once, on intent, and matches locally. Submitted or reloaded search URLs
 * are handled by the server. `noindex` because it is a machine artifact, not a page.
 */
export const dynamic = 'force-static';

export function GET() {
  const docs = getSearchIndex();

  return new Response(JSON.stringify({ version: 1, count: docs.length, docs }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=300, stale-while-revalidate=60',
      'X-Robots-Tag': 'noindex',
    },
  });
}
