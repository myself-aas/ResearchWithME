# ResearchWithMe — Site Information Architecture (`site-architecture`)

This document is the authoritative information-architecture blueprint for **`researchwith.me`**, covering its page hierarchy, visual sitemap, URL map, navigation zones, breadcrumb-to-URL alignment, and hub-and-spoke internal linking graph.

It operates within the stack and governance invariants defined in **`AGENTS.md` §0–§21**:
- **Platform:** Hand-coded Next.js 15 App Router (React 19, TypeScript) statically generated from `content/posts/*.mdx` and deployed on Cloudflare Workers via OpenNext.
- **Depth:** Flat 3-level hierarchy (`L0` Homepage → `L1` Primary hubs → `L2` Essay / Topic / Catalog detail pages) so **100% of pages are reachable within ≤2 clicks from `/`**.

---

## 1. Page Hierarchy (ASCII Tree)

```text
Homepage (/)
├── Writing (/blog)
│   └── [22 Published Essays] (/blog/{slug})
│       ├── Plain Markdown Edition (/blog/{slug}/markdown)
│       └── Open Graph Card (/blog/{slug}/opengraph-image)
├── Topics (/tags)
│   └── [45 Topic Hubs] (/tags/{slug})
├── Figure Lab (/lab)
│   └── Research UI Catalog (/lab/genui) [noindex, follow]
├── Archive Assistant (/assistant) [crossOriginIsolated]
├── Search (/search) [dynamic ?q=, noindex]
├── Publication & Trust
│   ├── About (/about)
│   ├── Contact (/contact)
│   └── Privacy (/privacy)
└── Machine-Readable & Syndication Surface
    ├── RSS 2.0 Feed (/rss.xml, alias /feed.xml)
    ├── JSON Feed 1.1 (/feed.json)
    ├── XML Sitemap (/sitemap.xml)
    ├── LLM Index (/llms.txt)
    ├── Crawler Policy (/robots.txt)
    ├── Authorized Seller Declaration (/ads.txt)
    ├── Search Corpus (/search-index.json)
    ├── Agent Auth Policy (/auth.md)
    ├── MCP Endpoint (/mcp)
    ├── Dispatch Intake (/api/dispatch)
    └── Well-Known Discovery (/.well-known/{security.txt,api-catalog,agent-card.json,agent-skills/index.json,mcp/server-card.json})
```

### Agent skills discovery maintenance

The v0.2.0 index at `/.well-known/agent-skills/index.json` is backed by
`lib/skills/discovery.generated.json`, generated from the published
`public/.well-known/agent-skills/*/SKILL.md` files. After editing those files,
run `npm run skills:gen` and include the generated manifest in the change.
`npm run skills:verify` runs during prebuild and rejects stale metadata or
SHA-256 digests. The Worker smoke check also fetches the index and each
artifact over HTTP and compares the bytes against the advertised digests.

---

## 2. Visual Sitemap & Navigation Zones (Mermaid)

```mermaid
graph TD
    subgraph "Header Nav (Primary + Search Action)"
        HOME["Homepage<br/>/"]
        BLOG["Writing<br/>/blog"]
        TAGS["Topics<br/>/tags"]
        LAB["Figure Lab<br/>/lab"]
        SEARCH["Search<br/>/search"]
    end

    subgraph "Footer: Explore & Publication"
        ASSIST["Assistant<br/>/assistant"]
        ABOUT["About<br/>/about"]
        CONTACT["Contact<br/>/contact"]
        PRIVACY["Privacy<br/>/privacy"]
        RSS["RSS Feed<br/>/rss.xml"]
        LLMS["LLM Index<br/>/llms.txt"]
    end

    subgraph "L2 Detail & Hub Spokes"
        POST["Essay Detail (×22)<br/>/blog/{slug}"]
        POST_MD["Agent Markdown (×22)<br/>/blog/{slug}/markdown"]
        TAG_PAGE["Topic Hub (×45)<br/>/tags/{slug}"]
        GENUI["Research UI Catalog<br/>/lab/genui"]
    end

    HOME --> BLOG
    HOME --> TAGS
    HOME --> LAB
    HOME --> ASSIST
    HOME --> SEARCH
    HOME --> ABOUT
    HOME --> CONTACT
    HOME --> PRIVACY

    BLOG --> POST
    POST --> POST_MD
    TAGS --> TAG_PAGE
    TAG_PAGE --> POST
    POST --> TAG_PAGE
    LAB --> POST
    LAB --> GENUI
    ABOUT --> POST
```

---

## 3. URL Map & Breadcrumb Alignment

Every non-root HTML page renders a visible `<nav aria-label="Breadcrumb">` trail paired with matching `BreadcrumbList` JSON-LD (`scripts/check-site.mjs` asserts both across all built HTML routes).

| Page | URL | Parent | Visible Breadcrumb | Nav Location | Indexation | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| Homepage | `/` | — | — | Header (wordmark) | Index (`1.0`) | Critical |
| Writing Archive | `/blog` | `/` | `Home > Writing` | Header, Drawer, Footer (`Explore`) | Index (`0.9`) | Critical |
| Essay Detail (×22) | `/blog/{slug}` | `/blog` | `Home > Writing > {Essay Title}` | Home, `/blog`, `/tags/{slug}`, `/lab`, `/about` | Index (`0.8`) | Critical |
| Topics Index | `/tags` | `/` | `Home > Topics` | Header, Drawer, Footer (`Explore`) | Index (`0.6`) | High |
| Topic Hub (×45) | `/tags/{slug}` | `/tags` | `Home > Topics > #{tag}` | `/tags`, Essay tag pills, Related topics | Index if `≥3` posts (`0.4`); `noindex` if `<3` | Medium |
| Figure Lab | `/lab` | `/` | `Home > Lab` | Header, Drawer, Footer (`Explore`) | Index (`0.5`) | High |
| Research UI Catalog | `/lab/genui` | `/lab` | `Home / Lab / Research UI catalog` | `/lab` | `noindex, follow` | Low |
| Archive Assistant | `/assistant` | `/` | `Home / Assistant` | Home, Drawer, Footer (`Explore`), `/about`, `/lab` | Index (`0.5`) | High |
| Search | `/search` | `/` | `Home > Search` | Header action, Drawer, Footer (`Explore`) | `noindex` | High |
| About | `/about` | `/` | `Home > About` | Drawer (`Publication`), Footer (`Publication`), Article bylines | Index (`0.5`) | High |
| Contact | `/contact` | `/` | `Home > Contact` | Drawer (`Publication`), Footer (`Publication`), `/about` | Index (`0.4`) | Medium |
| Privacy | `/privacy` | `/` | `Home > Privacy` | Footer (`Publication`), `/about`, `/contact` | Index (`0.3`) | Medium |

### URL Hygiene & Permanent Redirects (`next.config.ts` + `lib/redirects.ts`)

- **Lowercase, hyphenated, date-free slugs:** `/blog/{slug}` and `/tags/{slug}` with consistent no-trailing-slash canonicals.
- **Single-hop permanent (`308`) redirects** preserve backlink equity and intuition:
  - Legacy multi-author CMS slugs (`/post/{old}` and `/blog/{old}`) → canonical `/blog/{new}` (zero chains, verified by `test/redirects.test.ts`).
  - Intuitive path aliases: `/posts`, `/posts/:slug`, `/post/:slug`, `/articles`, `/articles/:slug` → `/blog` / `/blog/:slug`; `/topics`, `/topics/:slug`, `/blog/category/:slug` → `/tags` / `/tags/:slug`; `/category/:slug` → `/tags`; `/authors`, `/author/:id`, `/editorial-board`, `/cite`, `/pricing` → `/about`; `/bookmarks`, `/feed` → `/blog`.

---

## 4. Navigation Specification

### Desktop Header (`components/layout/SiteHeader.tsx`)
- **Left:** `BrandLogo` (`/`).
- **Center (`NAV`):** `Writing` (`/blog`), `Topics` (`/tags`), `Lab` (`/lab`) — intentionally capped at 3 high-priority items per the `reme` v4 chrome contract (`test/chrome-hero.test.ts`), marking active prefixes via `aria-current="page"`.
- **Right Actions:** `Search` (`/search` icon button, `44×44px`) + `ThemeSwitchCompact`.
- **`<noscript>` Fallback Bar:** `Writing`, `Topics`, `Lab`, `Assistant`, `About`, `Contact`.

### Mobile Drawer (`components/layout/MobileMenu.tsx`)
- **Explore:** `Writing` (`/blog`), `Topics` (`/tags`), `Lab` (`/lab`), `Assistant` (`/assistant`), `Search` (`/search`).
- **Publication:** `About` (`/about`), `Contact` (`/contact`), `RSS` (`/rss.xml`).
- **Appearance:** `ThemeSwitchControl` (`System` / `Light` / `Dark`).

### Column-Based Footer (`components/layout/SiteFooter.tsx`)
Organized into 4 balanced semantic columns on desktop (`lg:grid-cols-[1.5fr_1fr_1fr_1fr]`):
1. **Identity:** Wordmark, publication summary, author portrait & attribution.
2. **Explore (`aria-labelledby="footer-explore"`):** `Writing`, `Topics`, `Lab`, `Assistant`, `Search` (5 items).
3. **Publication (`aria-labelledby="footer-publication"`):** `About`, `Contact`, `Privacy`, `RSS feed`, `llms.txt` (5 items).
4. **Elsewhere (`aria-labelledby="footer-elsewhere"`):** Verified external profiles (`GitHub`, `LinkedIn`, `X`, `Bluesky`, `ORCID`, `Website` — 6 items, zero duplicate internal RSS link).

---

## 5. Hub-and-Spoke Internal Linking Graph

1. **Zero orphan pages:** `scripts/check-site.mjs` walks the built HTML anchor graph starting from `/` and fails the build if any sitemap URL is unreachable.
2. **Bidirectional Lab ↔ Essay links (`/lab` ↔ `/blog/{slug}`):** Every adopted interactive figure on `/lab` renders `"Used in:"` chips linking directly to the essays that embed it, while essays link back to `/lab` and sibling reviews.
3. **Lateral Topic Cluster links (`/tags/{slug}` ↔ `/tags/{related}`):** Every topic hub computes co-occurring tags across its essays and renders up to 6 `"Related topics in this cluster"` links so readers and crawlers traverse adjacent subject hubs without pogo-sticking to `/tags`.
4. **Essay Spoke Density (`AGENTS.md` §1.3):** Every `/blog/{slug}` article carries ≥3 descriptive internal links in prose, topic pills at article foot, author card → `/about`, chronological `Newer` / `Older` links, and 3 tag-scored `Keep reading` cards.
5. **About Hub → Pillar Spokes (`/about`):** Links directly to the top 8 topic hubs and 3 flagship essays (`Prithvi-EO-2.0`, `Apache Airflow`, `Reproducing a benchmark that did not survive`), concentrating internal PageRank on cornerstone reviews.
