import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getAllPostMeta } from '@/lib/content/posts';
import { AUTHOR } from '@/lib/site';

describe('/about page trust and routing architecture', () => {
  const aboutSource = readFileSync(path.join(process.cwd(), 'app', 'about', 'page.tsx'), 'utf8');

  it('surfaces reader-centered positioning, author identity, and ORCID above the fold', () => {
    expect(aboutSource).toContain('Know which research claims and open-source code hold up before you build on them.');
    expect(aboutSource).toContain('0009-0003-5734-1519');
    expect(aboutSource).toContain('AUTHOR.avatar');
    expect(aboutSource).toContain('profilePageJsonLd()');
  });

  it('links to verified representative essays that exist in the published MDX corpus', () => {
    const publishedSlugs = new Set(getAllPostMeta().map((post) => post.slug));
    for (const slug of [
      'prithvi-eo-2-0-multi-temporal-foundation-model',
      'apache-airflow-review-should-you-use-it',
      'reproducing-a-benchmark-that-did-not-survive',
    ]) {
      expect(publishedSlugs.has(slug)).toBe(true);
      expect(aboutSource).toContain(slug);
    }
  });

  it('includes authentic workspace photography and soft contextual routing without aggressive CTAs', () => {
    expect(aboutSource).toContain('/images/reme-research-desk.webp');
    expect(aboutSource).toContain('href="/blog"');
    expect(aboutSource).toContain('href="/assistant"');
    expect(aboutSource).toContain('href="/lab"');
    expect(aboutSource).toContain('href="/contact"');
    expect(AUTHOR.links.length).toBeGreaterThanOrEqual(6);
  });
});
