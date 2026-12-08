import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, Search } from 'lucide-react';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <link rel="alternate" type="application/problem+json" href="/errors/404" title="404 as problem+json" />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-20 sm:px-6">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-secondary">404</p>
        <h1 className="mt-3 font-serif text-4xl font-bold tracking-tight text-ink sm:text-5xl">
          That page is not in the archive.
        </h1>
        <p className="mt-4 max-w-xl font-sans text-base leading-relaxed text-ink-secondary">
          The link may be old, or the essay may have moved. The archive and the search page both know where
          everything lives. Programs can read this response as{' '}
          <Link
            href="/errors/404"
            className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
          >
            problem+json
          </Link>
          .
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/blog"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action-primary px-6 py-2.5 font-sans text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Browse the archive
          </Link>
          <Link
            href="/search"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 font-sans text-sm font-semibold text-ink transition-colors hover:border-brand"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/tags"
            prefetch={false}
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 font-sans text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand-text"
          >
            Topics
          </Link>
          <Link
            href="/lab"
            prefetch={false}
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 font-sans text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand-text"
          >
            Figure lab
          </Link>
          <Link
            href="/assistant"
            prefetch={false}
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 font-sans text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand-text"
          >
            Ask the archive
          </Link>
          <Link
            href="/about"
            prefetch={false}
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 font-sans text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand-text"
          >
            About
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
