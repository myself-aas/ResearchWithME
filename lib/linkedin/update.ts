import { LINKEDIN_API_BASE, LINKEDIN_API_VERSION, LINKEDIN_COMPANY_URN, type LinkedInCompanyPostEntry } from './pipeline';

export type PostMapping = { slug: string; postUrn: string };

type LinkedInPost = { id?: string; author?: string; lifecycleState?: string; commentary?: string };

/** Validate the entire mapping before making any network requests or writes. */
export function validatePostMappings(input: unknown, entries: LinkedInCompanyPostEntry[]): PostMapping[] {
  if (!Array.isArray(input) || input.length === 0) throw new Error('Mappings must be a non-empty array of {slug, postUrn}.');
  const slugs = new Set<string>();
  const urns = new Set<string>();
  const validSlugs = new Set(entries.map(entry => entry.slug));
  return input.map((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Invalid mapping.');
    const { slug, postUrn } = item as Record<string, unknown>;
    if (typeof slug !== 'string' || !validSlugs.has(slug)) throw new Error(`Unknown published essay slug: ${String(slug)}`);
    if (typeof postUrn !== 'string' || !/^urn:li:(?:share|ugcPost):[0-9]+$/.test(postUrn)) throw new Error(`Invalid post URN for ${slug}.`);
    if (slugs.has(slug) || urns.has(postUrn)) throw new Error('Duplicate slug or post URN in mapping.');
    slugs.add(slug); urns.add(postUrn);
    return { slug, postUrn };
  });
}

/** Read and validate all targets before any writes; never create a post or alter media. */
export async function updateCompanyPosts(params: {
  mappings: PostMapping[];
  entries: LinkedInCompanyPostEntry[];
  accessToken: string;
  apply?: boolean;
  companyUrn?: string;
  apiVersion?: string;
  fetchImpl?: typeof fetch;
}) {
  const mappings = validatePostMappings(params.mappings, params.entries);
  if (!params.accessToken.trim()) throw new Error('Missing LinkedIn access token; no update attempted.');
  const companyUrn = params.companyUrn ?? LINKEDIN_COMPANY_URN;
  if (!/^urn:li:organization:[0-9]+$/.test(companyUrn)) throw new Error('Expected a company organization URN.');
  const headers = {
    Authorization: `Bearer ${params.accessToken.trim()}`,
    'LinkedIn-Version': params.apiVersion ?? LINKEDIN_API_VERSION,
    'X-Restli-Protocol-Version': '2.0.0',
  };
  const fetchImpl = params.fetchImpl ?? fetch;
  const planned = [];
  for (const mapping of mappings) {
    const entry = params.entries.find(item => item.slug === mapping.slug)!;
    const url = `${LINKEDIN_API_BASE}/posts/${encodeURIComponent(mapping.postUrn)}`;
    const response = await fetchImpl(`${url}?viewContext=AUTHOR`, { headers });
    if (!response.ok) throw new Error(`Cannot read ${mapping.postUrn}: LinkedIn HTTP ${response.status}. No posts updated.`);
    const post = await response.json() as LinkedInPost;
    if (post.id !== mapping.postUrn || post.author !== companyUrn || post.lifecycleState !== 'PUBLISHED' || typeof post.commentary !== 'string') {
      throw new Error(`Post ${mapping.postUrn} is not a readable, published post by ${companyUrn}. No posts updated.`);
    }
    if (!entry.bodyText.includes(entry.canonicalUrl) || !entry.hashtags.every(tag => entry.bodyText.includes(tag))) {
      throw new Error(`Invalid commentary for ${mapping.slug}. No posts updated.`);
    }
    planned.push({ ...mapping, url, before: post.commentary, after: entry.bodyText });
  }
  if (!params.apply) return { mode: 'preview' as const, posts: planned.map(({ url: _url, ...post }) => post) };
  const results: Array<{ slug: string; postUrn: string; status: 'updated' | 'unchanged' | 'failed'; error?: string }> = [];
  for (const post of planned) {
    if (post.before === post.after) {
      results.push({ slug: post.slug, postUrn: post.postUrn, status: 'unchanged' });
      continue;
    }
    try {
      const response = await fetchImpl(post.url, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', 'X-RestLi-Method': 'PARTIAL_UPDATE' },
        body: JSON.stringify({ patch: { $set: { commentary: post.after } } }),
      });
      if (!response.ok) throw new Error(`LinkedIn HTTP ${response.status}`);
      results.push({ slug: post.slug, postUrn: post.postUrn, status: 'updated' });
    } catch (error) {
      results.push({ slug: post.slug, postUrn: post.postUrn, status: 'failed', error: error instanceof Error ? error.message : String(error) });
      break; // Do not continue after an error; report partial progress honestly.
    }
  }
  return { mode: 'apply' as const, posts: results, stoppedEarly: results.length < planned.length };
}
