'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { PostMeta } from '@/lib/content/types';
import { EditorialCard } from '@/components/design/EditorialCard';

/**
 * Full-width editorial-card slides for the hero. No carousel library and no
 * authored CSS: the track is a native scroll-snap flex row (touch swiping
 * comes for free), slides reuse the generated `r-editorial` family, and the
 * toggle reuses the generated `r-control-secondary` grammar. Token-backed
 * Tailwind utilities follow the PostCover precedent for non-migrated
 * components — no hex, no raw palette names, no text on bare artwork (slide
 * content rides the card's solid ink overlay).
 *
 * Autoplay law: one timer, paused by hover, focus, a hidden tab, any manual
 * interaction (pointer, wheel, keys, dot selection) and the visible toggle;
 * `prefers-reduced-motion: reduce` removes autoplay and programmatic travel
 * entirely while dots and links keep full state feedback (WCAG 2.2.2).
 */

/** Full-width slides inside the chrome width: 1216px desktop, page gutters below. */
const SLIDE_SIZES = '(min-width: 1280px) 1216px, (min-width: 1024px) calc(100vw - 64px), (min-width: 768px) calc(100vw - 48px), calc(100vw - 32px)';
const AUTO_ADVANCE_MS = 6000;

export default function HeroCarousel({ posts }: { posts: PostMeta[] }) {
  const count = posts.length;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(0);
  const settleRef = useRef<number | undefined>(undefined);
  const [active, setActive] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const goTo = useCallback((index: number) => {
    const next = ((index % count) + count) % count;
    activeRef.current = next;
    setActive(next);
    const track = trackRef.current;
    if (track) track.scrollTo({ left: next * track.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  }, [count, reduced]);

  // One timer, reset whenever any pause condition changes; ticks no-op while
  // the tab is hidden. Reduced motion never reaches this effect at all.
  useEffect(() => {
    if (count < 2 || reduced || !autoPlay || hovered || focused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      goTo(activeRef.current + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [goTo, autoPlay, hovered, focused, reduced, count]);

  // Manual scrolling settles into an active index — covers swipes and arrow-key
  // scrolling on the focusable track without disturbing programmatic jumps.
  const onScroll = () => {
    const track = trackRef.current;
    if (!track || count < 2) return;
    window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => {
      const index = Math.min(count - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
      if (index !== activeRef.current) {
        activeRef.current = index;
        setActive(index);
      }
    }, 120);
  };
  useEffect(() => () => window.clearTimeout(settleRef.current), []);

  const takeManualControl = () => setAutoPlay(false);
  const playing = autoPlay && !reduced;
  const label = posts.every(post => post.featured) ? 'Featured essays' : 'Latest essays';

  if (count === 0) return null;

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {/* The carousel's own h2 keeps the outline sequential (h1, then h2,
          then h3): slide titles stay h3 so essay titles of any length keep
          the card family's generated heading treatment. */}
      <h2 className="sr-only">{label}</h2>
      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={takeManualControl}
        onWheel={takeManualControl}
        onKeyDown={takeManualControl}
        tabIndex={count > 1 ? 0 : undefined}
        role="group"
        aria-label={count > 1 ? 'Essay cards, scroll or use the controls below' : undefined}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {posts.map((post, index) => (
          <div
            key={post.slug}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`}
            aria-hidden={active !== index || undefined}
            inert={active !== index ? true : undefined}
            className="w-full shrink-0 snap-center"
          >
            <EditorialCard
              post={post}
              variant="wide"
              priority={index === 0}
              sizes={SLIDE_SIZES}
              label={post.featured ? 'Featured' : undefined}
              titleAs="h3"
            />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Choose a slide" className="flex flex-wrap items-center">
            {posts.map((post, index) => (
              <button
                key={post.slug}
                type="button"
                onClick={() => { takeManualControl(); goTo(index); }}
                aria-label={`Go to slide ${index + 1} of ${count}`}
                aria-current={active === index ? 'true' : undefined}
                className="grid h-11 w-11 place-items-center rounded-full"
              >
                <span
                  aria-hidden="true"
                  className={`rounded-full ${active === index ? 'h-2.5 w-2.5 bg-brand' : 'h-2 w-2 bg-ink/40'}`}
                />
              </button>
            ))}
          </div>
          {!reduced && (
            <button type="button" className="r-control-secondary" onClick={() => setAutoPlay(current => !current)}>
              {autoPlay
                ? <Pause className="r-icon" aria-hidden="true" />
                : <Play className="r-icon" aria-hidden="true" />}
              <span>{autoPlay ? 'Pause' : 'Play'}</span>
            </button>
          )}
        </div>
      )}
      {count > 1 && (
        <p className="sr-only" aria-live={playing && !hovered && !focused ? 'off' : 'polite'}>
          Slide {active + 1} of {count}: {posts[active].title}
        </p>
      )}
    </div>
  );
}
