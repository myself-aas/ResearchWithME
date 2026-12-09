/**
 * Optional CLI-only LinkedIn Marketing API v2 (`/rest/posts` + `/rest/socialActions` +
 * OAuth 2.0 `/oauth/v2/accessToken` refresh + `/v2/userinfo` OpenID fallback)
 * publisher for explicit operator-approved dispatches.
 *
 * Security & Governance (`AGENTS.md` §0, §17, §19):
 *   - Never mounted as a site runtime route or bundled into Next.js / Cloudflare Workers.
 *   - Reads credentials strictly from environment variables (`LINKEDIN_ACCESS_TOKEN`,
 *     optional `LINKEDIN_CLIENT_ID` + `LINKEDIN_CLIENT_SECRET` + `LINKEDIN_REFRESH_TOKEN`,
 *     optional `LINKEDIN_AUTHOR_URN` / `LINKEDIN_COMPANY_URN`, `LINKEDIN_API_VERSION`).
 *   - Defaults to dry-run preview in the CLI; network transmission requires
 *     explicit `--publish --slug <slug>` AND valid LinkedIn OAuth credentials.
 */

import {
  LINKEDIN_API_BASE,
  LINKEDIN_API_VERSION,
  LINKEDIN_COMPANY_URN,
  type LinkedInCompanyPostEntry,
} from './pipeline';

const LINKEDIN_OAUTH_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken' as const;
const LINKEDIN_USERINFO_URL = 'https://api.linkedin.com/v2/userinfo' as const;

interface LinkedInPublishOptions {
  accessToken?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  authorUrn?: string;
  companyUrn?: string;
  apiVersion?: string;
  postFirstComment?: boolean;
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
}

interface LinkedInCommentError {
  status: number;
  message: string;
  body?: string;
  hint?: string;
}

interface LinkedInPublishResult {
  mode: 'dry-run' | 'published';
  slug: string;
  authorUrn: string;
  tokenRefreshed?: boolean;
  postUrn?: string;
  firstCommentPosted: boolean;
  commentUrn?: string;
  commentError?: LinkedInCommentError;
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

/**
 * Normalize an organization URN (`144133153` -> `urn:li:organization:144133153`).
 */
export function normalizeCompanyUrn(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return LINKEDIN_COMPANY_URN;
  if (trimmed.startsWith('urn:li:organization:')) return trimmed;
  if (/^\d+$/.test(trimmed)) return `urn:li:organization:${trimmed}`;
  throw new Error(
    `Invalid LINKEDIN_COMPANY_URN "${trimmed}". Expected "urn:li:organization:<id>" or numeric organization id.`,
  );
}

/**
 * Normalize an explicit LinkedIn author URN (`urn:li:organization:<id>`,
 * `urn:li:person:<sub>`, numeric organization ID, or `'member'` / `'auto'`
 * sentinel to resolve `urn:li:person:<sub>` via OpenID `/v2/userinfo`).
 */
export function normalizeAuthorUrn(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return LINKEDIN_COMPANY_URN;
  if (trimmed === 'member' || trimmed === 'person' || trimmed === 'auto') return 'member';
  if (/^urn:li:(?:organization|person):[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  if (/^\d+$/.test(trimmed)) return `urn:li:organization:${trimmed}`;
  throw new Error(
    `Invalid LinkedIn author URN "${trimmed}". Expected "urn:li:organization:<id>", "urn:li:person:<sub>", "member", or numeric organization id.`,
  );
}

/**
 * Exchange a LinkedIn OAuth 2.0 refresh token (`LINKEDIN_REFRESH_TOKEN` +
 * `LINKEDIN_CLIENT_ID` + `LINKEDIN_CLIENT_SECRET`) for a fresh access token.
 */
export async function exchangeRefreshToken(params: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  fetchImpl?: typeof fetch;
}): Promise<string> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: params.refreshToken.trim(),
    client_id: params.clientId.trim(),
    client_secret: params.clientSecret.trim(),
  });

  const response = await requestWithRetry(
    LINKEDIN_OAUTH_TOKEN_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    },
    fetchImpl,
  );

  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new LinkedInApiError(
      `LinkedIn OAuth token refresh failed (${response.status}): ${text || response.statusText}`,
      response.status,
      text,
    );
  }

  let parsed: { access_token?: string };
  try {
    parsed = JSON.parse(text) as { access_token?: string };
  } catch {
    throw new Error('LinkedIn OAuth token refresh returned non-JSON response.');
  }

  if (!parsed.access_token?.trim()) {
    throw new Error('LinkedIn OAuth token refresh succeeded without an access_token field.');
  }
  return parsed.access_token.trim();
}

/**
 * Resolve `urn:li:person:<sub>` from LinkedIn OpenID Connect `/v2/userinfo`
 * (works with standard `openid` + `profile` + `w_member_social` scopes).
 */
export async function resolveMemberUrn(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const response = await requestWithRetry(
    LINKEDIN_USERINFO_URL,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    fetchImpl,
  );
  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new LinkedInApiError(
      `LinkedIn /v2/userinfo lookup failed (${response.status}): ${text || response.statusText}`,
      response.status,
      text,
    );
  }
  const parsed = JSON.parse(text) as { sub?: string };
  if (!parsed.sub?.trim()) {
    throw new Error('LinkedIn /v2/userinfo did not return an OpenID "sub" identifier.');
  }
  return `urn:li:person:${parsed.sub.trim()}`;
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
  const rawTarget =
    options.authorUrn ??
    options.companyUrn ??
    process.env.LINKEDIN_AUTHOR_URN ??
    process.env.LINKEDIN_COMPANY_URN;
  const configuredUrn = normalizeAuthorUrn(rawTarget);
  const apiVersion = (options.apiVersion ?? process.env.LINKEDIN_API_VERSION ?? LINKEDIN_API_VERSION).trim();

  if (dryRun) {
    const previewAuthor = configuredUrn === 'member' ? 'urn:li:person:<openid-sub>' : configuredUrn;
    const payload: LinkedInCompanyPostEntry['restPostPayload'] = {
      ...entry.restPostPayload,
      author: previewAuthor,
    };
    return {
      mode: 'dry-run',
      slug: entry.slug,
      authorUrn: previewAuthor,
      firstCommentPosted: false,
      payload,
      firstCommentText: entry.firstCommentText,
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let token = (options.accessToken ?? process.env.LINKEDIN_ACCESS_TOKEN ?? '').trim();
  let tokenRefreshed = false;

  const clientId = (options.clientId ?? process.env.LINKEDIN_CLIENT_ID ?? '').trim();
  const clientSecret = (options.clientSecret ?? process.env.LINKEDIN_CLIENT_SECRET ?? '').trim();
  const refreshToken = (options.refreshToken ?? process.env.LINKEDIN_REFRESH_TOKEN ?? '').trim();

  if (!token && refreshToken && clientId && clientSecret) {
    token = await exchangeRefreshToken({
      clientId,
      clientSecret,
      refreshToken,
      fetchImpl,
    });
    tokenRefreshed = true;
  }

  if (!token) {
    throw new Error(
      'Missing LINKEDIN_ACCESS_TOKEN (or LINKEDIN_REFRESH_TOKEN + LINKEDIN_CLIENT_ID + LINKEDIN_CLIENT_SECRET). Refusing live LinkedIn API call (AGENTS.md §17 rule 2).',
    );
  }

  const authorUrn =
    configuredUrn === 'member' ? await resolveMemberUrn(token, fetchImpl) : configuredUrn;
  const payload: LinkedInCompanyPostEntry['restPostPayload'] = {
    ...entry.restPostPayload,
    author: authorUrn,
  };

  const commonHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'LinkedIn-Version': apiVersion,
    'X-Restli-Protocol-Version': '2.0.0',
  };

  let postResponse = await requestWithRetry(
    `${LINKEDIN_API_BASE}/posts`,
    {
      method: 'POST',
      headers: commonHeaders,
      body: JSON.stringify(payload),
    },
    fetchImpl,
  );

  // Automatic token rotation fallback when a 60-day LINKEDIN_ACCESS_TOKEN expires (HTTP 401)
  // and LINKEDIN_REFRESH_TOKEN + client credentials are configured in GitHub Secrets/Variables.
  if (postResponse.status === 401 && !tokenRefreshed && refreshToken && clientId && clientSecret) {
    token = await exchangeRefreshToken({
      clientId,
      clientSecret,
      refreshToken,
      fetchImpl,
    });
    tokenRefreshed = true;
    commonHeaders.Authorization = `Bearer ${token}`;
    postResponse = await requestWithRetry(
      `${LINKEDIN_API_BASE}/posts`,
      {
        method: 'POST',
        headers: commonHeaders,
        body: JSON.stringify(payload),
      },
      fetchImpl,
    );
  }

  if (!postResponse.ok) {
    const errText = await postResponse.text().catch(() => '');
    const scopeHint =
      postResponse.status === 403 && authorUrn.startsWith('urn:li:organization:')
        ? ' (Hint: posting to an organization URN requires LinkedIn Community Management API with w_organization_social; standard Share on LinkedIn w_member_social only authorizes urn:li:person:<sub> / target=member.)'
        : '';
    throw new LinkedInApiError(
      `LinkedIn /rest/posts failed (${postResponse.status}): ${errText || postResponse.statusText}${scopeHint}`,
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
  let commentError: LinkedInPublishResult['commentError'];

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
      const scopeHint =
        commentResponse.status === 403
          ? ' (Hint: the share was already created; first-comment creation requires the partnerApiSocialActions.CREATE permission. Re-mint the OAuth token with w_member_social + the partnerApiSocialActions.CREATE permission, or drop --publish and keep the post-only share.)'
          : '';
      commentError = {
        status: commentResponse.status,
        message: `First-comment publish failed (${commentResponse.status}): ${errText || commentResponse.statusText}${scopeHint}`,
        body: errText || undefined,
      };
      // The share itself was already created — a comment failure is a partial
      // success, not a fatal publish failure.
      firstCommentPosted = false;
      commentUrn = undefined;
    } else {
      firstCommentPosted = true;
      commentUrn = commentResponse.headers.get('x-restli-id') ?? undefined;
    }
  }

  return {
    mode: 'published',
    slug: entry.slug,
    authorUrn,
    tokenRefreshed,
    postUrn,
    firstCommentPosted,
    commentError,
    commentUrn,
    payload,
    firstCommentText: entry.firstCommentText,
  };
}
