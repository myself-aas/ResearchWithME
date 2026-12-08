import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOOTER_SECTIONS, NAV } from '@/lib/site';
import {
  collectionPageJsonLd,
  profilePageJsonLd,
  tagIndexJsonLd,
  webPageJsonLd,
} from '@/lib/seo/jsonld';

describe('site-wide information architecture & navigation hierarchy', () => {
  it('organizes footer links into themed Explore and Publication columns without duplicating internal RSS in Elsewhere', () => {
    expect(FOOTER_SECTIONS.map((s) => s.title)).toEqual(['Explore', 'Publication']);
    const exploreHrefs = FOOTER_SECTIONS[0].items.map((item) => item.href);
    const pubHrefs = FOOTER_SECTIONS[1].items.map((item) => item.href);

    expect(exploreHrefs).toEqual(['/blog', '/tags', '/lab', '/assistant', '/search']);
    expect(pubHrefs).toEqual(['/about', '/contact', '/privacy', '/rss.xml', '/llms.txt']);
    expect(NAV.map((item) => item.href)).toEqual(['/blog', '/tags', '/lab']);

    const footerSource = readFileSync(
      path.join(process.cwd(), 'components', 'layout', 'SiteFooter.tsx'),
      'utf8',
    );
    expect(footerSource).toContain("AUTHOR.links.filter((link) => link.href.startsWith('http'))");
  });

  it('exposes Assistant, Search, About, and Contact in the mobile navigation drawer and command search', () => {
    const mobileSource = readFileSync(
      path.join(process.cwd(), 'components', 'layout', 'MobileMenu.tsx'),
      'utf8',
    );
    for (const route of ['/blog', '/tags', '/lab', '/assistant', '/search', '/about', '/contact']) {
      expect(mobileSource).toContain(`href: '${route}'`);
    }

    const searchClientSource = readFileSync(
      path.join(process.cwd(), 'components', 'search', 'SearchClient.tsx'),
      'utf8',
    );
    for (const route of ['/blog', '/tags', '/lab', '/assistant', '/about', '/contact', '/privacy']) {
      expect(searchClientSource).toContain(`href: '${route}'`);
    }
  });

  it('emits matching BreadcrumbList structured data across profile, collection, topic, and web pages', () => {
    const aboutGraph = profilePageJsonLd([{ name: 'Home', href: '/' }, { name: 'About' }])['@graph'];
    expect(aboutGraph.some((node) => node['@type'] === 'BreadcrumbList')).toBe(true);

    const tagsGraph = tagIndexJsonLd(
      [{ tag: 'reproducibility', slug: 'reproducibility', count: 5 }],
      [{ name: 'Home', href: '/' }, { name: 'Topics' }],
    )['@graph'];
    expect(tagsGraph.some((node) => node['@type'] === 'BreadcrumbList')).toBe(true);

    const blogGraph = collectionPageJsonLd({
      name: 'Archive',
      description: 'All essays',
      path: '/blog',
      posts: [],
      crumbs: [{ name: 'Home', href: '/' }, { name: 'Writing' }],
    })['@graph'];
    expect(blogGraph.some((node) => node['@type'] === 'BreadcrumbList')).toBe(true);

    const labGraph = webPageJsonLd({
      name: 'Figure lab',
      description: 'Interactive figures',
      path: '/lab',
      crumbs: [{ name: 'Home', href: '/' }, { name: 'Lab' }],
    })['@graph'];
    expect(labGraph.some((node) => node['@type'] === 'BreadcrumbList')).toBe(true);
  });

  it('connects /lab adopted figures to their essays and /tags/[tag] hubs to co-occurring topics', () => {
    const labSource = readFileSync(path.join(process.cwd(), 'app', 'lab', 'page.tsx'), 'utf8');
    expect(labSource).toContain('Used in:');
    expect(labSource).toContain('figure.posts');

    const tagPageSource = readFileSync(path.join(process.cwd(), 'app', 'tags', '[tag]', 'page.tsx'), 'utf8');
    expect(tagPageSource).toContain('Related topics in this cluster');
    expect(tagPageSource).toContain('coOccurringCounts');
  });
});
