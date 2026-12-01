import Link from 'next/link';
import type { PostMeta } from '@/lib/content/types';
import { formatMonthYear, readingTimeLabel, toDateTime } from '@/lib/content/format';
import { Control, Cover, DesignSlot } from '@/components/design/Primitives';

/**
 * Slot-aware typography and the 5/7 desktop split are generated, not authored.
 * The text column answers, in order: what this essay is (title), what it claims
 * (frontmatter description), when it was read and how long it takes (real
 * metadata), that the wider archive is alive (real count, no fabrication), and
 * two paths in — the essay itself, then the review method. No kicker above the
 * heading; nothing overlays the cover artwork.
 */
export default function HomeHero({ post, archiveCount, archiveUpdated }: {
  post?: PostMeta;
  /** Real archive facts for the honesty stat line; optional so bare renders stay type-safe. */
  archiveCount?: number;
  /** Latest revision or publication date across the archive (ISO date). */
  archiveUpdated?: string;
}) {
  return (
    <section aria-labelledby="home-hero-title" data-section="hero" className="r-grid r-hero">
      <DesignSlot name="hero.text">
        <div className="r-flow r-flow-wide">
          <h1 id="home-hero-title" className="r-h1">{post?.title ?? 'Research papers and open code, reviewed in public.'}</h1>
          {post ? <>
            <p className="r-body r-muted">{post.description}</p>
            <p className="r-meta r-muted">
              <time dateTime={toDateTime(post.date)}>{formatMonthYear(post.date)}</time>
              {post.readingTimeMinutes > 0 && <> · {readingTimeLabel(post.readingTimeMinutes)}</>}
            </p>
            {archiveCount !== undefined && <p className="r-meta r-muted">
              {archiveCount} {archiveCount === 1 ? 'essay' : 'essays'} in the archive
              {archiveUpdated && <> · revised <time dateTime={archiveUpdated}>{formatMonthYear(archiveUpdated)}</time></>}
            </p>}
            <Control href={post.href}>Read study</Control>
            <Link href="/about" className="r-row-link">How this site reviews</Link>
          </> : <>
            <p className="r-body r-muted">Close readings of papers, repositories, and the evidence behind them. No articles published yet.</p>
            <Control href="/blog">Explore the archive</Control>
            <Link href="/about" className="r-row-link">How this site reviews</Link>
          </>}
        </div>
      </DesignSlot>
      <DesignSlot name="hero.visual"><Cover post={post} priority /></DesignSlot>
    </section>
  );
}
