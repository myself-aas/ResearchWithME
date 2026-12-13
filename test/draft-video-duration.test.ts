import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';

/** Check local video embeds in every post, including drafts. */
describe('post explainer durations', () => {
  const posts = readdirSync('content/posts')
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => ({ file, ...matter(readFileSync(path.join('content/posts', file), 'utf8')) }));

  it('keeps every local post video at least 30 seconds long', () => {
    for (const draft of posts) {
      const sources = [...draft.content.matchAll(/<Video\b[^>]*\bsrc="(\/[^\"]+\.mp4)"/gs)];
      for (const [, src] of sources) {
        const bytes = readFileSync(path.join('public', src));
        const marker = bytes.indexOf('mvhd');
        expect(marker, `${draft.file}: ${src} has no movie header`).toBeGreaterThan(-1);
        const version = bytes[marker + 4];
        const timescale = bytes.readUInt32BE(marker + (version === 1 ? 24 : 16));
        const duration = version === 1
          ? Number(bytes.readBigUInt64BE(marker + 28))
          : bytes.readUInt32BE(marker + 20);
        expect(timescale, `${src} has an invalid timescale`).toBeGreaterThan(0);
        expect(duration / timescale, `${draft.file}: ${src} is shorter than 30 seconds`)
          .toBeGreaterThanOrEqual(30);
      }
    }
  });
});
