import type { Metadata } from 'next';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { getAllPostMeta, getAllTags } from '@/lib/content/posts';
import { selectTopicCovers } from '@/lib/content/topic-covers';
import { TopicCard } from '@/components/design/EditorialCard';
import { pageMetadata } from '@/lib/seo';
import { jsonLdScript, tagIndexJsonLd, type Crumb } from '@/lib/seo/jsonld';

const crumbs: Crumb[] = [
  { name: 'Home', href: '/' },
  { name: 'Topics' },
];

export const metadata: Metadata = pageMetadata({
  title: 'Topics',
  description:
    'Every topic covered on ResearchWithMe, with the number of essays filed under each. Browse by subject to find paper reviews, teardowns, and methodology notes.',
  path: '/tags',
});

export default function TagsPage() {
  const tags = getAllTags();
  const topicCovers = selectTopicCovers(tags, getAllPostMeta());

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(tagIndexJsonLd(tags, crumbs)) }}
      />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 pb-6 pt-6 sm:px-6 sm:pb-8 sm:pt-10 lg:px-8">
        <Breadcrumbs crumbs={crumbs} className="mb-4 sm:mb-6" />
        <header className="max-w-2xl border-b border-line pb-6 sm:pb-8">
          <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
            {tags.length} {tags.length === 1 ? 'topic' : 'topics'}
          </p>
          <h1 className="mt-3 font-serif text-4xl font-bold tracking-tight text-ink sm:text-5xl">Topics</h1>
          <p className="mt-3 font-sans text-base leading-relaxed text-ink-secondary">
            Essays are tagged by subject rather than filed in a single category, so one piece can sit under
            several topics at once. Pick a thread and follow it.
          </p>
        </header>

        {tags.length === 0 ? (
          <p className="r-card-information mt-10 font-sans text-sm text-ink-secondary">
            No topics yet. Tags appear here as soon as a post declares them in its frontmatter.
          </p>
        ) : (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tags.map((tag, index) => (
              <li key={tag.slug} className="min-w-0">
                <TopicCard topic={tag} post={topicCovers[index]} compact />
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
