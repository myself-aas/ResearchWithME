import { describe, expect, it } from 'vitest';
import { GET } from '@/app/feed.json/route';

describe('JSON Feed', () => {
  it('provides required item content, not only summaries', async () => {
    const feed = await GET().json();
    expect(feed.version).toBe('https://jsonfeed.org/version/1.1');
    expect(feed.items.length).toBeGreaterThan(0);
    for (const item of feed.items) {
      expect(item.id).toBeTruthy();
      expect(typeof item.content_text === 'string' || typeof item.content_html === 'string').toBe(true);
      expect(item.content_text.length).toBeGreaterThan(0);
    }
  });
});
