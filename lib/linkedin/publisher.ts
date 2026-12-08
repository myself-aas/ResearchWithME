/**
 * Optional CLI-only LinkedIn Marketing API v2 (`/rest/posts` + `/rest/socialActions`)
 * publisher for explicit operator-approved Company Page dispatches.
 *
 * Security & Governance (`AGENTS.md` §0, §17, §19):
 *   - Never mounted as a site runtime route or bundled into Next.js / Cloudflare Workers.
 *   - Reads secrets strictly from environment variables (`LINKEDIN_ACCESS_TOKEN`,
 *     optional `LINKEDIN_COMPANY_URN`, `LINKEDIN_API_VERSION`).
 *   - Defaults to dry-run preview in the CLI; network transmission requires
 *     explicit `--publish --slug <slug>` AND `LINKEDIN_ACCESS_TOKEN`.
 */

import {
  LINKEDIN_API_BASE,
  LINKEDIN_API_VERSION,
  LINKEDIN_COMPANY_URN,
  type LinkedInCompanyPostEntry,
} from './pipeline';

interface LinkedInPublishOptions {
  accessToken?: string;
  companyUrn?: string;
  apiVersion?: string;
  postFirstComment?: boolean;
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
}

interface LinkedInPublishResult {
  mode: 'dry-run' | 'published';
  slug: string;
  authorUrn: string;
  postUrn?: string;
  firstCommentPosted: boolean;
  commentUrn?: string;
  payload: LinkedInCompanyPostEntry['restPostPayload'];
  firstCommentText: string;
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export class LinkedInApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly responseBody?: string,
  ) {
    super(message);
    this.name = 'LinkedInApiError';
  }
}

export function normalizeCompanyUrn(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return LINKEDIN_COMPANY_URN;
  if (trimmed.startsWith('urn:li:organization:')) return trimmed;
  if (/^\d+$/.test(trimmed)) return `urn:li:organization:${trimmed}`;
  throw new Error(
    `Invalid LINKEDIN_COMPANY_URN "${trimmed}". Expected "urn:li:organization:<id>" or numeric organization id.`,
  );
}

async function requestWithRetry(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
  maxAttempts = 3,
  baseDelayMs = 500,
): Promise<Response> {
  let attempt = 0;
  let delay = baseDelayMs;

  while (true) {
    attempt += 1;
    const response = await fetchImpl(url, init);
    if (response.ok || attempt >= maxAttempts || !RETRYABLE_STATUSES.has(response.status)) {
      return response;
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay = Math.min(delay * 2, 8000);
  }
}

/**
 * Execute either a zero-network dry run or an authenticated LinkedIn REST
 * Company Page publish + optional first-comment link reply.
 */
export async function publishCompanyEntry(
  entry: LinkedInCompanyPostEntry,
  options: LinkedInPublishOptions = {},
): Promise<LinkedInPublishResult> {
  const dryRun = options.dryRun ?? true;
  const authorUrn = normalizeCompanyUrn(options.companyUrn ?? process.env.LINKEDIN_COMPANY_URN);
  const apiVersion = (options.apiVersion ?? process.env.LINKEDIN_API_VERSION ?? LINKEDIN_API_VERSION).trim();
  const payload: LinkedInCompanyPostEntry['restPostPayload'] = {
    ...entry.restPostPayload,
    author: authorUrn,
  };

  if (dryRun) {
    return {
      mode: 'dry-run',
      slug: entry.slug,
      authorUrn,
      firstCommentPosted: false,
      payload,
      firstCommentText: entry.firstCommentText,
    };
  }

  const token = (options.accessToken ?? process.env.LINKEDIN_ACCESS_TOKEN ?? '').trim();
  if (!token) {
    throw new Error(
      'Missing LINKEDIN_ACCESS_TOKEN environment variable. Refusing live LinkedIn API call (AGENTS.md §17 rule 2).',
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const commonHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'LinkedIn-Version': apiVersion,
    'X-Restli-Protocol-Version': '2.0.0',
  };

  const postResponse = await requestWithRetry(
    `${LINKEDIN_API_BASE}/posts`,
    {
      method: 'POST',
      headers: commonHeaders,
      body: JSON.stringify(payload),
    },
    fetchImpl,
  );

  if (!postResponse.ok) {
    const errText = await postResponse.text().catch(() => '');
    throw new LinkedInApiError(
      `LinkedIn /rest/posts failed (${postResponse.status}): ${errText || postResponse.statusText}`,
      postResponse.status,
      errText,
    );
  }

  const headerUrn = postResponse.headers.get('x-restli-id') ?? undefined;
  let bodyUrn: string | undefined;
  const rawPostJson = await postResponse.text().catch(() => '');
  if (rawPostJson.trim()) {
    try {
      const parsed = JSON.parse(rawPostJson) as { id?: string };
      bodyUrn = parsed.id;
    } catch {
      // LinkedIn `/rest/posts` commonly returns 201 Created with empty body and `x-restli-id`.
    }
  }
  const postUrn = headerUrn || bodyUrn;

  let firstCommentPosted = false;
  let commentUrn: string | undefined;

  if ((options.postFirstComment ?? true) && postUrn) {
    const commentEndpoint = `${LINKEDIN_API_BASE}/socialActions/${encodeURIComponent(postUrn)}/comments`;
    const commentBody = {
      actor: authorUrn,
      object: postUrn,
      message: {
        text: entry.firstCommentText,
      },
    };
    const commentResponse = await requestWithRetry(
      commentEndpoint,
      {
        method: 'POST',
        headers: commonHeaders,
        body: JSON.stringify(commentBody),
      },
      fetchImpl,
    );

    if (!commentResponse.ok) {
      const errText = await commentResponse.text().catch(() => '');
      throw new LinkedInApiError(
        `Post created (${postUrn}), but first-comment publish failed (${commentResponse.status}): ${errText || commentResponse.statusText}`,
        commentResponse.status,
        errText,
      );
    }

    firstCommentPosted = true;
    commentUrn = commentResponse.headers.get('x-restli-id') ?? undefined;
  }

  return {
    mode: 'published',
    slug: entry.slug,
    authorUrn,
    postUrn,
    firstCommentPosted,
    commentUrn,
    payload,
    firstCommentText: entry.firstCommentText,
  };
}
