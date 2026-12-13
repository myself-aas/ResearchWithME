import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { loadPosts } from '../lib/content/load';
import { buildCompanyPack, LINKEDIN_COMPANY_URN } from '../lib/linkedin/pipeline';
import { updateCompanyPosts, validatePostMappings } from '../lib/linkedin/update';

const entries = buildCompanyPack(loadPosts({ includeDrafts: false })).entries;
const mapping = { slug: entries[0].slug, postUrn: 'urn:li:share:123' };
const validPost = { id: mapping.postUrn, author: LINKEDIN_COMPANY_URN, lifecycleState: 'PUBLISHED', commentary: 'original' };

describe('LinkedIn in-place update', () => {
  it('refuses bulk creation without an explicit publish flag', () => {
    expect(() => execFileSync(process.execPath, ['--import', 'tsx', 'scripts/linkedin/pipeline.ts', '--publish-all'], { stdio: 'pipe', env: { ...process.env, LINKEDIN_ACCESS_TOKEN: '' } })).toThrow(/explicit --publish/);
  });
  it('rejects malformed, duplicate, and unpublished mappings before any calls', () => {
    expect(() => validatePostMappings([], entries)).toThrow();
    expect(() => validatePostMappings([mapping, mapping], entries)).toThrow(/Duplicate/);
    expect(() => validatePostMappings([{ ...mapping, slug: 'not-published' }], entries)).toThrow(/Unknown/);
    expect(() => validatePostMappings([{ ...mapping, postUrn: 'https://example.com' }], entries)).toThrow(/Invalid/);
  });
  it('previews before and after without writes', async () => {
    const methods: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => { methods.push(init?.method ?? 'GET'); return Response.json(validPost); };
    const result = await updateCompanyPosts({ mappings: [mapping], entries, accessToken: 'test', fetchImpl });
    expect(methods).toEqual(['GET']);
    expect(result.mode).toBe('preview');
    expect(result.posts[0]).toMatchObject({ before: 'original', after: entries[0].bodyText });
  });
  it('refuses all writes if any post is not owned by the company', async () => {
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => { calls.push(init?.method ?? 'GET'); return Response.json({ ...validPost, author: 'urn:li:organization:1' }); };
    await expect(updateCompanyPosts({ mappings: [mapping], entries, accessToken: 'test', fetchImpl, apply: true })).rejects.toThrow(/No posts updated/);
    expect(calls).toEqual(['GET']);
  });
  it('uses a partial update of commentary only and does not create or attach media', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl: typeof fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      return init?.method === 'POST' ? new Response(null, { status: 204 }) : Response.json(validPost);
    };
    const result = await updateCompanyPosts({ mappings: [mapping], entries, accessToken: 'test', fetchImpl, apply: true });
    expect(result.posts[0]).toMatchObject({ status: 'updated' });
    expect(calls[1].url).toContain(encodeURIComponent(mapping.postUrn));
    expect(calls[1].init?.headers).toMatchObject({ 'X-RestLi-Method': 'PARTIAL_UPDATE' });
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ patch: { $set: { commentary: entries[0].bodyText } } });
  });
  it('reports failures and stops without writing later posts', async () => {
    const second = { slug: entries[1].slug, postUrn: 'urn:li:ugcPost:456' };
    let writes = 0;
    const fetchImpl: typeof fetch = async (url, init) => {
      if (init?.method === 'POST') { writes++; return new Response(null, { status: 403 }); }
      const id = String(url).includes(encodeURIComponent(second.postUrn)) ? second.postUrn : mapping.postUrn;
      return Response.json({ ...validPost, id });
    };
    const result = await updateCompanyPosts({ mappings: [mapping, second], entries, accessToken: 'test', fetchImpl, apply: true });
    expect(writes).toBe(1);
    expect(result).toMatchObject({ stoppedEarly: true, posts: [{ status: 'failed' }] });
  });
});
