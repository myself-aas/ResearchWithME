import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPosts } from '../lib/content/load';
import {
  buildCompanyPack,
  buildCompanyPostEntry,
  LINKEDIN_COMPANY_ID,
  LINKEDIN_COMPANY_URL,
  LINKEDIN_COMPANY_URN,
  LINKEDIN_LIMITS,
  renderCompanyPackMarkdown,
  validateCompanyPostEntry,
} from '../lib/linkedin/pipeline';
import {
  checkOrganizationPermissions,
  exchangeRefreshToken,
  LinkedInApiError,
  normalizeAuthorUrn,
  normalizeCompanyUrn,
  publishCompanyEntry,
  resolveMemberUrn,
} from '../lib/linkedin/publisher';

describe('LinkedIn Company Page MDX pipeline', () => {
  const posts = loadPosts({ includeDrafts: false });
  const pack = buildCompanyPack(posts);

  it('targets only the ResearchWithMe LinkedIn Company Page (urn:li:organization:144133153)', () => {
    expect(pack.company.organizationId).toBe(LINKEDIN_COMPANY_ID);
    expect(pack.company.organizationUrn).toBe(LINKEDIN_COMPANY_URN);
    expect(pack.company.pageUrl).toBe(LINKEDIN_COMPANY_URL);
    expect(pack.totalPosts).toBe(posts.length);
    expect(pack.totalPosts).toBeGreaterThanOrEqual(22);

    for (const entry of pack.entries) {
      expect(entry.restPostPayload.author).toBe(LINKEDIN_COMPANY_URN);
      expect(entry.restPostPayload.visibility).toBe('PUBLIC');
      expect(entry.restPostPayload.distribution.feedDistribution).toBe('MAIN_FEED');
      expect(entry.restPostPayload.content?.article?.source).toBe(entry.canonicalUrl);
    }
  });

  it('produces valid, non-cringe Company Page posts with canonical URL in the body for every published MDX essay', () => {
    for (const entry of pack.entries) {
      expect(validateCompanyPostEntry(entry)).toEqual([]);
      expect(entry.charCount).toBeLessThanOrEqual(LINKEDIN_LIMITS.maxCommentaryChars);
      expect(entry.charCount).toBeGreaterThanOrEqual(400);
      expect(entry.hookLength).toBeLessThanOrEqual(LINKEDIN_LIMITS.maxHookChars);
      expect(entry.hashtags.length).toBeGreaterThanOrEqual(LINKEDIN_LIMITS.minHashtags);
      expect(entry.hashtags.length).toBeLessThanOrEqual(LINKEDIN_LIMITS.maxHashtags);
      expect(entry.bodyText).toContain(entry.canonicalUrl);
      expect(entry.utmUrl).toContain(`https://researchwith.me/blog/${entry.slug}?`);
      expect(entry.utmUrl).toContain('utm_source=linkedin');
      expect(entry.utmUrl).toContain('utm_medium=company_page');
      expect(entry.firstCommentText ?? '').toBe('');
    }
  });

  it('pairs every essay with an existing visual asset on disk or an Open Graph card', () => {
    const nativeVideos = pack.entries.filter((e) => e.media.kind === 'native-video');
    const coverImages = pack.entries.filter((e) => e.media.kind === 'cover-image');
    const ogCards = pack.entries.filter((e) => e.media.kind === 'opengraph-card');

    expect(nativeVideos.length).toBeGreaterThanOrEqual(20);
    expect(coverImages.length + ogCards.length + nativeVideos.length).toBe(pack.totalPosts);

    for (const entry of pack.entries) {
      if (entry.media.assetPath.startsWith('public/')) {
        expect(existsSync(path.join(process.cwd(), entry.media.assetPath))).toBe(true);
      } else {
        expect(entry.media.assetPath).toBe(`/blog/${entry.slug}/opengraph-image`);
      }
    }
  });

  it('stays byte-identical with committed docs/linkedin/company-post-pack.{json,md}', () => {
    const jsonPath = path.join(process.cwd(), 'docs', 'linkedin', 'company-post-pack.json');
    const mdPath = path.join(process.cwd(), 'docs', 'linkedin', 'company-post-pack.md');
    expect(existsSync(jsonPath)).toBe(true);
    expect(existsSync(mdPath)).toBe(true);

    expect(readFileSync(jsonPath, 'utf8')).toBe(`${JSON.stringify(pack, null, 2)}\n`);
    expect(readFileSync(mdPath, 'utf8')).toBe(renderCompanyPackMarkdown(pack));
  });

  it('flags engagement-bait clichés and missing canonical URL in body commentary', () => {
    const sample = buildCompanyPostEntry(posts[0]);

    const baitIssues = validateCompanyPostEntry({
      ...sample,
      bodyText: `I'm thrilled to announce our latest post!\n\n${sample.bodyText}`,
      charCount: sample.charCount + 44,
    });
    expect(baitIssues.some((msg) => msg.includes('banned engagement-bait/cringe'))).toBe(true);

    const missingUrlIssues = validateCompanyPostEntry({
      ...sample,
      bodyText: sample.bodyText.replace(sample.canonicalUrl, ''),
      charCount: sample.charCount - sample.canonicalUrl.length,
    });
    expect(missingUrlIssues.some((msg) => msg.includes('post body is missing the canonical blog URL'))).toBe(true);
  });

  it('supports dry-run preview without network access and fails closed without LINKEDIN_ACCESS_TOKEN', async () => {
    const entry = pack.entries[0];

    const dry = await publishCompanyEntry(entry, { dryRun: true });
    expect(dry.mode).toBe('dry-run');
    expect(dry.authorUrn).toBe(LINKEDIN_COMPANY_URN);
    expect(dry.firstCommentPosted).toBe(false);

    await expect(
      publishCompanyEntry(entry, {
        dryRun: false,
        accessToken: '',
      }),
    ).rejects.toThrow(/Missing LINKEDIN_ACCESS_TOKEN/);
  });

  it('publishes to /rest/posts and posts the UTM first comment via /rest/socialActions when explicitly requested', async () => {
    const entry = { ...pack.entries[0], firstCommentText: 'Test first comment with UTM URL' };
    const calls: Array<{ url: string; init?: RequestInit }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });

      if (url.endsWith('/rest/posts')) {
        return new Response('', {
          status: 201,
          headers: { 'x-restli-id': 'urn:li:share:9876543210' },
        });
      }

      if (url.includes('/rest/socialActions/')) {
        return new Response(JSON.stringify({ id: 'urn:li:comment:(urn:li:share:9876543210,111)' }), {
          status: 201,
          headers: { 'x-restli-id': 'urn:li:comment:(urn:li:share:9876543210,111)' },
        });
      }

      return new Response('Not Found', { status: 404 });
    };

    const published = await publishCompanyEntry(entry, {
      dryRun: false,
      accessToken: 'test-oauth-token',
      companyUrn: '144133153',
      skipPermissionCheck: true,
      postFirstComment: true,
      fetchImpl: mockFetch,
    });

    expect(published.mode).toBe('published');
    expect(published.authorUrn).toBe('urn:li:organization:144133153');
    expect(published.postUrn).toBe('urn:li:share:9876543210');
    expect(published.firstCommentPosted).toBe(true);
    expect(published.commentUrn).toBe('urn:li:comment:(urn:li:share:9876543210,111)');
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://api.linkedin.com/rest/posts');
    expect(calls[1].url).toBe(
      'https://api.linkedin.com/rest/socialActions/urn%3Ali%3Ashare%3A9876543210/comments',
    );
  });

  it('checks organization permissions via /organizationAuthorizations before posting', async () => {
    const authCheckFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/organizationAuthorizations')) {
        return new Response(
          JSON.stringify({
            elements: [
              {
                roles: ['ADMINISTRATOR'],
                permissions: [
                  { type: 'ORGANIC_SHARE_CREATE' },
                  { type: 'ORGANIC_SHARE_EDIT' },
                  { type: 'ORGANIC_SHARE_DELETE' },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const result = await checkOrganizationPermissions(
      'test-token',
      'urn:li:organization:144133153',
      authCheckFetch,
    );
    expect(result.authorized).toBe(true);
    expect(result.organizationUrn).toBe('urn:li:organization:144133153');
    expect(result.role).toBe('ADMINISTRATOR');
    expect(result.permissions).toContain('ORGANIC_SHARE_CREATE');
    expect(result.message).toContain('Authorized');
  });

  it('reports unauthorized when token lacks ORGANIC_SHARE_CREATE permission', async () => {
    const authCheckFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/organizationAuthorizations')) {
        return new Response(
          JSON.stringify({
            elements: [
              {
                roles: ['ANALYST'],
                permissions: [
                  { type: 'OrganizationContentAuthorizationActionType', value: 'VISITOR_ANALYTICS_READ' },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const result = await checkOrganizationPermissions(
      'test-token',
      'urn:li:organization:144133153',
      authCheckFetch,
    );
    expect(result.authorized).toBe(false);
    expect(result.message).toContain('lacks ORGANIC_SHARE_CREATE');
    expect(result.message).toContain('w_organization_social');
  });

  it('pre-flight permission check blocks publish when token lacks organization scope', async () => {
    const entry = pack.entries[0];

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/organizationAuthorizations')) {
        return new Response('{"message":"Forbidden","status":403}', { status: 403 });
      }
      return new Response('Not Found', { status: 404 });
    };

    await expect(
      publishCompanyEntry(entry, {
        dryRun: false,
        accessToken: 'test-token-without-org-scope',
        companyUrn: '144133153',
        fetchImpl: mockFetch,
      }),
    ).rejects.toThrow(/LinkedIn organization permission check failed/);
    await expect(
      publishCompanyEntry(entry, {
        dryRun: false,
        accessToken: 'test-token-without-org-scope',
        companyUrn: '144133153',
        fetchImpl: mockFetch,
      }),
    ).rejects.toThrow(/w_organization_social/);
  });

  it('treats a 403 first-comment failure as a partial success when the share was already created', async () => {
    const entry = { ...pack.entries[0], firstCommentText: 'Test first comment' };

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/rest/posts')) {
        return new Response('', {
          status: 201,
          headers: { 'x-restli-id': 'urn:li:share:9988776655' },
        });
      }
      if (url.includes('/rest/socialActions/')) {
        return new Response(
          JSON.stringify({
            status: 403,
            serviceErrorCode: 100,
            code: 'ACCESS_DENIED',
            message: 'Not enough permissions to access: partnerApiSocialActions.CREATE.20260401',
          }),
          { status: 403 },
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const published = await publishCompanyEntry(entry, {
      dryRun: false,
      accessToken: 'test-oauth-token',
      companyUrn: '144133153',
      skipPermissionCheck: true,
      postFirstComment: true,
      fetchImpl: mockFetch,
    });

    expect(published.mode).toBe('published');
    expect(published.postUrn).toBe('urn:li:share:9988776655');
    expect(published.firstCommentPosted).toBe(false);
    expect(published.commentUrn).toBeUndefined();
    expect(published.commentError?.status).toBe(403);
    expect(published.commentError?.message).toContain('partnerApiSocialActions.CREATE');
    expect(published.commentError?.message).toContain('Hint');
  });

  it('normalizes organization URNs and surfaces structured LinkedInApiError on HTTP failures', async () => {
    expect(normalizeCompanyUrn()).toBe(LINKEDIN_COMPANY_URN);
    expect(normalizeCompanyUrn('144133153')).toBe(LINKEDIN_COMPANY_URN);
    expect(normalizeCompanyUrn('urn:li:organization:144133153')).toBe(LINKEDIN_COMPANY_URN);
    expect(() => normalizeCompanyUrn('urn:li:person:abc')).toThrow(/Invalid LINKEDIN_COMPANY_URN/);

    const failingFetch: typeof fetch = async () =>
      new Response('{"message":"Insufficient permissions"}', { status: 403 });

    await expect(
      publishCompanyEntry(pack.entries[0], {
        dryRun: false,
        accessToken: 'token-without-org-scope',
        fetchImpl: failingFetch,
      }),
    ).rejects.toBeInstanceOf(LinkedInApiError);
  });

  it('supports OAuth refresh-token exchange and OpenID member URN resolution (w_member_social)', async () => {
    expect(normalizeAuthorUrn('member')).toBe('member');
    expect(normalizeAuthorUrn('urn:li:person:abc_123')).toBe('urn:li:person:abc_123');

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/oauth/v2/accessToken')) {
        return new Response(JSON.stringify({ access_token: 'fresh-access-token' }), { status: 200 });
      }
      if (url.includes('/v2/userinfo')) {
        return new Response(JSON.stringify({ sub: 'member_sub_42' }), { status: 200 });
      }
      if (url.endsWith('/rest/posts')) {
        return new Response('', {
          status: 201,
          headers: { 'x-restli-id': 'urn:li:share:5550001' },
        });
      }
      if (url.includes('/rest/socialActions/')) {
        return new Response('', {
          status: 201,
          headers: { 'x-restli-id': 'urn:li:comment:(urn:li:share:5550001,1)' },
        });
      }
      return new Response('Not Found', { status: 404 });
    };

    const token = await exchangeRefreshToken({
      clientId: '86z5eexso9z5rw',
      clientSecret: 'test-secret',
      refreshToken: 'test-refresh',
      fetchImpl: mockFetch,
    });
    expect(token).toBe('fresh-access-token');

    const memberUrn = await resolveMemberUrn(token, mockFetch);
    expect(memberUrn).toBe('urn:li:person:member_sub_42');

    const published = await publishCompanyEntry({ ...pack.entries[0], firstCommentText: 'Test comment' }, {
      dryRun: false,
      clientId: '86z5eexso9z5rw',
      clientSecret: 'test-secret',
      refreshToken: 'test-refresh',
      authorUrn: 'member',
      postFirstComment: true,
      fetchImpl: mockFetch,
    });

    expect(published.mode).toBe('published');
    expect(published.tokenRefreshed).toBe(true);
    expect(published.authorUrn).toBe('urn:li:person:member_sub_42');
    expect(published.postUrn).toBe('urn:li:share:5550001');
    expect(published.firstCommentPosted).toBe(true);
  });

  describe('media upload', () => {
    it('uploads an image via the Images API and returns a urn:li:image URN', async () => {
      const mockFetch: typeof fetch = async (input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('action=initializeUpload') && url.includes('/rest/images')) {
          return new Response(
            JSON.stringify({
              value: {
                uploadUrl: 'https://upload.linkedin.com/dms-uploads/abc/uploaded-image/0',
                image: 'urn:li:image:C4E10AQFn10iWtKexVA',
              },
            }),
            { status: 200 },
          );
        }
        if (url.startsWith('https://upload.linkedin.com/')) {
          return new Response('', { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      };

      const { uploadLinkedInImage } = await import('../lib/linkedin/publisher');
      const imageUrn = await uploadLinkedInImage({
        accessToken: 'test-token',
        ownerUrn: 'urn:li:organization:144133153',
        imageBytes: new Uint8Array([1, 2, 3]),
        fetchImpl: mockFetch,
      });

      expect(imageUrn).toBe('urn:li:image:C4E10AQFn10iWtKexVA');
    });

    it('uploads a video via the Videos API and returns a urn:li:video URN', async () => {
      const mockFetch: typeof fetch = async (input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('action=initializeUpload') && url.includes('/rest/videos')) {
          return new Response(
            JSON.stringify({
              value: {
                uploadInstructions: [
                  { firstByte: 0, lastByte: 3, uploadUrl: 'https://upload.linkedin.com/part1' },
                ],
                uploadToken: 'upload-token-123',
                video: 'urn:li:video:C4E10AQFn10iWtKexVB',
              },
            }),
            { status: 200 },
          );
        }
        if (url.startsWith('https://upload.linkedin.com/part1')) {
          return new Response('', { status: 200, headers: { etag: '"abc123"' } });
        }
        if (url.includes('action=finalizeUpload')) {
          return new Response(JSON.stringify({ value: {} }), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      };

      const { uploadLinkedInVideo } = await import('../lib/linkedin/publisher');
      const videoUrn = await uploadLinkedInVideo({
        accessToken: 'test-token',
        ownerUrn: 'urn:li:organization:144133153',
        videoBytes: new Uint8Array([1, 2, 3, 4]),
        fetchImpl: mockFetch,
      });

      expect(videoUrn).toBe('urn:li:video:C4E10AQFn10iWtKexVB');
    });

    it('replaces the article content with video media when mediaResolver returns native-video bytes', async () => {
      const entry = { ...pack.entries[0], firstCommentText: '' };

      const mockFetch: typeof fetch = async (input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('action=initializeUpload') && url.includes('/rest/videos')) {
          return new Response(
            JSON.stringify({
              value: {
                uploadInstructions: [
                  { firstByte: 0, lastByte: 3, uploadUrl: 'https://upload.linkedin.com/vid' },
                ],
                uploadToken: 'tok',
                video: 'urn:li:video:vid123',
              },
            }),
            { status: 200 },
          );
        }
        if (url.startsWith('https://upload.linkedin.com/')) {
          return new Response('', { status: 200, headers: { etag: '"v1"' } });
        }
        if (url.includes('action=finalizeUpload')) {
          return new Response(JSON.stringify({ value: {} }), { status: 200 });
        }
        if (url.endsWith('/rest/posts')) {
          return new Response('', { status: 201, headers: { 'x-restli-id': 'urn:li:share:media-test' } });
        }
        return new Response('Not Found', { status: 404 });
      };

      const published = await publishCompanyEntry(entry, {
        dryRun: false,
        accessToken: 'test-token',
        companyUrn: '144133153',
        skipPermissionCheck: true,
        mediaResolver: async () => ({ bytes: new Uint8Array([1, 2, 3]), title: 'Cover' }),
        fetchImpl: mockFetch,
      });

      expect(published.postUrn).toBe('urn:li:share:media-test');
    });
  });
});
