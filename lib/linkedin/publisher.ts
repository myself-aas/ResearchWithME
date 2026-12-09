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
const LINKEDIN_ORGANIZATION_AUTH_URL = 'https://api.linkedin.com/v2/organizationAuthorizations' as const;
const LINKEDIN_IMAGES_API_URL = 'https://api.linkedin.com/rest/images' as const;
const LINKEDIN_VIDEOS_API_URL = 'https://api.linkedin.com/rest/videos' as const;

/**
 * LinkedIn Community Management API product scopes required for Company Page
 * posting. Per the official Posts API docs:
 *   - `w_organization_social` — Post, comment, and like posts on behalf of an
 *     organization. Requires the authenticated member to hold one of:
 *     ADMINISTRATOR, DIRECT_SPONSORED_CONTENT_POSTER, CONTENT_ADMIN.
 *   - `r_organization_social` — Retrieve organizations' posts, comments, and likes.
 */
export const LINKEDIN_ORGANIZATION_SCOPES = ['w_organization_social', 'r_organization_social'] as const;

/**
 * Actionable error message for the 400
 * "Organization Or Events permissions must be used when using organization as author"
 * response, which occurs when the OAuth access token lacks `w_organization_social`.
 */
export const ORGANIZATION_SCOPE_HINT =
  'This error occurs when the OAuth access token lacks the w_organization_social scope. ' +
  'Company Page posting requires the LinkedIn Community Management API product (NOT the Ad Library). ' +
  'Steps to fix: (1) In LinkedIn Developer Portal → reme. app → Products tab, request access to ' +
  'Community Management API. (2) Once approved, re-mint the OAuth token at ' +
  'https://www.linkedin.com/developers/tools/oauth/token-generator with scopes: ' +
  'w_organization_social (plus r_organization_social for reading). (3) Update the ' +
  'LINKEDIN_ACCESS_TOKEN GitHub secret with the new token. (4) Ensure the authenticated ' +
  'member holds ADMINISTRATOR, CONTENT_ADMIN, or DIRECT_SPONSORED_CONTENT_POSTER role ' +
  'on the ResearchWithMe Company Page (urn:li:organization:144133153).';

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
  skipPermissionCheck?: boolean;
  /**
   * Optional resolver that reads the local media asset bytes for upload.
   * The pipeline script provides this to bridge file I/O with the publisher.
   * Returns `{ bytes, title }` or `undefined` if the asset can't be read.
   */
  mediaResolver?: (media: import('./pipeline').LinkedInMediaSpec) => Promise<{ bytes: Uint8Array; title: string } | undefined>;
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
  firstCommentText?: string;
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

interface OrganizationAuthorizationCheck {
  authorized: boolean;
  organizationUrn: string;
  role: string | null;
  permissions: string[];
  message: string;
}

/**
 * Pre-flight check: query `/organizationAuthorizations` to verify the OAuth
 * token can post as the given organization URN. This endpoint (per LinkedIn
 * Community Management docs) returns the permission-based authorizations for
 * the authenticated member across their organizations, letting us fail fast
 * with a clear error instead of discovering a scope/role mismatch on every
 * post.
 *
 * Returns `{ authorized: true, ... }` when the member has
 * `ORGANIC_SHARE_CREATE` permission on the target organization.
 */
export async function checkOrganizationPermissions(
  accessToken: string,
  organizationUrn: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OrganizationAuthorizationCheck> {
  // Batch-find the organization authorization for this specific org.
  // Per the API: GET /v2/organizationAuthorizations?q=organizations&organization=<urn>
  const url = `${LINKEDIN_ORGANIZATION_AUTH_URL}?q=organizations&organization=${encodeURIComponent(organizationUrn)}`;
  const response = await requestWithRetry(
    url,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-Restli-Protocol-Version': '2.0.0',
      },
    },
    fetchImpl,
  );

  const text = await response.text().catch(() => '');

  // 403 = definitively forbidden → block the post.
  // 404 = endpoint not accessible (requires r_organization_admin scope which
  //   may not be present even when w_organization_social IS present) → proceed
  //   to the actual POST, which is the definitive permission test.
  if (response.status === 403) {
    return {
      authorized: false,
      organizationUrn,
      role: null,
      permissions: [],
      message:
        `LinkedIn /organizationAuthorizations returned 403 Forbidden. ` +
        `The token lacks organization posting permissions. ` +
        `${ORGANIZATION_SCOPE_HINT}`,
    };
  }

  // For any non-OK, non-403 response (e.g., 404 RESOURCE_NOT_FOUND), we cannot
  // verify via this endpoint but the actual POST /rest/posts call is the
  // definitive test. Return authorized=true to let the post attempt proceed.
  if (!response.ok) {
    return {
      authorized: true,
      organizationUrn,
      role: null,
      permissions: [],
      message:
        `LinkedIn /organizationAuthorizations returned ${response.status} (cannot verify via this endpoint); proceeding to POST /rest/posts as the definitive permission test.`,
    };
  }

  let parsed: { elements?: Array<{ roles?: string[]; permissions?: Array<{ type?: string }> }> };
  try {
    parsed = JSON.parse(text) as typeof parsed;
  } catch {
    return {
      authorized: false,
      organizationUrn,
      role: null,
      permissions: [],
      message:
        `LinkedIn /organizationAuthorizations returned non-JSON response: ${text.slice(0, 200)}. ` +
        `${ORGANIZATION_SCOPE_HINT}`,
    };
  }

  const elements = parsed.elements ?? [];
  const matching = elements.find(
    (el) =>
      el.roles?.some((r) => r.toUpperCase().includes('ORGANIC_SHARE_CREATE')) ||
      el.permissions?.some(
        (p) =>
          p.type === 'OrganizationContentAuthorizationActionType' ||
          (p.type ?? '').toUpperCase().includes('ORGANIC_SHARE_CREATE'),
      ),
  );

  if (matching) {
    const permissions = (matching.permissions ?? [])
      .map((p) => p.type ?? '')
      .filter(Boolean);
    const hasCreate = permissions.some(
      (p) => p === 'ORGANIC_SHARE_CREATE' || p.toUpperCase().includes('ORGANIC_SHARE_CREATE'),
    );
    return {
      authorized: hasCreate,
      organizationUrn,
      role: matching.roles?.join(', ') ?? null,
      permissions,
      message: hasCreate
        ? `Authorized: the token has ORGANIC_SHARE_CREATE permission on ${organizationUrn} (roles: ${matching.roles?.join(', ') ?? 'N/A'}).`
        : `Token can access ${organizationUrn} but lacks ORGANIC_SHARE_CREATE permission. Roles: ${matching.roles?.join(', ') ?? 'N/A'}. Permissions: ${permissions.join(', ') || 'none'}. ${ORGANIZATION_SCOPE_HINT}`,
    };
  }

  return {
    authorized: false,
    organizationUrn,
    role: null,
    permissions: [],
    message:
      `No organization authorization found for ${organizationUrn}. The authenticated member may not be an ADMINISTRATOR, CONTENT_ADMIN, or DIRECT_SPONSORED_CONTENT_POSTER on this page. ${ORGANIZATION_SCOPE_HINT}`,
  };
}

/**
 * Upload an image asset to LinkedIn via the Images API.
 *
 * Flow (per LinkedIn Images API docs):
 *   1. `POST /rest/images?action=initializeUpload` with `{ owner: <org URN> }`
 *      → returns `{ value: { uploadUrl, image: "urn:li:image:<id>" } }`
 *   2. `PUT <uploadUrl>` with the raw image binary
 *
 * Returns the `urn:li:image:<id>` for use in post `content.article.thumbnail`
 * or `content.media.id`.
 */
export async function uploadLinkedInImage(params: {
  accessToken: string;
  ownerUrn: string;
  imageBytes: Uint8Array;
  fetchImpl?: typeof fetch;
  apiVersion?: string;
}): Promise<string> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const apiVersion = params.apiVersion ?? LINKEDIN_API_VERSION;

  // Step 1: Initialize upload
  const initResponse = await requestWithRetry(
    `${LINKEDIN_IMAGES_API_URL}?action=initializeUpload`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
        'LinkedIn-Version': apiVersion,
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        initializeUploadRequest: {
          owner: params.ownerUrn,
        },
      }),
    },
    fetchImpl,
  );

  const initText = await initResponse.text().catch(() => '');
  if (!initResponse.ok) {
    throw new LinkedInApiError(
      `LinkedIn image upload initialization failed (${initResponse.status}): ${initText || initResponse.statusText}`,
      initResponse.status,
      initText,
    );
  }

  let initParsed: { value?: { uploadUrl?: string; image?: string } };
  try {
    initParsed = JSON.parse(initText) as typeof initParsed;
  } catch {
    throw new Error('LinkedIn image upload init returned non-JSON response.');
  }

  const { uploadUrl, image } = initParsed.value ?? {};
  if (!uploadUrl) {
    throw new Error('LinkedIn image upload init did not return an uploadUrl.');
  }
  if (!image) {
    throw new Error('LinkedIn image upload init did not return an image URN.');
  }

  // Step 2: Upload the image binary
  const uploadResponse = await fetchImpl(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/*' },
    body: params.imageBytes as BodyInit,
  });

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text().catch(() => '');
    throw new LinkedInApiError(
      `LinkedIn image binary upload failed (${uploadResponse.status}): ${errText || uploadResponse.statusText}`,
      uploadResponse.status,
      errText,
    );
  }

  return image;
}

/**
 * Upload a video asset to LinkedIn via the Videos API.
 *
 * Flow (per LinkedIn Videos API docs):
 *   1. `POST /rest/videos?action=initializeUpload` with
 *      `{ initializeUploadRequest: { owner, fileSizeBytes, uploadThumbnail } }`
 *      → returns `{ value: { uploadInstructions, uploadToken, video } }`
 *   2. For each part: `PUT <uploadUrl>` with the byte range → collect ETags
 *   3. `POST /rest/videos?action=finalizeUpload` with
 *      `{ finalizeUploadRequest: { uploadToken, uploadedPartIds, video } }`
 *
 * Returns the `urn:li:video:<id>` for use in post `content.media.id`.
 */
export async function uploadLinkedInVideo(params: {
  accessToken: string;
  ownerUrn: string;
  videoBytes: Uint8Array;
  fetchImpl?: typeof fetch;
  apiVersion?: string;
}): Promise<string> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const apiVersion = params.apiVersion ?? LINKEDIN_API_VERSION;
  const fileSizeBytes = params.videoBytes.byteLength;

  // Step 1: Initialize upload
  const initResponse = await requestWithRetry(
    `${LINKEDIN_VIDEOS_API_URL}?action=initializeUpload`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
        'LinkedIn-Version': apiVersion,
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        initializeUploadRequest: {
          owner: params.ownerUrn,
          fileSizeBytes,
          uploadCaptions: false,
          uploadThumbnail: false,
        },
      }),
    },
    fetchImpl,
  );

  const initText = await initResponse.text().catch(() => '');
  if (!initResponse.ok) {
    throw new LinkedInApiError(
      `LinkedIn video upload initialization failed (${initResponse.status}): ${initText || initResponse.statusText}`,
      initResponse.status,
      initText,
    );
  }

  interface VideoUploadInstruction {
    firstByte: number;
    lastByte: number;
    uploadUrl: string;
  }
  interface VideoInitResponse {
    value?: {
      uploadInstructions?: VideoUploadInstruction[];
      uploadToken?: string;
      video?: string;
    };
  }

  let initParsed: VideoInitResponse;
  try {
    initParsed = JSON.parse(initText) as VideoInitResponse;
  } catch {
    throw new Error('LinkedIn video upload init returned non-JSON response.');
  }

  const { uploadInstructions, uploadToken, video } = initParsed.value ?? {};
  if (!uploadInstructions || !uploadInstructions.length) {
    throw new Error('LinkedIn video upload init did not return upload instructions.');
  }
  if (!uploadToken) {
    throw new Error('LinkedIn video upload init did not return an upload token.');
  }
  if (!video) {
    throw new Error('LinkedIn video upload init did not return a video URN.');
  }

  // Step 2: Upload each part
  const uploadedPartIds: string[] = [];
  for (const instruction of uploadInstructions) {
    const partBytes = params.videoBytes.slice(instruction.firstByte, instruction.lastByte + 1);
    const partResponse = await fetchImpl(instruction.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: partBytes as BodyInit,
    });

    if (!partResponse.ok) {
      const errText = await partResponse.text().catch(() => '');
      throw new LinkedInApiError(
        `LinkedIn video part upload failed (${partResponse.status}): ${errText || partResponse.statusText}`,
        partResponse.status,
        errText,
      );
    }

    const etag = partResponse.headers.get('etag') ?? partResponse.headers.get('ETag');
    if (etag) {
      uploadedPartIds.push(etag.replace(/"/g, ''));
    }
  }

  if (uploadedPartIds.length === 0) {
    throw new Error('LinkedIn video upload returned no ETags from part uploads.');
  }

  // Step 3: Finalize upload
  const finalizeResponse = await requestWithRetry(
    `${LINKEDIN_VIDEOS_API_URL}?action=finalizeUpload`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
        'LinkedIn-Version': apiVersion,
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        finalizeUploadRequest: {
          uploadToken,
          uploadedPartIds,
          video,
        },
      }),
    },
    fetchImpl,
  );

  const finalizeText = await finalizeResponse.text().catch(() => '');
  if (!finalizeResponse.ok) {
    throw new LinkedInApiError(
      `LinkedIn video upload finalization failed (${finalizeResponse.status}): ${finalizeText || finalizeResponse.statusText}`,
      finalizeResponse.status,
      finalizeText,
    );
  }

  return video;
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

  // Media integration: upload cover image or video and bind the URN to the
  // post payload. Uses the mediaResolver (provided by the pipeline script)
  // to read local asset bytes, then uploads via Images/Videos API.
  if (options.mediaResolver && entry.media) {
    const mediaResult = await options.mediaResolver(entry.media);
    if (mediaResult) {
      const { bytes, title } = mediaResult;

      if (entry.media.kind === 'native-video') {
        const videoUrn = await uploadLinkedInVideo({
          accessToken: token,
          ownerUrn: authorUrn,
          videoBytes: bytes,
          fetchImpl,
          apiVersion,
        });
        // Replace article content with video media for native-video posts.
        payload.content = {
          media: { title, id: videoUrn },
        };
        delete payload.content?.article;
      } else {
        // cover-image or opengraph-card → upload as image, bind as thumbnail.
        const imageUrn = await uploadLinkedInImage({
          accessToken: token,
          ownerUrn: authorUrn,
          imageBytes: bytes,
          fetchImpl,
          apiVersion,
        });
        if (payload.content?.article) {
          payload.content.article.thumbnail = imageUrn;
        } else {
          payload.content = {
            media: { title, id: imageUrn },
          };
        }
      }
    }
  } else if (payload.content?.article) {
    // No media resolver available — strip the placeholder thumbnail.
    const currentThumbnail = payload.content.article.thumbnail;
    if (currentThumbnail) {
      const resolved = currentThumbnail.replace('{{IMAGE_URN}}', '');
      if (resolved) {
        payload.content.article.thumbnail = resolved;
      } else {
        delete payload.content.article.thumbnail;
      }
    }
  }

  // Pre-flight: verify the token has organization posting permission before
  // attempting any POST. This avoids 22 redundant 400 failures in batch mode.
  if (
    authorUrn.startsWith('urn:li:organization:') &&
    !options.skipPermissionCheck
  ) {
    const authCheck = await checkOrganizationPermissions(token, authorUrn, fetchImpl);
    if (!authCheck.authorized) {
      throw new LinkedInApiError(
        `LinkedIn organization permission check failed for ${authorUrn}: ${authCheck.message}`,
        403,
        authCheck.message,
      );
    }
  }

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
    let scopeHint = '';
    if (
      postResponse.status === 400 &&
      errText.includes('Organization Or Events permissions')
    ) {
      scopeHint = ` ${ORGANIZATION_SCOPE_HINT}`;
    } else if (
      postResponse.status === 403 &&
      authorUrn.startsWith('urn:li:organization:')
    ) {
      scopeHint = ' (Hint: posting to an organization URN requires LinkedIn Community Management API with w_organization_social; standard Share on LinkedIn w_member_social only authorizes urn:li:person:<sub> / target=member.)';
    }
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

  // First comments are disabled by default — the canonical blog URL is now
  // bound inside the post body. Only post a comment if explicitly requested
  // AND the entry has non-empty firstCommentText.
  if ((options.postFirstComment ?? false) && postUrn && entry.firstCommentText) {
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
