import type { ReactNode } from 'react';
import type { PostMeta } from '@/lib/content/types';
import { Control, DesignSlot } from '@/components/design/Primitives';
import HeroCarousel from '@/components/post/HeroCarousel';

/**
 * The hero renders as one full-bleed banner: the featured essay covers rotate
 * as the section's background images beneath the transparent header while only
 * the active essay's serif title and white pill CTA are visible on the image.
 * The page's h1 statement is visually hidden inside the banner — the outline,
 * the one-h1 contract, and the SEO copy survive without cluttering the image;
 * the archive stat line and the secondary review path are omitted on this
 * surface (the /about path remains in the footer navigation). Slot spans and
 * typography are generated, not authored; overlay ink is provided by the
 * generated `.r-hero-banner` scope. Without showcase posts the hero falls back
 * to its honest empty state on the page canvas.
 */
export default function HomeHero({ posts }: { posts?: PostMeta[] }) {
  if (posts === undefined || posts.length === 0) {
    return (
      <section aria-labelledby="home-hero-title" data-section="hero" className="r-hero">
        <div className="r-grid">
          <DesignSlot name="hero.text">
            <div className="r-flow r-flow-wide">
              <h1 id="home-hero-title" className="r-h1">Research papers and open code, reviewed in public.</h1>
              <p className="r-body r-muted">Close readings of papers, repositories, and the evidence behind them. No articles published yet.</p>
              <Control href="/blog">Explore the archive</Control>
            </div>
          </DesignSlot>
          <DesignSlot name="hero.visual">{null}</DesignSlot>
        </div>
      </section>
    );
  }
  const statement: ReactNode = (
    <DesignSlot name="hero.text">
      <div className="r-flow r-flow-wide">
        <h1 id="home-hero-title" className="r-h1 sr-only">Research papers and open code, reviewed in public.</h1>
      </div>
    </DesignSlot>
  );
  return (
    <section aria-labelledby="home-hero-title" data-section="hero" className="r-hero r-hero-banner">
      <HeroCarousel posts={posts} statement={statement} />
    </section>
  );
}
