'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  MousePointerClick,
  Pause,
  Play,
  PlayCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import type { PostMeta } from '@/lib/content/types';
import { slots } from '@/src/generated/slots';
import PostCover from '@/components/post/PostCover';

/**
 * Two-column Storyframe-inspired hero banner:
 * - Left column: ResearchWithMe editorial headline, concise standfirst,
 *   primary/secondary pill CTAs (44px+ touch targets), and two-item trust row.
 * - Right column: 9/16 story-card centerpiece with full-bleed PostCover slides
 *   on native scroll-snap, layered scrims, segmented progress bars, story meta
 *   row, left/right tap-to-advance zones, bottom caption block, and floating
 *   "Tap to advance" badge.
 *
 * Uses semantic design tokens only (no raw hex, rgb, palette classes, or
 * glass blur), keeping `hero.text` (sr-only h1) and `hero.visual` aligned
 * with the generated grid slots.
 */

const SLIDE_SIZES = '(min-width: 1024px) 340px, 300px';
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

  useEffect(() => {
    if (count < 2 || reduced || !autoPlay || hovered || focused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      goTo(activeRef.current + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [goTo, autoPlay, hovered, focused, reduced, count]);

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
  const playing = autoPlay && !reduced && !hovered && !focused;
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
      <div className="relative isolate flex min-h-[88svh] flex-col justify-center overflow-hidden bg-code-panel-bg">
        {/* Soft decorative ambient glows (semantic tokens only, pointer-transparent). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-24 h-80 w-80 rounded-full bg-code-panel-text/5 blur-3xl"
        />
        {/* Paper wash behind the transparent sticky header keeps ink nav readable. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-canvas to-transparent" />

        <div className="r-grid relative z-10 py-16 pt-28 sm:pt-32 lg:py-24">
          {statement}
          <h2 className="sr-only">{label}</h2>

          <div
            {...slots['hero.visual']}
            className={`${slots['hero.visual'].className} grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10`}
          >
            {/* Left column: editorial statement, primary/secondary CTAs, trust row */}
            <div className="flex flex-col items-start lg:col-span-7">
              <p className="max-w-xl font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-code-panel-text sm:text-5xl lg:text-6xl">
                Research papers and open code,{' '}
                <span className="text-brand">reviewed in public.</span>
              </p>
              <p className="mt-5 max-w-xl font-sans text-base leading-relaxed text-code-panel-text/80 sm:text-lg">
                Close readings of papers, open-source repositories, and the evidence behind them, with interactive figures and primary citations.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={post.href}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 py-3 font-sans text-sm font-semibold text-on-primary shadow-lg transition-colors hover:bg-brand-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
                >
                  Read study <ArrowRight className="r-icon" aria-hidden="true" />
                </Link>
                <Link
                  href="/blog"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-code-panel-text/25 px-6 py-3 font-sans text-sm font-semibold text-code-panel-text transition-colors hover:bg-code-panel-text/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
                >
                  <PlayCircle className="h-4 w-4 text-brand" aria-hidden="true" />
                  Browse all essays
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-code-panel-text/75">
                <span className="inline-flex items-center gap-2">
                  <Zap className="h-4 w-4 text-brand" aria-hidden="true" />
                  Primary sources &amp; pinned commits
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                  Touch + keyboard ready
                </span>
              </div>
            </div>

            {/* Right column: 9/16 Storyframe story-card centerpiece */}
            <div className="relative flex justify-center lg:col-span-5 lg:justify-end">
              <div className="relative aspect-[9/16] w-[300px] overflow-hidden rounded-[2rem] border border-code-panel-text/15 bg-code-panel-bg shadow-2xl sm:w-[340px]">
                {/* Full-bleed scroll-snap slide track */}
                <div
                  ref={trackRef}
                  onScroll={onScroll}
                  onPointerDown={takeManualControl}
                  onWheel={takeManualControl}
                  onKeyDown={takeManualControl}
                  tabIndex={count > 1 ? 0 : undefined}
                  role="group"
                  aria-label={count > 1 ? 'Essay story cards, swipe or use controls' : undefined}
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

                {/* Layered scrims keep story metadata & captions legible over any cover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-code-panel-bg via-code-panel-bg/25 to-code-panel-bg/55"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-code-panel-bg/35 to-transparent"
                />

                {/* Segmented progress bars */}
                <div className="pointer-events-none absolute inset-x-4 top-4 z-20 flex gap-1.5">
                  {posts.map((slide, index) => (
                    <span
                      key={slide.slug}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-code-panel-text/25"
                    >
                      {index < active && <span className="block h-full w-full rounded-full bg-brand" />}
                      {index === active && (
                        <span
                          key={`${active}-${playing ? 'play' : 'pause'}`}
                          className={`block h-full w-full rounded-full bg-brand ${playing ? 'rwm-story-anim' : ''}`}
                        />
                      )}
                    </span>
                  ))}
                </div>

                {/* Story meta row */}
                <div className="pointer-events-none absolute inset-x-4 top-8 z-20 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-brand font-mono text-xs font-bold text-on-primary ring-2 ring-code-panel-text/30">
                      RW
                    </span>
                    <div className="leading-tight">
                      <p className="font-sans text-xs font-semibold text-code-panel-text">ResearchWithMe</p>
                      <p className="font-mono text-[11px] text-code-panel-text/75">
                        {active + 1} of {count} · 6s
                      </p>
                    </div>
                  </div>
                  {!reduced && count > 1 && (
                    <button
                      type="button"
                      onClick={() => setAutoPlay(current => !current)}
                      aria-label={autoPlay ? 'Pause autoplay' : 'Play autoplay'}
                      title={autoPlay ? 'Pause autoplay' : 'Play autoplay'}
                      className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full bg-code-panel-bg/80 text-code-panel-text transition-colors hover:bg-code-panel-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
                    >
                      {autoPlay ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                    </button>
                  )}
                </div>

                {/* Left / Right tap-to-advance zones */}
                {count > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        takeManualControl();
                        goTo(active - 1);
                      }}
                      aria-label="Previous slide"
                      className="pointer-events-auto absolute inset-y-0 left-0 z-10 flex w-1/3 items-center justify-start bg-gradient-to-r from-brand/15 to-transparent pl-2 opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-code-panel-text"
                    >
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-code-panel-bg/85 text-code-panel-text">
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        takeManualControl();
                        goTo(active + 1);
                      }}
                      aria-label="Next slide"
                      className="pointer-events-auto absolute inset-y-0 right-0 z-10 flex w-1/3 items-center justify-end bg-gradient-to-l from-brand/15 to-transparent pr-2 opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-code-panel-text"
                    >
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-code-panel-bg/85 text-code-panel-text">
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  </>
                )}

                {/* Bottom caption block */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-5 sm:p-6">
                  {post.tags[0] && (
                    <span className="inline-block rounded-md bg-brand px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-on-primary">
                      {post.tags[0]}
                    </span>
                  )}
                  <h3 className="mt-2.5 break-words font-serif text-2xl font-semibold leading-tight text-code-panel-text">
                    <Link
                      href={post.href}
                      prefetch={false}
                      className="pointer-events-auto hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-code-panel-text"
                    >
                      {post.title}
                    </Link>
                  </h3>
                  <div className="mt-4 flex items-center gap-2.5">
                    <Link
                      href={post.href}
                      prefetch={false}
                      className="pointer-events-auto inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-code-panel-text px-5 font-sans text-sm font-semibold text-code-panel-bg transition-colors hover:bg-code-panel-text/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
                    >
                      Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/blog"
                      prefetch={false}
                      aria-label="Browse archive"
                      className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-code-panel-text/25 text-code-panel-text transition-colors hover:bg-code-panel-text/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-code-panel-text"
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Floating "Tap to advance" accent badge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-4 bottom-16 z-30 hidden items-center gap-2 rounded-2xl border border-code-panel-text/15 bg-code-panel-bg px-3.5 py-2.5 shadow-xl sm:flex lg:-left-6"
              >
                <MousePointerClick className="h-4 w-4 text-brand" />
                <span className="font-mono text-xs font-semibold text-code-panel-text">Tap to advance</span>
              </div>
            </div>
          </div>
        </div>

        {count > 1 && (
          <p className="sr-only" aria-live={playing ? 'off' : 'polite'}>
            Slide {active + 1} of {count}: {post.title}
          </p>
        )}
      </div>

      {/* Compact direct-jump controls under the banner */}
      {count > 1 && (
        <div className="mt-1.5 flex items-center justify-end gap-1 px-4 sm:px-6 lg:px-8">
          <div role="group" aria-label="Choose a slide" className="flex items-center gap-1">
            {posts.map((slide, segment) => (
              <button
                key={slide.slug}
                type="button"
                onClick={() => {
                  takeManualControl();
                  goTo(segment);
                }}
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
