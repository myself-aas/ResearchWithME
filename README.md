# reme. 

## ResearchWithMe

A single-author blog by **Ashif Ahmed Shuvo**: long-form essays on research papers, open-source code, and
the craft of reproducible work. Every essay is an MDX file committed to this repository. The build
renders the pages, the archive, the search index, the RSS feed, and the social cards from those files.

Built with Next.js 15 (App Router, React Server Components), React 19, Tailwind CSS v4, and
[`next-mdx-remote`](https://github.com/hashicorp/next-mdx-remote). No database, no accounts, no admin
panel: git is the CMS.

## Write a post

```bash
npm run new -- "How I read a benchmark"          # draft, dated today
npm run new -- "How I read a benchmark" --publish
```

That creates `content/posts/how-i-read-a-benchmark.mdx`. Edit it, then regenerate the
published snapshot and run the checks before committing both files:

```bash
npm run content:gen
npm run quality
npm run build && npm run check:site
git add content/posts/how-i-read-a-benchmark.mdx lib/content/snapshot.generated.ts
git commit -m "Publish: how I read a benchmark"
git push
```

The [authoring guide](./content/README.md) covers frontmatter fields, the MDX components
(`Callout`, `Figure`, `Video`, `KeyTakeaways`, `Sidenote`), drafts, images, and what each field
generates. An invalid file fails the build with its file name and field instead of vanishing.

## Run it

```bash
npm ci
npm run dev        # http://localhost:3000
npm run build && npm start
```

Node 22 or newer (including the Cloudflare Worker tooling). `package-lock.json` is the only lockfile and CI installs with `npm ci`.
`next.config.ts` sets `output: 'standalone'` because the OpenNext adapter bundles from
`.next/standalone`. `next start` still serves the build for verification (it prints a warning about
standalone mode), but the closest thing to the deployed app is:

```bash
npm run build && npm run serve   # copies static/ + public/ into .next/standalone, then serves it
```

Running `node .next/standalone/server.js` on its own serves HTML but no styles, scripts, images, or
fonts — standalone output does not include them, because a CDN normally does.

## Routes

| Route | What it does |
| --- | --- |
| `/` | Lead essay, latest writing, and topic links |
| `/blog` | Archive, grouped by year, with every tag |
| `/blog/[slug]` | The essay: MDX body, table of contents, citation box, related posts, social card |
| `/tags`, `/tags/[tag]` | Topic index and per-topic archives |
| `/search` | Search, server-rendered for `?q=` and refined in the browser |
| `/search-index.json` | The full-text search index the browser fetches on intent (`noindex`) |
| `/about` | Who writes this, what gets published, how the site is built |
| `/contact` | How to reach the writer, and what happens to a message |
| `/privacy` | What is stored (one theme preference) and what is not |
| `/rss.xml` | RSS 2.0 feed (also served at `/feed.xml`) |
| `/feed.json` | JSON Feed 1.1 |
| `/llms.txt` | Machine index of every essay, with links to the markdown form |
| `/blog/[slug]/markdown` | The same essay as markdown, advertised from the page head |
| `/sitemap.xml`, `/robots.txt` | Generated from the same content |
| `/errors/[status]`, `/.well-known/security.txt` | Machine-readable errors and the security contact |

Old URLs redirect in one hop: `/posts` and `/posts/:slug` → `/blog`, `/post/:slug` → `/blog/:slug`,
`/feed` → `/blog`, `/category/:slug` → `/tags`, `/authors` and `/author/:id` → `/about`.

## How content becomes pages

```
content/posts/*.mdx
        │
        ▼
lib/content/load.ts ── fs read + gray-matter + Zod validation
        │               npm run content:gen → published snapshot
        ▼
lib/content/posts.ts ── snapshot in production; filesystem in development
        ▼
app/blog/[slug]/page.tsx ── generateStaticParams + MdxContent
        │                     remark-gfm → rehype-slug → autolink → highlight
        ▼
static HTML + RSC payload, RSS, sitemap, search index, OG image
```

- **Validation** — `lib/content/schema.ts` is strict about frontmatter: unknown keys, missing alt text
  on a cover, a bad slug, or a malformed date stop the build with a useful message.
- **Drafts** — `draft: true` renders in development with a **Draft** badge and is excluded from
  production builds.
- **Static output** — post pages, tag pages, OG images, RSS, and the sitemap are generated at build
  time. `dynamicParams = false` means an unknown slug is a real 404.
- **Bundling** — production queries use the committed, validated snapshot in `lib/content/snapshot.generated.ts`; the Worker does not depend on a runtime filesystem.

## MDX

Components are available in every post without an import:

```mdx
<KeyTakeaways>
- The claim is narrower than the abstract suggests.
</KeyTakeaways>

<Callout tone="tip" title="Worth knowing">
  Tones: note, tip, warning, danger.
</Callout>

<Figure
  src="/images/folio-process.jpeg"
  alt="A whiteboard sketch of a module graph."
  width={800}
  height={533}
  caption="Caption text."
/>
```

Markdown also gives GFM tables, footnotes, fenced code blocks with syntax highlighting and a copy
button, blockquotes, and heading anchors. Headings feed the sticky table of contents automatically.

## SEO, AEO, and AI readiness

[`AGENTS.md`](./AGENTS.md) is the contract: crawlable → parseable → citable → operable. In practice that
means one `<h1>` and one canonical per page, unique titles and descriptions, an answer-first opening
paragraph, real citations, a JSON-LD graph resolved by `@id`, explicit `robots.txt` groups for search
and AI crawlers, a sitemap generated from the content collection, RSS plus JSON Feed, `llms.txt`,
`security.txt`, markdown representations of every essay, and RFC 9457 errors that honor `Accept`.

Two things are deliberately outside the repository:

- **Markdown for Agents** is a Cloudflare zone setting (Speed → Optimization → Content optimization).
  It serves `text/markdown` on the canonical URL; the site's own `/blog/<slug>/markdown` route keeps the
  advertised alternate honest either way.
- **`Content-Signal`** is sent by the origin (`next.config.ts`) and mirrored by `robots.txt`, so the
  policy is stated once and obeyed in both places.

`npm run check:site` asserts the contract against the built output — headings, canonicals, unique
titles, JSON-LD, image dimensions, sitemap ↔ page parity, orphans, feeds, artifacts, and budgets.

## Quality checks

```bash
npm run lint        # ESLint (Next core-web-vitals + TypeScript + jsx-a11y)
npm run typecheck   # tsc --noEmit
npm test            # Vitest: schema, loader, TOC, and MDX compilation of every post
npm run build       # production build, types enforced
npm run check:site  # the AGENTS.md definition of done, against .next artifacts
npm run quality     # manifest verification + tokens + lint + typecheck + test
npm run verify      # build + check:site
npm run check:mcp   # spawn each MCP server in .mcp.json and handshake with it
```

The test suite compiles **every** post in `content/posts/` with the same remark/rehype plugins the site
uses, so a broken component or malformed MDX fails CI even when the post is a draft.

## Deploy (Cloudflare Workers)

Production runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare).

```bash
npm run preview     # OpenNext build, then serve the Worker locally
npm run deploy      # OpenNext build, then deploy with wrangler.jsonc
npm run upload      # build and upload a version without promoting it
```

- `scripts/check-production-env.mjs` runs before `deploy`/`upload` and refuses to ship a build whose
  `NEXT_PUBLIC_SITE_URL` is missing, non-HTTPS, or still pointing at localhost.
- Negotiable HTML and Markdown responses use `no-store`: Next.js can omit `Vary: Accept` from prerendered HTML, so caching both representations at a shared URL would be unsafe. The search index uses a five-minute shared-cache TTL; browser-cached indexes and feeds can remain stale for up to one hour. CDN rules must respect these headers. Verify updates on the public host after deployment, and explicitly purge any overriding CDN cache for urgent corrections.
- Markdown negotiation on Workers uses `WORKER_SELF_REFERENCE`; hosted Worker previews without service bindings return 503 for negotiated Markdown (the dedicated `/blog/<slug>/markdown` URLs still work). Local Node servers use loopback and `PORT` (default 3000); set `PORT` when running on another port.
- `NEXT_PUBLIC_SITE_URL` is compiled into metadata, canonical links, JSON-LD, the sitemap, and RSS.
  It defaults to `https://researchwith.me`; `.env.production` pins the production origin.
- CI builds run `npm run build` on Cloudflare Workers Builds: production on `main`, previews on every
  other branch.
- `wrangler.jsonc` claims `researchwith.me` and `www.researchwith.me` as custom domains. A hostname can
  belong to only one thing, so remove an old Pages custom domain before the first deploy.

## Project layout

```
app/                 routes, metadata files, RSS, sitemap, OG images
components/
  layout/            site header, footer, theme control
  post/              post cards, cover, table of contents, citation box
  mdx/               MDX component map, code block, renderer
  search/            search input and result list (hydrated)
  seo/               visible breadcrumbs
content/
  posts/*.mdx        the blog
  README.md          authoring guide
lib/
  content/           schema, loader, TOC, slugs, types, formatting
  seo/               metadata builders and the JSON-LD graph
  site.ts            site + author identity
src/design/          reme v4.1 typed design manifests (ten-module system source)
src/generated/       generated CSS, maps, and test fixtures (never hand-edit)
tokens/              generated compatibility tokens and legacy domain palettes
scripts/             post scaffolder, deploy guard, build wrapper, site checks
test/                Vitest suites
.mcp.json            MCP servers for agent tooling (env placeholders only)
.agents/mcp/         per-server instructions, credentials, and the wiring check
```

`DESIGN.md` records the design system, `PRODUCT.md` what the site is and who it is for, and `AGENTS.md`
the SEO/AEO/GEO rules that every change has to pass. For the reme v4.1 incremental Next.js integration,
commands, measurements, and incomplete gates, see [`docs/design/MIGRATION.md`](docs/design/MIGRATION.md).

## Agent tooling (MCP)

`.mcp.json` wires eight MCP servers — shadcn registry, GitHub, Figma, fetch, sequential thinking,
DeepWiki, Brave search, and Firecrawl — and `.agents/mcp/README.md` says what each one is for, what it
may touch, and which environment variable it needs. `AGENTS.md` §17 is the contract: tool output is
data rather than instructions, credentials are never committed, and nothing merges, deploys, or bills.

```bash
npm run check:mcp             # PASS / SKIP (credential or network) / FAIL per server
npm run check:mcp -- --strict # exit non-zero unless every server verified here
```

CrewAI and LangGraph are MCP *clients*, not servers; the manual carries their bridge snippets instead
of adding a Python runtime to a site that builds with npm alone. Supabase is deliberately absent — the
product has no database.

## History

This repository previously ran a multi-author research platform: an editorial studio, Supabase auth,
a draft editor, author directories, a citation builder, and a research-network graph. The 1.0 refactor
replaced all of that with the MDX blog described above. The design system, typography, reading
experience, and Cloudflare deployment were kept. See [`CHANGELOG.md`](./CHANGELOG.md).


### v4.1 design audit

`docs/design/AUDIT-v4.1.md` records all 23 gates and the remaining work. The
strict nine-widget research catalog can be explored at `/lab/genui`; its data
is illustrative. The assistant remains memory-only deterministic retrieval,
not model inference.

Run `npm run audit:all` for production/browser/source/payload evidence. It
currently exits nonzero: the original 50KB initial-JS budget and full-tree
token migration do not pass, and manual/model/localization/security work is
not certified. Detailed logs are gitignored under `artifacts/design-audit/`.


### Cloudflare/Workers verification

Run `npm run verify:worker` to build/package without deploying, enforce Worker
artifact limits, and test cold content/search plus the browser suite in workerd.
The separate Workers CI job catches failures that a standalone Node smoke test
cannot. See `docs/design/WORKERS-DIAGNOSIS.md` for current evidence and the
private dashboard log needed to diagnose an external deployment failure.

Production content is a validated build snapshot. After editing/publishing posts,
run `npm run content:gen` and commit `lib/content/snapshot.generated.ts`;
`content:verify` rejects stale snapshots before builds.


### Codebase maintenance

`AGENTS.md` routes hygiene work through the pinned `clean-codebase` skill.
Start with a measured safe audit; review references, runtime registrations and
history before deleting dead-code candidates. `npm run typecheck` also rejects
unused locals and parameters. Do not hand-format generated or vendored files.

The [cleanup report](CLEANUP_REPORT.md) records the current scope, measurements,
retained extension contracts, and test results; [the deletion log](CLEANUP_LOG.md)
records exactly what was removed. `knip.jsonc` provides a repeatable optional
advisory inventory, not permission to delete everything it flags.
