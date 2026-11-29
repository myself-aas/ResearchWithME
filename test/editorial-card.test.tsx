import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditorialCard, TopicCard } from '@/components/design/EditorialCard';
import { design } from '@/src/design';
import { selectTopicCovers } from '@/lib/content/topic-covers';
import { publishedPosts } from '@/lib/content/snapshot.generated';

const post = publishedPosts.find(item => item.cover && item.tags.length > 0)!;

describe('editorial card family', () => {
  it('selects distinct matching topic covers when available', () => {
    const first = { ...post, slug: 'first', cover: '/first.webp', tags: ['alpha', 'beta'] };
    const second = { ...post, slug: 'second', cover: '/second.webp', tags: ['beta'] };
    const topics = [{ tag: 'alpha', slug: 'alpha', count: 1 }, { tag: 'beta', slug: 'beta', count: 2 }, { tag: 'empty', slug: 'empty', count: 0 }];
    expect(selectTopicCovers(topics, [first, second])).toEqual([first, second, undefined]);
  });

  it('keeps overlay text above 7:1 even over a white image', () => {
    const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(channel => parseInt(channel, 16) / 255);
    const luminance = (values: number[]) => values.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
    const ink = rgb(design.color.roles['text-ink'].light);
    const paper = rgb(design.color.roles['bg-canvas'].light);
    const opacity = design.primitive.card.overlayOpacity;
    const worstBackground = ink.map(channel => channel * opacity + (1 - opacity));
    expect((luminance(paper) + 0.05) / (luminance(worstBackground) + 0.05)).toBeGreaterThanOrEqual(7);
  });

  it('renders complete, linked essay content and independently linked topics in server HTML', () => {
    const html = renderToStaticMarkup(<EditorialCard post={post} showTags variant="wide" />);
    expect(html).toContain('r-editorial-wide');
    expect(html).toContain(post.title);
    expect(html).toContain(post.description);
    expect(html).toContain(`href="${post.href}"`);
    expect(html).toContain('aria-label="Topics"');
    expect(html).toContain('r-editorial-action');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/s);
  });

  it('renders a fallback cover without inventing a topic image or count', () => {
    const html = renderToStaticMarkup(<TopicCard topic={{ tag: 'Research', slug: 'research', count: 1 }} compact />);
    expect(html).toContain('href="/tags/research"');
    expect(html).toContain('1 essay in the archive');
    expect(html).toContain('/images/reme-research-desk.webp');
    expect(html).toContain('<h2');
    expect(html).not.toMatch(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/s);
  });

  it('keeps an unabridged title and description with abstract fallback artwork', () => {
    const noCover = { ...post, cover: undefined, coverAlt: undefined, title: 'A very long research title '.repeat(8), description: 'Detailed explanation '.repeat(50) };
    const html = renderToStaticMarkup(<EditorialCard post={noCover} variant="compact" />);
    expect(html).toContain(noCover.title.trim());
    expect(html).toContain(noCover.description.trim());
    expect(html).toContain('r-editorial-compact');
    expect(html).toContain('Field notes');
  });
});
