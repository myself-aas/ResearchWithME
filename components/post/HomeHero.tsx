import Link from 'next/link';
import type { PostMeta } from '@/lib/content/types';
import { formatMonthYear } from '@/lib/content/format';
import { Control, DesignSlot } from '@/components/design/Primitives';
import HeroCarousel from '@/components/post/HeroCarousel';

/**
 * The hero renders as two stacked full-width manifest rows: the statement row
 * (one h1, the site's value proposition, real archive facts, a quiet secondary
 * path) and the featured essay carousel in the visual slot — full-bleed,
 * story-style slides with the cover bleeding edge to edge and the title,
 * standfirst, and CTA overlaid on the author-approved gradient wash. Slot
 * spans and typography are generated, not authored. No kicker above the
 * heading; the overlay text sits on the pinned-dark slide base plus wash so
 * contrast stays resolvable.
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
  return (
    <section aria-labelledby="home-hero-title" data-section="hero" className="r-grid r-hero">
      <DesignSlot name="hero.text">
        <div className="r-flow r-flow-wide">
          <h1 id="home-hero-title" className="r-h1">Research papers and open code, reviewed in public.</h1>
          <p className="r-body r-muted">Close readings of papers, repositories, and the evidence behind them.{showcasing ? '' : ' No articles published yet.'}</p>
          {archiveCount !== undefined && <p className="r-meta r-muted">
            {archiveCount} {archiveCount === 1 ? 'essay' : 'essays'} in the archive
            {archiveUpdated && <> · revised <time dateTime={archiveUpdated}>{formatMonthYear(archiveUpdated)}</time></>}
          </p>}
          {showcasing
            ? <Link href="/about" className="r-row-link">How this site reviews</Link>
            : <Control href="/blog">Explore the archive</Control>}
        </div>
      </DesignSlot>
      <DesignSlot name="hero.visual">
        {showcasing ? <HeroCarousel posts={posts} /> : null}
      </DesignSlot>
    </section>
  );
}
