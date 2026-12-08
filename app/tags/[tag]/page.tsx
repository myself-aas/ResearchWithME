import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import { PostRow } from '@/components/post/PostCard';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { getAllTags, getPostsByTag, getTagBySlug } from '@/lib/content/posts';
import { pageMetadata } from '@/lib/seo';
import { collectionPageJsonLd, jsonLdScript, type Crumb } from '@/lib/seo/jsonld';

interface TagPageProps {
  params: Promise<{ tag: string }>;
}

export function generateStaticParams() {
  return getAllTags().map((tag) => ({ tag: tag.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { tag: slug } = await params;
  const tag = getTagBySlug(slug);
  if (!tag) return {};
  return pageMetadata({
    title: `#${tag.tag}`,
    description: `Every essay on ResearchWithMe filed under ${tag.tag}: ${tag.count} published so far, with links to the full archive, related topics, and the RSS feed.`,
    path: `/tags/${tag.slug}`,
    // Thin archives are duplicates of `/blog` until they carry enough posts.
    noIndex: tag.count < 3,
  });
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag: slug } = await params;
  const tag = getTagBySlug(slug);
  if (!tag) notFound();

  const posts = getPostsByTag(tag.tag);
  const allTags = getAllTags();
  const coOccurringCounts = new Map<string, number>();
  for (const post of posts) {
    for (const candidate of post.tags) {
      if (candidate !== tag.tag) {
        coOccurringCounts.set(candidate, (coOccurringCounts.get(candidate) ?? 0) + 1);
      }
    }
  }
  const relatedTopics = allTags
    .filter((item) => coOccurringCounts.has(item.tag))
    .sort(
      (a, b) =>
        (coOccurringCounts.get(b.tag) ?? 0) - (coOccurringCounts.get(a.tag) ?? 0) ||
        b.count - a.count ||
        a.tag.localeCompare(b.tag),
    )
    .slice(0, 6);

  const crumbs: Crumb[] = [
    { name: 'Home', href: '/' },
    { name: 'Topics', href: '/tags' },
    { name: `#${tag.tag}` },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            collectionPageJsonLd({
              name: `#${tag.tag}`,
              description: `Every essay on ResearchWithMe filed under ${tag.tag}.`,
              path: `/tags/${tag.slug}`,
              posts,
              crumbs,
            }),
          ),
        }}
      />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 pb-8 pt-8 sm:px-6 lg:px-8">
        <Breadcrumbs crumbs={crumbs} />

        <header className="mt-6 max-w-2xl border-b border-line pb-8">
          <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
            Topic · {posts.length} {posts.length === 1 ? 'essay' : 'essays'}
          </p>
          <h1 className="mt-3 font-serif text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            #{tag.tag}
          </h1>
          <p className="mt-3 font-sans text-base leading-relaxed text-ink-secondary">
            Everything filed under <span className="font-medium text-ink">{tag.tag}</span>, newest first. See the{' '}
            <Link href="/tags" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
              full list of topics
            </Link>{' '}
            for other threads.
          </p>
        </header>

        <div className="mt-2 border-t border-line">
          {posts.map((post) => (
            <PostRow key={post.slug} post={post} />
          ))}
        </div>

        {relatedTopics.length > 0 && (
          <section aria-labelledby="related-topics-heading" className="mt-12 border-t border-line pt-8">
            <h2 id="related-topics-heading" className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Related topics in this cluster
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {relatedTopics.map((related) => (
                <li key={related.slug}>
                  <Link
                    href={`/tags/${related.slug}`}
                    prefetch={false}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 font-mono text-xs text-ink transition-colors hover:border-brand hover:text-brand-text"
                  >
                    <span>#{related.tag}</span>
                    <span className="text-ink-secondary">({related.count})</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
