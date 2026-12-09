import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileSearch,
  GitBranch,
  MessageSquare,
  Scale,
  Sparkles,
} from 'lucide-react';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { socialIconFor } from '@/components/layout/SocialIcons';
import { AUTHOR, CONTACT, SITE } from '@/lib/site';
import { getAllPostMeta, getAllTags, getSiteStats } from '@/lib/content/posts';
import { pageMetadata } from '@/lib/seo';
import { jsonLdScript, profilePageJsonLd, type Crumb } from '@/lib/seo/jsonld';

const crumbs: Crumb[] = [
  { name: 'Home', href: '/' },
  { name: 'About' },
];

export const metadata: Metadata = pageMetadata({
  title: 'About',
  description: `About ${AUTHOR.name} and ${SITE.name}: close readings of research papers, source-inspected repository teardowns, and reproducible engineering notes published openly from git.`,
  path: '/about',
});

const CASE_HIGHLIGHT_SLUGS = [
  {
    slug: 'prithvi-eo-2-0-multi-temporal-foundation-model',
    category: 'Paper + Checkpoint Review',
    whyRead:
      'Separates headline multi-temporal geospatial benchmark tables from checkpoint structure, temporal masking assumptions, and reproduction trade-offs.',
  },
  {
    slug: 'apache-airflow-review-should-you-use-it',
    category: 'Pinned Repository Teardown',
    whyRead:
      'Inspects scheduler, executor, metadata-database, and retry boundaries in source so teams know what a local DAG demo does not prove.',
  },
  {
    slug: 'reproducing-a-benchmark-that-did-not-survive',
    category: 'Reproducibility & Methodology',
    whyRead:
      'Documents how an appealing benchmark claim breaks under controlled inspection — and which pre-flight checks catch it early.',
  },
] as const;

const WORKING_PRINCIPLES = [
  {
    icon: FileSearch,
    title: 'Evidence boundaries come first',
    body: 'Every review states upfront whether numbers are reported by paper authors, source-inspected at a pinned commit, or independently measured — never blurring the three.',
  },
  {
    icon: GitBranch,
    title: 'Pinned commits and primary sources',
    body: 'Claims link directly to DOIs, repository paths, and commit hashes so another engineer or researcher can inspect the exact line without reconstructing private notes.',
  },
  {
    icon: CheckCircle2,
    title: 'Corrections happen in place, in public',
    body: 'When a reading gets a detail wrong, the essay is updated in git with a visible Updated date rather than quietly overwritten or deleted.',
  },
  {
    icon: Scale,
    title: 'Open license, zero editorial sponsorship',
    body: 'There are no sponsored reviews, no affiliate links, and no paywall. Essays ship under Creative Commons Attribution 4.0 (CC BY 4.0) for teaching, quoting, and adaptation.',
  },
] as const;

export default function AboutPage() {
  const stats = getSiteStats();
  const posts = getAllPostMeta();
  const topTopics = getAllTags().slice(0, 8);

  const dates = posts.map((post) => post.date).sort();
  const earliestDate = dates[0];
  const latestUpdate = posts
    .map((post) => post.updated ?? post.date)
    .sort()
    .at(-1);

  const sampleEssays = CASE_HIGHLIGHT_SLUGS.map((item) => {
    const post = posts.find((candidate) => candidate.slug === item.slug);
    return post ? { ...item, post } : null;
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const orcidHref =
    AUTHOR.links.find((link) => link.label === 'ORCID')?.href ?? 'https://orcid.org/0009-0003-5734-1519';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(profilePageJsonLd(crumbs)) }}
      />
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 px-5 pb-12 pt-8 sm:px-6 sm:pt-10 lg:px-8"
      >
        <Breadcrumbs crumbs={crumbs} className="mb-6" />
        {/* 1. Above-the-fold Hero: Reader-centered value + visible founder anchor */}
        <header className="border-b border-line pb-10">
          <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
            About · Single-author open research notebook
          </p>
          <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
            <div>
              <h1 className="max-w-3xl font-serif text-[clamp(2.125rem,4.75vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.03em] text-ink text-balance">
                Know which research claims and open-source code hold up before you build on them.
              </h1>
              <p className="mt-5 max-w-2xl font-sans text-lg leading-relaxed text-ink-secondary">
                {SITE.name} helps engineers, researchers, and technical readers separate solid evidence from
                abstract-level hype. Written and edited by one person —{' '}
                <strong className="font-semibold text-ink">{AUTHOR.name}</strong> — every essay traces
                benchmarks, assumptions, and failure boundaries back to primary papers and pinned commits.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/blog"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action-primary px-6 py-2.5 font-sans text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Browse the {stats.posts} essays
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/assistant"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 font-sans text-sm font-medium text-ink transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <Sparkles className="h-4 w-4 text-brand-text" aria-hidden="true" />
                  Ask the archive guide
                </Link>
              </div>
            </div>

            <aside
              aria-label={`Author snapshot for ${AUTHOR.name}`}
              className="r-card-information flex items-center gap-4 sm:max-w-xs md:w-64 md:flex-col md:items-start"
            >
              <Image
                src={AUTHOR.avatar}
                alt={`Portrait of ${AUTHOR.name}, writer and editor of ${SITE.name}`}
                width={112}
                height={112}
                priority
                className="h-20 w-20 shrink-0 rounded-full border border-line object-cover md:h-28 md:w-28"
              />
              <div className="min-w-0">
                <p className="font-serif text-lg font-bold leading-snug text-ink">{AUTHOR.name}</p>
                <p className="mt-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                  {AUTHOR.role}
                </p>
                <p className="mt-2 font-sans text-xs leading-relaxed text-ink-secondary">
                  ORCID{' '}
                  <a
                    href={orcidHref}
                    target="_blank"
                    rel="me noreferrer noopener"
                    className="font-mono text-brand-text underline underline-offset-4 hover:text-brand-pressed"
                  >
                    0009-0003-5734-1519
                  </a>{' '}
                  · {SITE.license}
                </p>
              </div>
            </aside>
          </div>
        </header>

        {/* 2. Author Bio, Verifiable Identity & Research Domains */}
        <section aria-labelledby="author-heading" className="mt-12">
          <h2 id="author-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            Who writes and edits {SITE.name}
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              I am <strong className="font-semibold text-ink">{AUTHOR.name}</strong>. {AUTHOR.bio} There is no
              anonymous editorial team, ghostwriter roster, or algorithmic feed behind the byline: when an
              essay makes a technical judgment, you know exactly whose reading you are evaluating.
            </p>
            <p>
              My close readings focus on areas where paper abstracts and repository READMEs routinely omit
              operational caveats —{' '}
              <span className="text-ink">
                reproducible machine learning, geospatial and precision-agriculture foundation models, edge AI
                architectures, statistical methodology, and production open-source infrastructure
              </span>{' '}
              (orchestration, stream storage, analytics, and application security testing).
            </p>
            <p>
              Outside the formal quick-specs, I enjoy quiet hours with a physical notebook, comparing how an
              idea looks on paper against what the source code actually executes, and keeping a small scratch
              harness beside every long read. Everything here is licensed under{' '}
              <a
                href={SITE.licenseUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                {SITE.license}
              </a>
              : quote it, teach with it, or translate it — just credit the source.
            </p>
          </div>

          <div className="mt-6">
            <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
              Verified profiles &amp; syndication
            </p>
            <ul className="mt-3 flex flex-wrap gap-2.5">
              {AUTHOR.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    {...(link.href.startsWith('http')
                      ? { target: '_blank', rel: 'me noreferrer noopener' }
                      : {})}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 font-sans text-sm font-medium text-ink transition-colors hover:border-brand"
                  >
                    {socialIconFor(link.label, link.href)}
                    {link.label === 'RSS' ? 'RSS feed' : link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {topTopics.length > 0 && (
            <div className="mt-6">
              <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                Most-inspected topics in the archive
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {topTopics.map((topic) => (
                  <li key={topic.slug}>
                    <Link
                      href={`/tags/${topic.slug}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-canvas px-3.5 py-1.5 font-mono text-xs text-ink-secondary transition-colors hover:border-brand hover:text-ink"
                    >
                      <span>{topic.tag}</span>
                      <span className="text-ink">({topic.count})</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 3. Origin Story & Authentic Workspace Imagery */}
        <section aria-labelledby="origin-heading" className="mt-14 border-t border-line pt-10">
          <h2 id="origin-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            Why this notebook exists
          </h2>
          <div className="mt-5 grid gap-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-start">
            <div className="space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
              <p>
                Private reading notes have a predictable failure mode: six months later, a margin note like{' '}
                <em className="italic text-ink">&ldquo;check the ablation — suspicious&rdquo;</em> records that
                you had a doubt without preserving the evidence that caused it. Meanwhile, teams adopting an
                open-source tool or citing a benchmark often discover the load-bearing caveat only after weeks
                of integration work.
              </p>
              <p>
                I started publishing public reading notes in June 2026 to force the missing sentence — and in
                November 2026 simplified {SITE.name} from a multi-writer platform into a single-author,
                git-backed archive. Stripping away accounts, dashboards, and moderation queues left only the
                work that helps a reader decide: a clear question, an explicit evidence boundary, and a
                reproducible trail.
              </p>
              <p>
                My rule before publishing any draft is simple: I have to state, in one paragraph, what I
                believed before reading the source and what changed after inspecting it. If those two
                paragraphs are identical, there is no essay yet.
              </p>
            </div>

            <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
              <Image
                src="/images/reme-research-desk.webp"
                alt="Open paper notebook with a hand-drawn curve, two pencils, a steel ruler, and printed research pages on a sunlit desk"
                width={1200}
                height={675}
                sizes="(min-width: 768px) 360px, 100vw"
                className="h-auto w-full object-cover"
              />
              <figcaption className="p-4 font-sans text-xs leading-relaxed text-ink-secondary">
                The workflow behind every post: read the primary paper and source tree side by side, test what
                the claims depend on, and publish only the notes that survive a second read.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* 4. Concrete Editorial Standards & Values in Practice */}
        <section aria-labelledby="standards-heading" className="mt-14 border-t border-line pt-10">
          <h2 id="standards-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            How every review is conducted
          </h2>
          <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-ink-secondary">
            Rather than abstract mission statements, every essay on {SITE.name} is held to four concrete
            editorial rules you can verify on the page:
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {WORKING_PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="r-card-information flex flex-col">
                  <Icon className="h-5 w-5 text-brand-text" aria-hidden="true" />
                  <h3 className="mt-3 font-sans text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 font-sans text-sm leading-relaxed text-ink-secondary">{item.body}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 font-sans text-sm text-ink-secondary">
            Want to see the interactive visual components used inside reviews?{' '}
            <Link
              href="/lab"
              className="font-semibold text-brand-text underline underline-offset-4 hover:text-brand-pressed"
            >
              Explore the figure lab →
            </Link>
          </p>
        </section>

        {/* 5. Verifiable Track Record & Representative Case Studies */}
        <section aria-labelledby="track-record-heading" className="mt-14 border-t border-line pt-10">
          <h2 id="track-record-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            The archive in numbers &amp; where to start
          </h2>
          <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-ink-secondary">
            Computed directly at build time from the committed MDX corpus — never estimated or hand-inflated:
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="r-card-information">
              <dt className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                Published essays
              </dt>
              <dd className="mt-1 font-serif text-2xl font-bold text-ink">{stats.posts}</dd>
            </div>
            <div className="r-card-information">
              <dt className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                Indexed topics
              </dt>
              <dd className="mt-1 font-serif text-2xl font-bold text-ink">{stats.tags}</dd>
            </div>
            <div className="r-card-information">
              <dt className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                Words in print
              </dt>
              <dd className="mt-1 font-serif text-2xl font-bold text-ink">
                {stats.words.toLocaleString('en-US')}
              </dd>
            </div>
            <div className="r-card-information">
              <dt className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                Public record
              </dt>
              <dd className="mt-1 font-serif text-lg font-bold text-ink">
                {earliestDate ? (
                  <>
                    Since <time dateTime={earliestDate}>{earliestDate.slice(0, 7)}</time>
                  </>
                ) : (
                  '2026'
                )}
                {latestUpdate && (
                  <p className="mt-1 font-mono text-[0.6875rem] text-ink-secondary">
                    Updated <time dateTime={latestUpdate}>{latestUpdate}</time>
                  </p>
                )}
              </dd>
            </div>
          </dl>

          {sampleEssays.length > 0 && (
            <div className="mt-8">
              <h3 className="font-sans text-base font-semibold text-ink">
                Three representative essays if you are visiting for the first time
              </h3>
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {sampleEssays.map(({ category, whyRead, post }) => (
                  <li key={post.slug} className="r-card-information flex flex-col">
                    <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">
                      {category}
                    </p>
                    <h4 className="mt-2 font-serif text-lg font-bold leading-snug text-ink">
                      <Link
                        href={post.href}
                        className="hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {post.title}
                      </Link>
                    </h4>
                    <p className="mt-2 flex-1 font-sans text-sm leading-relaxed text-ink-secondary">{whyRead}</p>
                    <p className="mt-4 font-mono text-xs text-ink-secondary">
                      <time dateTime={post.date}>{post.date}</time> · {post.readingTimeMinutes} min read
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 6. Architecture, Public Correction Trail & Soft Contextual Routing */}
        <section aria-labelledby="built-heading" className="mt-14 border-t border-line pt-10">
          <h2 id="built-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            How this site stays verifiable — and how to push back
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              Every essay is a plain MDX file in{' '}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-sm text-ink">content/posts/</code>{' '}
              inside the open{' '}
              <a
                href="https://github.com/myself-aas/ResearchWithME"
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                GitHub repository
              </a>
              . Pushing to <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-sm text-ink">main</code>{' '}
              validates frontmatter schemas, statically builds the HTML, search index,{' '}
              <Link href="/rss.xml" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                RSS
              </Link>{' '}
              and{' '}
              <Link href="/feed.json" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                JSON Feed
              </Link>
              , and serves plain Markdown editions for researchers and software agents. There is no user
              database, no login wall, and no hidden CMS — the{' '}
              <Link href="/privacy" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                privacy notice
              </Link>{' '}
              documents the entire storage footprint in plain English.
            </p>
            <p>
              Instead of curated reader testimonials, reader responses and factual challenges live in the open
              issue tracker alongside the essays they reference. If a claim here misses a primary source or an
              updated release changes a conclusion, I would much rather correct the record in public than leave
              a tidy mistake online.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action-primary px-6 py-2.5 font-sans text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Read the full archive
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 font-sans text-sm font-medium text-ink transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <MessageSquare className="h-4 w-4 text-brand-text" aria-hidden="true" />
              Send a correction or review request
            </Link>
            <a
              href={`${CONTACT.issues}/new`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex min-h-11 items-center gap-1.5 px-3 py-2 font-sans text-sm font-semibold text-brand-text underline underline-offset-4 hover:text-brand-pressed"
            >
              Open a GitHub issue
              <span className="sr-only"> (opens in a new tab)</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
