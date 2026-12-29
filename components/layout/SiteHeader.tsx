'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { ThemeSwitchCompact } from '@/components/library/ThemeSwitch';
import MobileMenu from './MobileMenu';
import { isCurrentPath, NAV, SITE } from '@/lib/site';

/** Shared SSR navigation; all controls have a 44px minimum touch target.
 * The v4 landing shell supplies its manifest-generated header height/layer.
 *
 * `overlay` (homepage only): the header background goes transparent while the
 * page is at the top so the hero banner shows through behind it, then regains
 * the solid canvas surface once the reader scrolls. Nav content keeps its ink
 * tones — the banner carries its own paper wash behind the header area, so
 * contrast stays resolvable in both themes.
 */
export default function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY >= 100);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const transparent = overlay && !scrolled;
  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[background-color,border-color] duration-200 ease-standard motion-reduce:transition-none ${
        transparent ? 'border-transparent bg-transparent' : scrolled ? 'border-line bg-canvas/95' : 'border-line bg-canvas'
      }`}
    >
      <div
        className={`site-header-bar mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 transition-[height] duration-200 ease-standard motion-reduce:transition-none md:px-6 lg:px-8 ${
          scrolled ? 'h-11 sm:h-[52px]' : 'h-14 sm:h-16'
        }`}
      >
        <Link
          href="/"
          aria-label={`${SITE.name} — home`}
          className="inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:min-h-11"
        >
          <BrandLogo size="header" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) => {
            // Current destination is marked for assistive tech and given its own
            // pill (brand text + semibold) so it never reads as a hover state.
            const current = isCurrentPath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                {...(current ? { 'aria-current': 'page' as const } : {})}
                className={`inline-flex min-h-11 items-center rounded-full px-3.5 font-sans text-sm transition-colors duration-200 ease-standard hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none ${
                  current ? 'bg-surface-subtle font-semibold text-brand-text' : 'font-medium text-ink-secondary'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/search"
            aria-label="Search"
            {...(isCurrentPath(pathname, '/search') ? { 'aria-current': 'page' as const } : {})}
            className={`site-header-icon inline-flex h-11 min-h-11 w-11 items-center justify-center transition-colors duration-200 ease-standard hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none sm:h-11 sm:min-h-11 sm:w-11 sm:min-w-11 sm:rounded-full sm:border sm:bg-surface sm:hover:border-brand ${
              isCurrentPath(pathname, '/search') ? 'border-brand text-brand-text' : 'border-line text-ink-secondary'
            }`}
          >
            <Search className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
          </Link>
          <ThemeSwitchCompact className="hidden sm:inline-flex" />
          <MobileMenu />
        </div>
      </div>
      <noscript>
        <nav aria-label="Navigation without JavaScript" className="r-noscript-nav">
          {NAV.map(item => <Link key={item.href} href={item.href} prefetch={false}>{item.label}</Link>)}
          <Link href="/assistant" prefetch={false}>Assistant</Link>
          <Link href="/about" prefetch={false}>About</Link>
          <Link href="/contact" prefetch={false}>Contact</Link>
        </nav>
      </noscript>
    </header>
  );
}
