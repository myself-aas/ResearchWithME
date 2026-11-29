import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/content/posts', () => ({
  getAllPostMeta: () => [
    { href: '/blog/local', date: '2026-01-01' },
    { href: '/blog/reprint', date: '2026-01-01', canonical: 'https://example.org/original' },
    { href: '/blog/same', date: '2026-01-01', canonical: 'https://researchwith.me/blog/same/' },
  ],
  getAllTags: () => [],
}));

import sitemap from '@/app/sitemap';

describe('sitemap canonical policy', () => {
  it('lists local canonical posts but not a reprint whose canonical is elsewhere', () => {
    const urls = sitemap().map(item => item.url);
    expect(urls).toContain('https://researchwith.me/blog/local');
    expect(urls).toContain('https://researchwith.me/blog/same');
    expect(urls).not.toContain('https://researchwith.me/blog/reprint');
    expect(urls).not.toContain('https://example.org/original');
  });
});
