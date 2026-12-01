'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import Link from 'next/link';
import type { PostMeta } from '@/lib/content/types';
import { slots } from '@/src/generated/slots';
import PostCover from '@/components/post/PostCover';

/**
 * The hero banner: featured essay covers rotate as the section's background
 * images beneath the transparent header. The visible overlay carries only the
 * active essay's serif title and its white pill CTA; the page's h1 statement
 * is visually hidden inside the banner so the document outline and SEO copy
 * survive without cluttering the image.
 *
 * Story progress segments and the Pause/Play toggle sit below the banner,
 * right-aligned and deliberately small (24px targets — an author-approved
 * exception to the 44px rule for these unobtrusive controls; the pill CTA
 * keeps its 44px target). Their ink tones ride the page canvas, so they are
 * theme-aware without a chip behind them.
 *
 * The slide root carries the solid pinned-dark `code-panel` base — the palette
 * PostCover's artwork already pins in both themes — so overlaid text keeps a
 * resolvable dark background for the CI contrast gates (and stays legible if a
 * cover fails to load). A paper wash behind the transparent header keeps the
 * ink nav readable; a dark wash anchors the title and CTA.
 *
 * Autoplay law: one timer, paused by hover, focus, a hidden tab, any manual
 * interaction (pointer, wheel, keys, segment selection) and the visible
 * toggle; `prefers-reduced-motion: reduce` removes autoplay and programmatic
 * travel entirely while segments and links keep full state feedback
 * (WCAG 2.2.2). Segments double as the story progress indicator.
 */

const SLIDE_SIZES = '(min-width: 1280px) 100vw, (min-width: 1024px) calc(100vw - 64px), (min-width: 768px) calc(100vw - 48px), calc(100vw - 32px)';
const AUTO_ADVANCE_MS = 6000;

export default function HeroCarousel({ posts, statement }: { posts: PostMeta[]; statement: ReactNode }) {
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
  const post = posts[active];

  if (count === 0) return <>{statement}</>;

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className="relative"
    >
      <div className="relative isolate flex min-h-[88svh] flex-col overflow-hidden bg-code-panel-bg">
        {/* Background image layer: one full-bleed slide per showcased essay. */}
        <div className="absolute inset-0">
          <div
            ref={trackRef}
            onScroll={onScroll}
            onPointerDown={takeManualControl}
            onWheel={takeManualControl}
            onKeyDown={takeManualControl}
            tabIndex={count > 1 ? 0 : undefined}
            role="group"
            aria-label={count > 1 ? 'Essay banners, scroll or use the segments below' : undefined}
            className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {posts.map((slide, index) => (
              <div
                key={slide.slug}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${count}`}
                aria-hidden={active !== index || undefined}
                inert={active !== index ? true : undefined}
                className="relative h-full w-full shrink-0 snap-center"
              >
                <PostCover post={slide} priority={index === 0} sizes={SLIDE_SIZES} aspect="h-full" className="rounded-none border-0" />
              </div>
            ))}
          </div>
          {/* Paper wash behind the transparent header keeps the ink nav readable
              over any cover; the dark wash anchors the overlaid title and CTA. */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-canvas to-transparent" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[68%] bg-gradient-to-t from-code-panel-bg via-code-panel-bg/85 to-transparent" />
        </div>

        {/* Overlay content: interactive elements opt back into pointer events so
            the background track still receives swipes everywhere else. The
            statement is sr-only; the visible overlay is title + CTA only. */}
        <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-end">
          <div className="r-grid pb-8 sm:pb-12">
            {statement}
            {/* The carousel's own h2 keeps the outline sequential (h1, then h2,
                then h3): slide titles stay h3 so essay titles of any length wrap
                naturally inside the banner. */}
            <h2 className="sr-only">{label}</h2>
            <div {...slots['hero.visual']} className={`${slots['hero.visual'].className} pointer-events-auto flex flex-col items-start gap-4`}>
              <h3 className="max-w-2xl break-words font-serif text-3xl font-semibold leading-tight text-code-panel-text sm:text-4xl">
                <Link href={post.href} prefetch={false} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-code-panel-text">{post.title}</Link>
              </h3>
              <Link
                href={post.href}
                prefetch={false}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-code-panel-text px-6 font-sans text-sm font-semibold text-code-panel-bg hover:bg-code-panel-text/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
              >
                Read study <ArrowRight className="r-icon" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
        {count > 1 && (
          <p className="sr-only" aria-live={playing && !hovered && !focused ? 'off' : 'polite'}>
            Slide {active + 1} of {count}: {post.title}
          </p>
        )}
      </div>
      {/* Controls live under the banner, right-aligned and deliberately small:
          thin segment bars in 24px targets, a compact Pause/Play icon. */}
      {count > 1 && (
        <div className="mt-1.5 flex items-center justify-end gap-1 px-4 sm:px-6 lg:px-8">
          <div role="group" aria-label="Choose a slide" className="flex items-center gap-1">
            {posts.map((slide, segment) => (
              <button
                key={slide.slug}
                type="button"
                onClick={() => { takeManualControl(); goTo(segment); }}
                aria-label={`Go to slide ${segment + 1} of ${count}`}
                aria-current={active === segment ? 'true' : undefined}
                className="grid h-6 w-6 place-items-center rounded-full"
              >
                <span aria-hidden="true" className={`rounded-full ${active === segment ? 'h-1 w-4 bg-ink' : 'h-1 w-2.5 bg-ink/25'}`} />
              </button>
            ))}
          </div>
          {!reduced && (
            <button
              type="button"
              onClick={() => setAutoPlay(current => !current)}
              aria-label={autoPlay ? 'Pause autoplay' : 'Play autoplay'}
              title={autoPlay ? 'Pause autoplay' : 'Play autoplay'}
              className="grid h-6 w-6 place-items-center rounded-full text-ink-secondary hover:text-ink"
            >
              {autoPlay ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
