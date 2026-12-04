import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatMonthYear, readingTimeLabel } from '@/lib/content/format';
import { FOOTER_NAV, isCurrentPath, NAV } from '@/lib/site';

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

  it('matches only the current page and its nested routes, never a bare prefix', () => {
    expect(isCurrentPath('/blog', '/blog')).toBe(true);
    expect(isCurrentPath('/blog/replication-notes', '/blog')).toBe(true);
    expect(isCurrentPath('/lab/prithvi-explorer', '/lab')).toBe(true);
    expect(isCurrentPath('/blogpost', '/blog')).toBe(false);
    expect(isCurrentPath('/tags-replication', '/tags')).toBe(false);
    expect(isCurrentPath('/', '/')).toBe(true);
    expect(isCurrentPath('/blog', '/')).toBe(false);
  });

  it('keeps touch controls press-visible, tap-fast, and clear of hardware insets', () => {
    // `tap-delay` + `press-feedback` + `state-clarity` from the UX contract:
    // controls dim on press (opacity only, no layout shift) and never wait on
    // the double-tap-zoom gesture.
    const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
    expect(css).toContain('touch-action: manipulation');
    expect(css).toContain('button:not(:disabled):active');
    expect(css).toContain('opacity: 0.75');
    // `safe-area-awareness`: viewport-fit=cover means the sticky header, the
    // skip link, and the drawer must respect env() insets. The `.reme-page`
    // routes already inset their tree, so their header bars must not double it.
    expect(css).toContain('.site-header-bar');
    expect(css).toContain('env(safe-area-inset-left)');
    expect(css).toContain('.reme-page .site-header-bar');
    const headerSource = readFileSync(join(process.cwd(), 'components/layout/SiteHeader.tsx'), 'utf8');
    expect(headerSource).toContain('site-header-bar');
    const layoutSource = readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8');
    expect(layoutSource).toContain('left-[max(1rem,env(safe-area-inset-left))]');
    const menuSource = readFileSync(join(process.cwd(), 'components/layout/MobileMenu.tsx'), 'utf8');
    expect(menuSource).toContain('pr-[env(safe-area-inset-right)]');
    expect(menuSource).toContain('pb-[max(0.75rem,env(safe-area-inset-bottom))]');
  });

  it('marks the current destination in header and drawer nav for eyes and AT alike', () => {
    // The desktop header marks its pills with aria-current plus brand text on a
    // subtle pill; the drawer adds a shape dot so the state never rides on hue.
    const headerSource = readFileSync(join(process.cwd(), 'components/layout/SiteHeader.tsx'), 'utf8');
    expect(headerSource).toContain('usePathname()');
    expect(headerSource).toContain("'aria-current': 'page' as const");
    expect(headerSource).toContain('isCurrentPath(pathname, item.href)');
    const menuSource = readFileSync(join(process.cwd(), 'components/layout/MobileMenu.tsx'), 'utf8');
    expect(menuSource).toContain('active={!item.external && isCurrentPath(pathname, item.href)}');
    expect(menuSource).toContain("'aria-current': 'page' as const");
    expect(menuSource).toContain('rounded-full bg-brand');
  });
});
