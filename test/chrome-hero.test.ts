import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatMonthYear, readingTimeLabel } from '@/lib/content/format';
import { FOOTER_NAV, NAV } from '@/lib/site';

const REFACTORED_FILES = [
  'app/page.tsx',
  'app/globals.css',
  'components/layout/SiteHeader.tsx',
  'components/layout/MobileMenu.tsx',
  'components/layout/SiteFooter.tsx',
  'components/post/HomeHero.tsx',
  'components/post/HeroCarousel.tsx',
  'components/post/PostCover.tsx',
  'components/post/PostCard.tsx',
  'components/search/SearchClient.tsx',
] as const;

describe('reme v4 adapted navigation & hero contract', () => {
  it('narrows primary top-bar navigation strictly to Writing, Topics, and Lab', () => {
    expect(NAV.map((item) => item.label)).toEqual(['Writing', 'Topics', 'Lab']);
    expect(NAV.map((item) => item.href)).toEqual(['/blog', '/tags', '/lab']);
  });

  it('preserves Assistant, About, and Search in footer navigation', () => {
    const hrefs = FOOTER_NAV.map((item) => item.href);
    expect(hrefs).toContain('/assistant');
    expect(hrefs).toContain('/about');
    expect(hrefs).toContain('/search');
    expect(hrefs).toContain('/blog');
    expect(hrefs).toContain('/tags');
    expect(hrefs).toContain('/lab');
  });

  it('formats hero metadata date as Month YYYY in UTC without fabrication', () => {
    expect(formatMonthYear('2026-11-24')).toBe('Nov 2026');
    expect(formatMonthYear('2026-01-01')).toBe('Jan 2026');
    expect(readingTimeLabel(6)).toBe('6 min read');
  });

  it.each(REFACTORED_FILES)(
    '%s contains zero raw hex literals, rgb(), raw palette classes, or backdrop-blur',
    (relPath) => {
      const source = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/\brgba?\(/);
      expect(source).not.toMatch(
        /\b(?:bg|text|border|from|via|to|ring|outline)-(?:stone|gray|neutral|slate|zinc|white|black|orange|blue)(?:-[0-9]{2,3}|\/|\b)/,
      );
      expect(source).not.toContain('backdrop-blur');
      expect(source).not.toContain('→');
    },
  );

  it('omits single-author byline and kickers from the homepage hero', () => {
    const heroSource = readFileSync(join(process.cwd(), 'components/post/HomeHero.tsx'), 'utf8');
    expect(heroSource).not.toContain('Ashif Ahmed Shuvo');
    expect(heroSource).not.toContain('AUTHOR');
    expect(heroSource).not.toMatch(/FEATURED STUDY|TRENDING/i);
    expect(heroSource).toContain('r-h1');
    expect(heroSource).toContain('r-hero r-hero-banner');
    expect(heroSource).toContain('name="hero.text"');
    expect(heroSource).toContain('name="hero.visual"');
    // The banner shows only essay titles and CTAs: the statement is visually
    // hidden inside the banner and the stat/review-path copy is omitted there.
    expect(heroSource).toContain('r-h1 sr-only');
    expect(heroSource).not.toContain('How this site reviews');
    expect(heroSource).not.toContain('essays in the archive');
    expect(heroSource).not.toContain('4vw');
  });

  it('builds the hero banner carousel on native scroll-snap with pausable, reduced-motion-aware autoplay', () => {
    const carouselSource = readFileSync(join(process.cwd(), 'components/post/HeroCarousel.tsx'), 'utf8');
    expect(carouselSource).toContain("aria-roledescription=\"carousel\"");
    expect(carouselSource).toContain('snap-x snap-mandatory');
    expect(carouselSource).not.toMatch(/from ['"][^'"]*carousel|swiper|embla|splide|slick/i);
    expect(carouselSource).toMatch(/prefers-reduced-motion/);
    expect(carouselSource).toContain('aria-live');
    expect(carouselSource).toContain('aria-current');
    // Only the visible slide is interactive; the rest are inert, not display:none.
    expect(carouselSource).toContain('inert={active !== index ? true : undefined}');
    // Outline stays sequential: a visually hidden h2 heads the carousel and
    // slide titles remain h3, so long essay titles never break the browser
    // 3-line h2 cap.
    expect(carouselSource).toContain('<h2 className="sr-only">{label}</h2>');
    // Full-bleed banner: covers as background slides over the pinned-dark
    // code-panel base (resolvable contrast for overlay text in both themes),
    // a paper wash behind the transparent header, a white pill CTA, and a
    // visible overlay that carries only the title and that CTA.
    expect(carouselSource).toContain('bg-code-panel-bg');
    expect(carouselSource).toContain('bg-gradient-to-t from-code-panel-bg');
    expect(carouselSource).toContain('from-canvas');
    expect(carouselSource).toContain('PostCover');
    expect(carouselSource).toContain("slots['hero.visual']");
    expect(carouselSource).toContain('Read study');
    expect(carouselSource).not.toMatch(/Featured study|readingTimeLabel|line-clamp/);
    // The overlay content is pointer-transparent except its interactive
    // elements, so swipes reach the background track.
    expect(carouselSource).toContain('pointer-events-none');
    expect(carouselSource).toContain('pointer-events-auto');
    // Controls sit under the banner, right-aligned and deliberately small
    // (24px targets, ink bars on the page canvas — author-approved).
    expect(carouselSource).toContain('justify-end');
    expect(carouselSource).toContain('h-6 w-6');
    expect(carouselSource).toContain('bg-ink');
  });
});
