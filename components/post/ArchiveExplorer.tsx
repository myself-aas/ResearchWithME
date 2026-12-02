'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { tagToSlug } from '@/lib/content/slug';
import type { PostMeta, TagSummary } from '@/lib/content/types';
import { EditorialCard } from '@/components/design/EditorialCard';

type SortOrder = 'newest' | 'oldest' | 'shortest';

export default function ArchiveExplorer({
  posts,
  topics,
}: {
  posts: PostMeta[];
  topics: TagSummary[];
}) {
  const [query, setQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const featuredSlug = posts[0]?.slug;
  const popularTopics = topics.slice(0, 6);

  const visiblePosts = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const matches = posts.filter((post) => {
      const matchesTopic = !activeTopic || post.tags.some((tag) => tagToSlug(tag) === activeTopic);
      const searchable = `${post.title} ${post.description} ${post.tags.join(' ')}`.toLocaleLowerCase();
      return matchesTopic && (!needle || searchable.includes(needle));
    });

    return matches.sort((a, b) => {
      if (sortOrder === 'oldest') return a.date.localeCompare(b.date) || a.title.localeCompare(b.title);
      if (sortOrder === 'shortest') {
        return a.readingTimeMinutes - b.readingTimeMinutes || b.date.localeCompare(a.date);
      }
      return b.date.localeCompare(a.date) || a.title.localeCompare(b.title);
    });
  }, [activeTopic, posts, query, sortOrder]);

  const hasFilters = Boolean(query.trim() || activeTopic || sortOrder !== 'newest');
  const firstPost = visiblePosts[0];
  const remainingPosts = visiblePosts.slice(1);

  function clearFilters() {
    setQuery('');
    setActiveTopic(null);
    setSortOrder('newest');
  }

  return (
    <section aria-labelledby="archive-explorer-heading" className="mt-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand-text">Browse the notebook</p>
          <h2 id="archive-explorer-heading" className="mt-2 font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Explore every essay
          </h2>
        </div>
        <Link href="/tags" className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-brand-text sm:self-auto">
          All topics
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_13rem]">
          <label className="relative block">
            <span className="sr-only">Search essays by title, summary, or topic</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the archive…"
              className="h-12 w-full rounded-xl border border-input bg-background pl-11 pr-4 text-sm text-foreground shadow-xs outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </label>

          <label className="relative block">
            <span className="sr-only">Sort essays</span>
            <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-12 w-full appearance-none rounded-xl border border-input bg-background pl-10 pr-4 text-sm font-medium text-foreground shadow-xs outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="shortest">Quick reads</option>
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="mr-1 font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">Topic</span>
          <div role="group" aria-label="Filter essays by topic" className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={activeTopic === null}
              onClick={() => setActiveTopic(null)}
              className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                activeTopic === null
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:border-primary hover:text-brand-text'
              }`}
            >
              All <span className="ml-1.5 font-mono opacity-75">{posts.length}</span>
            </button>
            {popularTopics.map((topic) => (
              <button
                key={topic.slug}
                type="button"
                aria-pressed={activeTopic === topic.slug}
                onClick={() => setActiveTopic((current) => (current === topic.slug ? null : topic.slug))}
                className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  activeTopic === topic.slug
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:border-primary hover:text-brand-text'
                }`}
              >
                {topic.tag} <span className="ml-1.5 font-mono opacity-75">{topic.count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="font-mono text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{visiblePosts.length}</span>{' '}
          {visiblePosts.length === 1 ? 'essay' : 'essays'}
          {activeTopic ? <> in <span className="font-semibold text-foreground">#{topics.find((topic) => topic.slug === activeTopic)?.tag}</span></> : null}
        </p>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {firstPost ? (
        <div className="mt-3 space-y-5">
          <EditorialCard post={firstPost} variant="wide" label={!hasFilters && sortOrder === 'newest' && firstPost.slug === featuredSlug ? 'Latest essay' : 'First in this view'} showTags priority />
          {remainingPosts.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {remainingPosts.map((post) => <EditorialCard key={post.slug} post={post} showTags />)}
            </div>
          )}
        </div>
      ) : (
        <div className="r-card-information mt-3 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-card text-muted-foreground shadow-xs">
            <Search className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-serif text-xl font-semibold text-foreground">No essays found</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            Try a broader phrase or clear the topic filter to see the full notebook.
          </p>
          <button type="button" onClick={clearFilters} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Reset search
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
