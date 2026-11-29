import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAllPosts, getSearchIndex, loadPosts, toPlainText } from '@/lib/content/posts';
import { searchDocs } from '@/lib/search';
import { retrievePassages } from '@/lib/assistant/retrieval';
import { publishedPosts } from '@/lib/content/snapshot.generated';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('published content snapshot', () => {
  it('matches validated source posts exactly, without drafts', () => {
    expect(publishedPosts).toEqual(JSON.parse(JSON.stringify(loadPosts({ includeDrafts: false }))));
    expect(publishedPosts.every(post => !post.draft)).toBe(true);
  });

  it('serves production content and search when the build filesystem is absent', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const filesystemProbe = vi.spyOn(fs, 'existsSync').mockReturnValue(false);
    expect(getAllPosts()).toEqual(publishedPosts);
    expect(getSearchIndex().length).toBe(publishedPosts.length);
    expect(getSearchIndex().some(doc => doc.text.includes('Prithvi'))).toBe(true);
    expect(filesystemProbe).not.toHaveBeenCalled();
  });

  it('indexes the complete text of long posts', () => {
    const post = getAllPosts().find(post => toPlainText(post.body).length > 8000)!;
    const doc = getSearchIndex().find(doc => doc.slug === post.slug)!;
    expect(doc.text).toBe(toPlainText(post.body));
    expect(doc.text.length).toBeGreaterThan(8000);
  });

  it('finds late-article terms in both search and assistant retrieval', () => {
    const docs = getSearchIndex();
    const slug = 'prithvi-eo-2-0-multi-temporal-foundation-model';
    const doc = docs.find(entry => entry.slug === slug)!;
    expect(doc.text.slice(0, 8000).toLowerCase()).not.toContain('quadratically');
    expect(doc.text.slice(8000).toLowerCase()).toContain('quadratically');
    expect(searchDocs(docs, 'quadratically').some(entry => entry.slug === slug)).toBe(true);
    expect(retrievePassages(docs, 'quadratically').some(hit => hit.passage.slug === slug)).toBe(true);
  });

  it('keeps production snapshot out of the client content-types module', () => {
    const source = fs.readFileSync('lib/content/types.ts', 'utf8');
    expect(source).not.toContain('snapshot.generated');
    expect(source).not.toContain("from './load'");
  });
});
