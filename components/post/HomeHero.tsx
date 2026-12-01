import Link from 'next/link';
import type { ReactNode } from 'react';
import type { PostMeta } from '@/lib/content/types';
import { formatMonthYear } from '@/lib/content/format';
import { Control, DesignSlot } from '@/components/design/Primitives';
import HeroCarousel from '@/components/post/HeroCarousel';

/**
 * The hero renders as one full-bleed banner: the featured essay covers rotate
 * as the section's background images beneath the transparent header while the
 * statement (one h1, the real archive stat, a quiet secondary path) overlays
 * them. Slot spans and typography are generated, not authored; overlay ink is
 * provided by the generated `.r-hero-banner` scope. Without showcase posts the
 * hero falls back to its honest empty state on the page canvas.
 */
export default function HomeHero({ posts, archiveCount, archiveUpdated }: {
  /** Showcase posts, featured first; without them the hero stays an honest empty state. */
  posts?: PostMeta[];
  /** Real archive facts for the honesty stat line; optional so bare renders stay type-safe. */
  archiveCount?: number;
  /** Latest revision or publication date across the archive (ISO date). */
  archiveUpdated?: string;
}) {
  const showcasing = posts !== undefined && posts.length > 0;
  const statement = (empty?: ReactNode) => (
    <DesignSlot name="hero.text" className={showcasing ? 'pointer-events-auto' : ''}>
      <div className="r-flow r-flow-wide">
        <h1 id="home-hero-title" className="r-h1">Research papers and open code, reviewed in public.</h1>
        {empty ?? (archiveCount !== undefined && <p className="r-meta r-muted">
          {archiveCount} {archiveCount === 1 ? 'essay' : 'essays'} in the archive
          {archiveUpdated && <> · revised <time dateTime={archiveUpdated}>{formatMonthYear(archiveUpdated)}</time></>}
        </p>)}
        {showcasing
          ? <Link href="/about" className="r-row-link">How this site reviews</Link>
          : <Control href="/blog">Explore the archive</Control>}
      </div>
    </DesignSlot>
  );

  if (!showcasing) {
    return (
      <section aria-labelledby="home-hero-title" data-section="hero" className="r-hero">
        <div className="r-grid">
          {statement(
            <p className="r-body r-muted">Close readings of papers, repositories, and the evidence behind them. No articles published yet.</p>,
          )}
          <DesignSlot name="hero.visual">{null}</DesignSlot>
        </div>
      </section>
    );
  }
  return (
    <section aria-labelledby="home-hero-title" data-section="hero" className="r-hero r-hero-banner">
      <HeroCarousel posts={posts} text={statement()} />
    </section>
  );
}
