---
name: reme
description: Reme v4.1 manifest-driven frontend system, adapted to the existing Next.js/Tailwind 4 site.
version: 4.1.0
status: incremental-adoption
updated: 2026-11-26
token-source: src/design/index.ts
---

# Design System — reme v4.1

The author approved **adapting v4 to the existing Next.js 15 / React 19 /
Tailwind 4 stack**, not migrating to Astro. The landing page is the first
manifest-driven surface. This is **not a claim of full-site v4.1 compliance**.

The current [v4.1 source](docs/design/reme-v4.1-source.md) is retained verbatim.
The [v4.1 audit](docs/design/AUDIT-v4.1.md) records all 23 gates, implemented
upgrades, API corrections, measurements and unresolved work. The older
[v4 source](docs/design/reme-v4-source.md) and [v4 migration report](docs/design/MIGRATION.md)
are historical baselines, not a claim of current full compliance.

## One source, generated surfaces

`src/design/index.ts` composes and deeply freezes ten typed manifest modules:
color, type, space, motion, breakpoint, grid, primitive, layout, section, and genui.
Typed English/Bangla UI catalogs live alongside them. Zod validation runs before
emission; a malformed reference or invariant failure stops generation.

```bash
npm run design:gen     # manifest -> committed CSS, TS maps, JSON fixtures, docs
npm run design:verify  # two pure renders + temp files + committed-byte comparison
npm run design:lint    # migrated authored-source escapes + generated motion AST
npm run design:check   # verify + lint; included in quality, prebuild, and CI
```

- Author visual decisions in `src/design/*.manifest.ts`.
- `scripts/design/system.ts` is a pure manifest-to-file-map function. The CLI in
  `scripts/design/gen.ts` owns filesystem access; neither uses network/time/randomness.
- Never hand-edit `src/generated/**` or `docs/design/*.generated.md`.
- New landing code uses generated `r-*` primitive/type/layout classes, not raw
  lengths, Tailwind arbitrary values, inline style objects, or color literals.
- The strict migrated-source list is exported by `scripts/design/lint.ts` (now
  ten files, including the assistant thread/catalog and assistant page).
  `npm run design:lint:all` scans the entire app/components tree and intentionally
  fails while legacy escapes remain. Do not confuse the two scopes.
- `tokens/src/semantic-*.json` base roles now reference the generated v4 palette.
  The existing token pipeline resolves those references for legacy Tailwind,
  figure consumers, and non-browser renderers (including OG images). It is a
  compatibility projection, not an independently authored v4 palette.
- Domain/figure/code-panel palettes, shared chrome internals, legacy type scales,
  static brand icons, and inner-route layouts retain the legacy implementation
  until their own migration. Do not claim site-wide token-escape coverage.

## Visual language

Warm paper canvas, near-black ink, and primary controls filled with the
favicon's deep tomato (`#C93D0C`) in both themes — paper labels at 4.5:1
(WCAG AA), hover/active state fills gated at the 3:1 UI threshold. Quiet solid
surfaces, hairline dividers, and deliberate editorial space. Yellow is retired
from the palette: the warm accent families are brand tomato `#C93D0C`, tomato
`#FF3B30`, and orange `#FF9F0A`. Status is always an icon plus a visible
label, never color alone.

There are no kickers above headings, horizontal topic chip rows, decorative
halos, gradient text, glass blur, skeletons, or nested cards in the migrated
landing composition. Topics are readable linked cards. Metadata is monospace;
body and controls are Inter; headlines are Newsreader. A warm paper-and-pencil
still life supports posts with no cover; it is labeled illustrative in alt text,
not presented as a research artifact or the author's actual desk.

The hero renders as one full-bleed banner (author-approved reference on this
branch, amending the no-overlay rule for this surface only): the featured
essay covers rotate as the section's background images beneath the transparent
header, pulled up behind it by the generated `.r-hero-banner` margin. The
visible overlay carries only the active essay's serif title and its white
pill "Read study" CTA (44px target); the page's h1 statement is visually
hidden inside the banner so the outline and SEO copy survive without
cluttering the image, and the archive stat line and secondary review path are
omitted on this surface (`/about` remains in the footer navigation). Each
slide sits on the pinned-dark `code-panel` base — the same palette `PostCover`
artwork pins in both themes — with a paper wash behind the transparent header
(so the ink nav stays readable over any cover and the CI contrast gates
resolve a background) and a dark wash anchoring the title and CTA. Slides
lead with truly featured essays and fill with the newest archive. The
carousel is built on native scroll-snap, not a carousel library; the overlay
content layer is pointer-transparent except its interactive elements so
swipes reach the background track. Its autoplay pauses on hover, focus, a
hidden tab, and any manual interaction (pointer, wheel, keys, segment
selection), is toggled by a visible Pause/Play control, and is disabled
entirely under `prefers-reduced-motion: reduce`. The story progress segments
and the toggle sit below the banner, right-aligned and deliberately small
(24px targets — an author-approved exception to the 44px rule for these
unobtrusive controls). Inactive slides are `inert` so keyboard order follows
the visible slide. A visually hidden h2 heads the carousel and slide titles
stay h3: the outline remains h1 → h2 → h3. The header regains its solid
canvas surface once the reader scrolls.

## Grid and type

Grid width is computed, not padded twice: the manifest defines inner width,
margin, gutter, and tracks at xs/md/lg/xl/2xl. The hero renders as two stacked
full-width rows — the statement row (h1, standfirst, archive stat, secondary
path) and the featured essay carousel. Recent writing is a tall-lead bento
grid: the lead essay spans eight desktop columns and two rows, two cards fill
the right column, and the bottom row tiles the remaining width with two more
cards and an "All essays" archive tile (8×2, 4+4, then 4+4+4 — no holes);
tablets show the lead full-width above paired tiles, phones stack. Editorial
cards fill their stretched grid slots (`block-size: 100%`, which resolves to
auto in non-stretched contexts). Figure slots are 6/6, author 8/4.
Topic/evidence cards are 4/4/4 on desktop,
1/1 then a full-width third card on tablet, and stacked on phones.

The corrected lg span-3 width is **216px**. Generated geometry fixtures publish
all span widths from full-precision arithmetic; rounding is for display only.

Headings scale against their slot via tier-specific `cqi`, not the viewport.
The hero statement row spans the full grid, so the h1 target is a monotonic
scale: 32px on phones, **44px at md/lg**, 52px at xl and up. Inputs remain 16px.

**Author-approved I4 correction:** h1/h2/h3 retain the supplied **24/32/34ch**
measure caps. The 45–75ch rule applies to non-heading reading roles. Contrast,
font payload, target-size, and performance thresholds were not relaxed.

## Fonts and motion

Two self-hosted roman WOFF2 files: Newsreader and Inter, weight range 400–600,
optical size pinned during subsetting. They are explicitly preloaded. Inter
provides the UI symbols absent from Newsreader; it is also Newsreader's first
bundled fallback. Existing article italics remain a separate legacy asset,
loaded only where used, and are not included in the landing roman-font budget.

Generated transitions are only opacity/transform, and only inside
`prefers-reduced-motion: no-preference`. The existing global smooth scroll was
moved into that same opt-in media query. Legacy drawer/theme/figure transitions
are not yet certified by the v4 generated-motion gate.

## Access, empty states, and honesty

- Native links, buttons, labeled controls, semantic landmarks, one h1.
- Generated interactive primitives have minimum 44px targets in both axes;
  mobile header controls were raised to 44px as well.
- Visible focus, stronger borders under `prefers-contrast: more`, system-color
  borders under forced colors, and sticky-header anchor clearance.
- Native `details`/`summary` FAQ, usable without hydration.
- Empty archives/topics/datasets/questions use explicit catalog text. Counts,
  dates, questions, and reading times come from the real archive.
- The current assistant remains browser retrieval, not a generative model.
  A click-triggered WebGPU/WASM capability probe exists, but do not claim model
  inference or sessionStorage prompt handoff exists. COOP/COEP/CORP isolation
  headers are enforced and verified on the production assistant path.
- Contact remains a real contact/issue link, not an unimplemented form endpoint.
- No `content-visibility` intrinsic heights are invented. Enable it only after
  recording actual per-tier measurements.
- Bangla catalog keys and type rules exist; translated routes/articles and
  platform/system-font glyph verification do not. Do not publish hreflang for
  translations that do not exist.

## Verification and remaining work

`npm run quality` and `npm run verify` remain mandatory. The generated manifests
are tested for references, contrast, row geometry, type coefficients, target
sizes, status completeness, deterministic output, and source/motion escapes.
SSR tests compare rendered section and slot coverage with the manifest.

See [AUDIT-v4.1.md](docs/design/AUDIT-v4.1.md) for all 23 source gates, measured
values, browser-test scope, and explicit failed/unmeasured requirements. In
particular, retaining Next.js does not make the original **50KB initial JS**
threshold pass. Do not relabel the adaptation as an Astro/zero-runtime build.


## v4.1 interaction and research UI contracts

- Derived interaction backgrounds are encoded-sRGB mixes from the palette,
  emitted as `--state-*` variables and contrast-tested in light/dark/more modes.
  Disabled controls use explicit text/background tokens, never opacity. Active
  secondary controls use ink borders because the supplied strong border fails
  3:1 on the derived active background.
- The success color is `#15541B` in light mode. Disabled text and mark colors
  are manifest-owned; all thirteen primitives are declared. New wrappers and
  styles cover fields, range, live output, prose, callout, status badge, tables
  and native dialog. Full-site instance migration and drawer behavior are not
  certified merely by these declarations.
- Subpage layout spans and placement/maxInline caps are generated contracts.
  Declaration does not mean every legacy route renders them yet.
- The strict GenUI catalog contains nine named widgets only. Whole trees,
  props, child relationships, URLs, bounds and percentages are validated before
  `generative-frame` receives a spec. No raw HTML/CSS/actions or default
  vocabulary is registered. SVG widths are numeric data attributes, not styles.
  Charts retain their table and 0–100 percentage scale (including SD zero).
- `toSpecCatalog` returns `{ catalog, components }` on the installed version.
  `withAui` is configured for backendless, narrowly-scanned generative modules;
  an unconstrained `render_spec`/HTML toolkit is deliberately not exposed.
- The assistant uses `Parts`/`AuiIf`, token classes and calm live text, with
  cumulative throttled archive quotations. No cloud sync or model exists. A
  user-triggered capability probe does not download weights or start inference.
- `/lab/genui` provides illustrative, noindex catalog fixtures. They are not
  benchmark results. Tests cover all nine widgets in three container widths.

Run `npm run audit:all` for executable evidence. It must exit nonzero while
performance, whole-tree migration or manual/unimplemented requirements remain.


The follow-up hardening centralizes response headers in `lib/security/headers.ts`: first-party resource origins, COOP/COEP/CORP isolation, and WASM compilation permission. Legacy inline script/style exceptions remain explicit and must not be described as strict CSP. `lib/assistant/model-assets.ts` implements bounded, manifest/hash-verified same-origin shard caching; it is delivery infrastructure, not a shipped model or inference engine.


All served font faces, including the 400-weight editorial italic, are now owned
by the type manifest and counted against the **single 80KB font budget**. Only
roman faces are preloaded; italic is on-demand. See
`docs/design/WORKERS-DIAGNOSIS.md` for the hidden-font correction and Worker
content/runtime checks. Do not quote the older roman-only byte count as total
font payload.

## Editorial card family

`card` includes editorial, compact, and information variants in the primitive
manifest. `EditorialCard` and `TopicCard` use generated surface styles, existing
post covers (or deterministic fallbacks), and normal-flow content that can grow
without clipping. The card overlay uses the fixed light-mode ink and paper roles
in both themes; its manifest-owned opacity is checked against the worst-case
white image. Media is decorative in these cards; the linked titles provide the
meaning. Topic links and article actions remain separate interactive elements.
The information variant keeps research status, assistant metrics and citations
on solid semantic surfaces rather than placing data over photographs. Generated
CSS is produced by `npm run design:gen`; do not edit it by hand.

The topic index uses a compact media row rather than full-height discovery
cards; highlighted homepage topics retain the tall treatment. Card image
`sizes` reflect the actual grid, and repeated archive/topic links opt out of
speculative prefetch. The homepage imports the same wipe definition registered
in the figure catalog without importing the whole catalog. The generated
selected-state rule applies only to opt-in `.r-selected` elements, never to
all legacy ARIA widgets. Production browser tests cover the article, native
checkpoint radios, code and task-list accessibility, and 200% text reflow.
