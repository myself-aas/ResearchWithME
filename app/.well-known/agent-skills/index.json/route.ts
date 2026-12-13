import { absoluteUrl } from '@/lib/seo';
import skills from '@/lib/skills/discovery.generated.json';

/** RFC v0.2.0 discovery data is generated from the actual artifact bytes at
 * build time. Do not read the filesystem at request time: Workers do not have
 * the repository's public directory available as a Node filesystem. */
export const dynamic = 'force-static';

export function GET() {
  return Response.json({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: skills.map(({ path, ...entry }) => ({ ...entry, url: absoluteUrl(path) })),
  }, {
    headers: {
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
