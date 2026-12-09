import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import publication from '@/docs/writing/publication-manifest.json';
import revision from '@/docs/writing/revision-manifest.json';

/**
 * Offline certification for the isometric explainer videos.
 *
 * The clips are rendered by videos/3d-shorts/build-isometric-explainer.mjs
 * from a locked isometric visual system: true 30-degree projection, constant
 * 2px line art, 4-colour palette, per-scene subtitles, and TTS narration audio.
 * Rendering needs no browser, so these ARE verifiable offline. What this
 * asserts is the part that silently rots: that every cover still has a clip,
 * the clips keep their geometry, carry an audio track, and every post still
 * embeds its own.
 */

const VIDEOS = 'public/videos';
const COVERS = 'public/images/covers';

/** cover filename -> post slug, mirroring the site's cover↔post contract. */
const SLUG_ALIAS: Record<string, string> = {
  'grape-berry-temperature-forecasting-cover': 'grape-berry-temperature-forecasting-fam-lstm',
  'selective-walnut-vibration-harvesting-cover':
    'selective-walnut-vibration-harvesting-coupling-model',
};

/**
 * Covers that exist in the covers directory but do not have a 3D explainer
 * short. Prithvi-EO-2.0 is a deep technical post whose cover moved into the
 * covers directory (from a standalone jpeg) as part of the hyper-realistic
 * cover regeneration, but it never had an embedded video clip.
 */
const COVERS_WITHOUT_VIDEO = new Set(['prithvi-temporal-layers']);

const covers = readdirSync(COVERS)
  .filter((file) => file.endsWith('.webp'))
  .map((file) => file.replace(/\.webp$/, ''))
  .sort();

const videoCovers = covers.filter((c) => !COVERS_WITHOUT_VIDEO.has(c));

const slugFor = (cover: string) => SLUG_ALIAS[cover] ?? cover;

/** Minimal ISO BMFF header walk — enough to read ftyp major brand. */
function mp4Brand(box: Buffer): string {
  expect(box.subarray(4, 8).toString('latin1')).toBe('ftyp');
  return box.subarray(8, 12).toString('latin1');
}

describe('isometric explainer videos', () => {
  it('ships exactly one five-scene clip per deployed cover', () => {
    const clips = readdirSync(VIDEOS)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => f.replace(/\.mp4$/, ''))
      .sort();
    expect(clips).toEqual(videoCovers.map(slugFor));
  });

  it('keeps every clip a real, self-contained 32 s H.264 MP4 with audio, of sane weight', () => {
    const hashes = new Set<string>();
    for (const cover of videoCovers) {
      const path = `${VIDEOS}/${slugFor(cover)}.mp4`;
      const bytes = readFileSync(path);
      expect(bytes.byteLength, path).toBeGreaterThan(10_000);
      expect(bytes.byteLength, `${path} is unexpectedly heavy`).toBeLessThan(2_000_000);
      expect(mp4Brand(bytes)).toBe('isom');
      // moov before mdat => the clip starts without a full download.
      expect(bytes.indexOf('moov'), `${path} missing moov`).toBeGreaterThan(-1);
      expect(bytes.indexOf('moov'), `${path} is not faststart`).toBeLessThan(
        bytes.indexOf('mdat'),
      );
      // Audio track: the mp4a box (AAC in MP4) must be present.
      expect(bytes.indexOf('mp4a'), `${path} missing audio track`).toBeGreaterThan(-1);
      // mvhd carries timescale + duration; assert the 32 s five-scene contract.
      const mvhd = bytes.indexOf('mvhd');
      expect(mvhd, `${path} missing mvhd`).toBeGreaterThan(-1);
      const timescale = bytes.readUInt32BE(mvhd + 16);
      const duration = bytes.readUInt32BE(mvhd + 20);
      expect(Math.round(duration / timescale), `${path} duration drifted`).toBe(32);
      hashes.add(createHash('sha256').update(bytes).digest('hex'));
    }
    expect(hashes.size).toBe(videoCovers.length);
  });

  it('embeds each clip in its own post, after the lead paragraph', () => {
    const bySlug = new Map(revision.posts.map((p) => [p.slug, p]));
    for (const cover of videoCovers) {
      const slug = slugFor(cover);
      const entry = bySlug.get(slug);
      expect(entry, `no revision entry for ${slug}`).toBeDefined();
      const raw = readFileSync(`content/posts/${entry!.file}`, 'utf8');
      const { content } = matter(raw);

      expect(content, `${slug} missing its clip`).toContain(`/videos/${slug}.mp4`);
      // The poster must be the post's own cover, so art and clip cannot diverge.
      expect(content).toContain(`poster="/images/covers/${cover}.webp"`);
      expect(content.match(/<Video\b/g)?.length, `${slug} has duplicate embeds`).toBe(1);
      // Embed sits above the first section heading, i.e. in the lead.
      const embedAt = content.indexOf('<Video');
      const firstHeading = content.indexOf('\n## ');
      expect(embedAt).toBeLessThan(firstHeading);
    }
  });

  it('keeps the cover contract the clips are built from intact', () => {
    expect(covers).toHaveLength(21);
    expect(videoCovers).toHaveLength(20);
    expect(publication.covers).toHaveLength(17);
    for (const cover of publication.covers) {
      expect(statSync(`public${cover.cover}`).size).toBeLessThan(150_000);
    }
  });
});
