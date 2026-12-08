# Changelog

All notable post-launch changes to ResearchWithMe are recorded here. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- **Google AdSense integration (`ca-pub-3421664752658150`).** Published
  `app/ads.txt/route.ts` with the authorized seller line
  (`google.com, pub-3421664752658150, DIRECT, f08c47fec0942fa0`), declared
  `<meta name="google-adsense-account" content="ca-pub-3421664752658150">` in
  `app/layout.tsx`, and added `components/ads/AdSenseScript.tsx` to load
  `adsbygoogle.js` asynchronously on eligible public editorial routes while
  excluding `/assistant`, `/search`, `/lab/genui`, and error routes.
  `lib/security/headers.ts`, `middleware.ts`, and `next.config.ts` scope
  Google AdSense CSP origins and `Cross-Origin-Embedder-Policy: unsafe-none`
  to public routes while preserving `Cross-Origin-Embedder-Policy: require-corp`
  and `crossOriginIsolated` on `/assistant`. Updated `/privacy` and `robots.txt`
  (`Mediapartners-Google`, `AdsBot-Google`, `AdsBot-Google-Mobile`) to match.
- **3D explainer shorts embedded in all 20 covered posts.** Each post now
  carries a five-second, 1920x1080, 30 fps silent clip spliced in directly after
  its lead paragraph. Uniformity is structural, as with the covers: a frozen
  FRAME block (canvas, safe zone, plate and text grid), a frozen MOTION block
  (plate scale 1.000 to 1.022, contact shadow 0.14 to 0.10, one 30-to-105-frame
  highlight sweep, all on the site's standard easing curve), and a frozen TYPE
  block, with only the plate, headline and eyebrow varying per post. Headlines
  auto-fit rather than overflow: the column and the four-line cap are fixed and
  the size steps down, so a 99-character title still lands inside the measure.
  Total added weight 2.63 MB across all twenty clips (89-231 KB each).
  `docs/writing/3d-video-system.md` documents the template, and
  `test/explainer-shorts.test.ts` certifies clip count, MP4 brand, faststart
  ordering, weight and per-post embed placement offline.

### Changed
- **Explainer shorts extended to five scenes (32 s).** The three-scene cut is
  replaced by 960 frames per post: cover 6 s, claim 7 s, a chapter-break
  question 6 s, its answer 7 s, and the verdict 6 s. The two new scenes carry the
  post's own first FAQ pair, so the middle of the film speaks in the author's
  verification language instead of a narrator inventing stakes. Vertical rhythm
  is now a documented law rather than four independently centred blocks: named
  gap constants (`LABEL_GAP`, `KICK_GAP`, `RULE_GAP`) stack the label, kicker,
  body and rule identically across every text scene. Clips run 391–501 KB,
  9.15 MB total. The `video-extend` / RunComfy Veo 3-1 route cannot execute here
  (`model-api.runcomfy.net` returns HTTP 000, no CLI, no token), so the extension
  was executed locally and the skill's continuation-prompt rules are recorded in
  `docs/writing/3d-video-system.md` for when credentials exist.
- **Explainer shorts extended to three scenes (18 s).** The 5 s single-scene
  clips are replaced by an 18-second explainer per post: cover plus headline
  (5 s), a full-width claim card carrying the headline and the post's authored
  description (7 s), and a type-only close carrying the post's own Verdict
  paragraph, clipped at a sentence boundary (6 s). Scenes cross-dissolve on the
  contract's own 0.48 s scene-transition token. Every word on screen is lifted
  from the post — title, description, Verdict — so the pipeline cannot invent a
  claim; the three posts with 1,300–1,460-character verdicts are clipped with an
  ellipsis rather than overflowing the frame. Auto-fit is now a documented law
  (fixed measure, fixed line cap, size steps down). 244–419 KB per clip,
  6.04 MB total. Render with `npm run video:explainer`.
- **All 20 editorial covers rebuilt as a single 3D studio set.** The mixed
  treatments (clay diorama, flat line, dark engraving, still life) are replaced
  by one locked render language: a single hero object on a seamless ivory
  backdrop, three-point softbox key at 45 degrees upper-left, matte clay and
  soft-touch resin, a six-colour palette, and a 22-degree isometric camera.
  Uniformity is structural rather than hoped for — every prompt is a verbatim
  LOCK block plus a per-post SUBJECT slot plus a verbatim NEGATIVE block, all
  twenty generated from one source file, so the blocks cannot drift. The three
  previously near-black covers (heart-net, grape-berry, walnut) move onto the
  same ivory ground as the rest. Largest cover 80.0 KB, all 1200×675 WebP, 20
  distinct hashes. `docs/writing/3d-cover-system.md` documents the reusable
  template, the advanced techniques and all 20 subject slots.

### Fixed
- **Production outage (2026-12-04): the live site served a full-screen error
  boundary instead of the app.** The Cloudflare dashboard build bundles the
  committed CSP manifest, but that table is cut from one build shape on one
  path — webpack module ids move with the checkout, and the OpenNext inner
  build emits HTML that differs from a plain `next build`. The served policy
  therefore blocked the inline boot scripts (theme + flight), hydration
  crashed, and `error.tsx` covered the whole frontend. CI stayed green only
  because it rebuilds twice (`build → csp:gen → build`); the dashboard
  cannot. The Worker build now heals itself: `scripts/build-next-or-worker.mjs`
  regenerates the manifest from its own emitted HTML after the OpenNext build
  and rebuilds once when it changed, on both the `WORKERS_CI` and the new
  `--worker` (`npm run build:worker`) entry points. Verified against workerd
  with a single dashboard-shaped build: `npm run test:worker` 59/59 (the CSP
  boot-script specs fail loudly on the old shape), `/` renders header + hero +
  hydration with zero CSP violations, and the standalone/CI flows are
  unchanged.
- **CI: the `PR title` check runs again.** Since 2026-12-02 GitHub blocks
  `pull_request_target` by default on public repositories unless a repository
  Actions policy explicitly allows the event, so every run since then ended in
  `startup_failure` with zero jobs and no logs (the `pull_request`-triggered
  `quality.yml` was unaffected). The check now triggers on `pull_request`: all
  it does is read the PR title (`permissions: pull-requests: read`, no
  checkout), so nothing is lost, and workflow changes are testable on the PR
  that makes them. The action is additionally pinned to its full commit SHA
  `66e7292` (what `v6` resolves to), matching the repo-wide convention
  (PRs #54, #55).

### Changed
- **All 20 editorial covers regenerated to match each post's existing
  subject.** Each prompt was written by reading the deployed WebP first, so
  the artwork keeps its original subject rather than converging on one house
  style; the set still reads as four treatments (clay diorama, flat line,
  dark engraving, photoreal still life). Every cover remains 1200×675 WebP
  under 150 KB (largest 142.3 KB). The seven covers that were hand-drawn
  vectors now ship as rendered illustrations; their SVG sources are retained
  in `docs/writing/covers/` as design reference. `publication-manifest.json`
  records the refreshed byte counts, and `docs/writing/cover-prompts.md` now
  holds the per-post prompt so the set can be reproduced without the original
  conversation.

### Added
- **Two precision-agriculture source reviews.** Both follow the technical
  deep-dive template with an evidence-boundary callout, quick-spec, claim
  ledger, proposed (unexecuted) reproduction playbook, audit checklist and
  verdict, and each ships a generated 1200×675 WebP editorial cover.
  - **"Grape Berry Temperature Forecasting: What an Attention-LSTM Actually
    Delivers"** (`/blog/grape-berry-temperature-forecasting-fam-lstm`) — Gorthi
    et al., *Computers and Electronics in Agriculture* 258(B), Art. 112603
    (2026, open access CC BY 4.0). Full text inspected; the MIT-licensed code
    repository was source-inspected at `1b712f2`, including the two evaluation
    gaps (no Diebold–Mariano implementation, an unguarded MAPE divisor).
  - **"Selective Walnut Vibration Harvesting: Reading a Stress-Based Screening
    Model"** (`/blog/selective-walnut-vibration-harvesting-coupling-model`) —
    Jia et al., same journal, Art. 112612 (2026), paywalled: only the
    abstract, highlights, introduction, snippets and references were available,
    and the article says so up front rather than implying a full-text review.
  The `revision-manifest.json` editorial inventory, the content snapshot and
  the CSP manifest are extended accordingly; `npm run verify` and the full
  suite are green.
- **Workers observability completed in `wrangler.jsonc`.** Persisted
  100%-sampled invocation logs were already on; traces and real-time issue
  detection are now enabled alongside them, with an explicit
  `redact_query_string: false` (query strings stay in logs for cache-miss
  diagnosis). The docs name the last block `issue_detection`; this wrangler's
  schema calls it `issues`.
- **New essay: "HEART-Net: Architecture, Benchmarks, and What a 0.35 MB
  Cattle-Weighing Model Actually Proves"**
  (`/blog/heart-net-architecture-benchmarks-edge-evidence`), a source-reviewed
  deep dive on Shuvo et al., *Smart Agricultural Technology* Vol. 15, Art.
  102587 (Dec 2026, open access CC BY-NC 4.0). Follows the technical
  deep-dive template: answer-first lead with an author disclosure, evidence
  boundary callout, quick-spec, architecture walkthrough (MLFA, inverted
  residual blocks, spatial attention, AdaptiveFusion, variance-driven trust
  gate), data/splits, a claims table labelling every figure **reported** by
  the paper, the offline-PWA deployment chain, a proposed (unexecuted)
  reproduction playbook, audit checklist, verdict, references, and BibTeX.
  Ships with a generated 1200×675 WebP editorial cover; the content snapshot
  and the editorial manifest inventory are extended accordingly, and the CSP
  manifest is regenerated (67 routes) so the new prerendered route serves
  hydration-clean — verified in the production runtime with zero CSP
  violations. Published with explicit author approval.
- The `videos/` pipeline the token build always promised (build.mjs §44):
  `videos/shared/reme-tokens.mjs` bridges the generated video contract
  (`tokens.video.json`) to Remotion, and the first composition —
  `citation-end-card`, 1920×1080 at the standard 30 fps for the contract's
  5-second scene — reads every color, font, and timing from it. Remotion
  4.0.548 (the remotion-render skill's version) joins devDependencies with
  `video:compositions` / `video:bundle` / `video:render` / `video:still`
  scripts. `test/video-compositions.test.ts` certifies the composition
  offline (no browser): token-derived fps/frame/duration, JSON-serializable
  props, and anti-drift assertions against `lib/site.ts`. The MDX `Video`
  component now takes intrinsic dimensions (defaulting to the contract's
  landscape-HD frame) so the player reserves space like `Figure` does.
  Rendering itself is not certified in the CI sandbox — Remotion's bundled
  browser downloads from `remotion.media`, which the network policy resets —
  so the audit (docs/design/REMOTION-AUDIT.md) lists the exact owner steps
  for a networked machine. `out/**` is now ESLint-ignored (generated bundles).
- AdSense audit findings (docs/design/ADS-AUDIT.md, post-fix verification
  section): `/privacy` now carries an "If this site serves advertising"
  disclosure — Google/partner cookies and web beacons (including DoubleClick),
  IP-address handling, no PII in ad requests, the EEA/UK consent-platform
  commitment, opt-out links, and the ads.txt commitment — and every
  present-tense "no cookies / no advertising" claim is scoped to today. The
  essay formerly titled with an unfinished-work marker phrase is retitled
  "Tooling notes for a research kit" with its slug renamed and permanent
  `/post/` + `/blog/` redirects added; the completeness gate's strong marker
  is gone (gate now 5/5 PASS, zero WARN). OG images no longer paint their
  root text color with the canvas token — the headline and wordmark were
  invisible against the background — they use `text-primary` now.
- The CSP hash manifest is no longer verified byte-exactly as a CI gate:
  webpack module ids are path-dependent, so a fresh CI build's RSC flight
  scripts hash differently than the committed manifest and every CSP check
  failed on every push. CI now regenerates the manifest from its own build
  and rebuilds once so the middleware bundles it (build → `csp:gen` → build;
  verified end to end in a fresh directory: `test:production` EXIT=0).
  `csp:verify` remains a local staleness check; the runtime certification is
  the production smoke's served-page-vs-served-policy check plus the
  CSP_RUNTIME_HASHES superset validation.
- The strict CSP now holds on the OpenNext/workerd runtime, not just the
  standalone server. The Worker bundle re-serializes the theme boot script
  through `Function.prototype.toString` (the standalone bundle keeps the
  `lib/theme` literal intact), so the request-time digest blocked it on every
  dynamic route; the digest now comes from the committed `CSP_RUNTIME_HASHES`
  table generated from the emitted HTML, and per-route hash coverage is bounded
  so the header stays under the 16 KB limit some runtimes enforce.
  `npm run verify:worker` passes end to end. See AGENTS.md §21.1.
- UI/UX audit against the `ui-ux-pro-max` skill's 141-rule web contract
  (docs/design/UIUX-AUDIT.md). Primary navigation now marks the current
  destination: header pills, the search icon, and mobile drawer rows carry
  `aria-current="page"` plus their own styling (drawer adds a shape dot so the
  state never rides on hue alone), driven by a shared `isCurrentPath()` that
  lights nested routes without matching bare prefixes. Touch controls gained
  press feedback (opacity-only `:active` dim — no layout shift) and
  `touch-action: manipulation`; `viewport-fit=cover` routes now respect
  `env(safe-area-inset-*)` on the sticky header, skip link, and drawer, with
  `.reme-page` routes exempt from double-insetting. The `/assistant` capability
  probe is disabled while running (`aria-busy`, design-system disabled state).
  Three new contract tests pin all of it (suite now 455); every other audited
  rule verified sound, with accepted observations recorded in the report.

### Added
- Full-site CLS certification (`test/browser/reme-v4-cls.spec.ts`): the
  buffered `layout-shift` observer measures every route template at 390px plus
  an actual assistant streaming interaction — all <0.05 (worst 0.0027).
- Device-surface certification (`test/browser/reme-v4-device.spec.ts`): zero
  horizontal overflow at 320–1920px across all eight templates, a 400%-zoom
  equivalent (320px @ 4× DSF), Bangla system-font rendering, and reduced-motion
  containment. The brief's manual device matrix stays manual.
- `npm run lighthouse:gate` (`scripts/design/lighthouse-gate.mjs`): five-run
  mobile 4G Lighthouse measurement with the brief's Gate 2 criteria enforced on
  the median (Performance ≥95; Accessibility/Best Practices/SEO =100). Wired
  into `audit:all` when `LIGHTHOUSE_CHROMIUM_PATH` is set; never fabricates a
  score. Sandbox medians: 100/100/100/100.
- The payload gate (`npm run design:payload`) now attributes initial JS between
  the framework baseline (react-dom + Next app runtime, 100,773 gzip bytes) and
  application code (24,038), enforces a 140KB regression ceiling and a 110KB
  framework-baseline ceiling, and measures the lazy-lab budget as the largest
  single route chunk (10,500 ≤ 15,000). The 50KB brief budget is reported as
  `briefBudgetMet: false` — never claimed met — because the framework runtime
  alone exceeds it. See AGENTS.md §21.4.

### Changed
- The `reme.` wordmark lockup is now split-colored everywhere it renders: "re" and the
  period carry the brand accent (light `#C93D0C`, dark `#FF3B30` — the contrast-safe
  brightened shade), "me" carries the ink colour (near-black in light, near-white in
  dark), matching the owner's brand spec. The header, drawer, and footer already did
  this through `BrandLogo`; the two OpenGraph images rendered the wordmark in a single
  ink colour and now use the same split (verified in the emitted PNGs).
- The brand primary is the favicon's deep tomato (`#C93D0C`) in both themes; yellow is retired from
  the palette entirely. Primary filled controls (buttons, skip link, range accent, `bg-brand`) were
  the v4 "urban neon" max-contrast fills — ink in light, yellow in dark — chosen because tomato red
  cannot host the system's 7:1 label text; they now carry the favicon tomato with a paper label at
  4.5:1 (WCAG AA), the same standard as the legacy 2026-11-25 tomato palette and
  `tokens:check`. The v4 contrast floor for declared text pairs drops from 7:1 to AA 4.5:1, and
  transient primary hover/active state fills are gated at the 3:1 UI threshold (base surfaces keep
  7:1). Dark-theme accent roles that were yellow split by gate: text-bearing roles (knowledge
  evidence/discussion, emerging badge) take tomato `#FF3B30` or orange `#FF9F0A` to clear 4.5:1 on
  the ink canvas; icon/accent roles (trust verified/peer-reviewed/uncertain, provenance
  cited/inferred, workflow synthesized/published, collaboration consensus, citation
  article/preprint/software, chart series 3/7, graph evidence/discussion/supports) take the deep
  tomato `#C93D0C`. Code-panel string/attr tokens (pinned dark in both themes) move yellow → orange
  `#FF9F0A` (8.3:1). Dark `text-inverse` is remapped to ink so it keeps contrast on the paper
  inverse surface now that `text-on-primary` is paper in both themes. Brand-colored text gets its
  own `brand.text` role — light keeps the deep tomato (4.5:1 on paper), dark switches to tomato
  `#FF3B30` (4.8:1 on the ink canvas) — because the deep tomato is AA-legible only as a fill
  carrying a paper label; every brand-colored text utility (`text-brand`, `text-primary`) moves to
  the new `text-brand-text` class (links, author links, eyebrows, icons, interactive-figure text),
  gated by `tokens:check`. Small decorative icons that carry no information (`aria-hidden`
  ornaments in figure chrome) drop to muted/foreground ink instead, and the two filled tomato
  buttons no longer darken on hover (3.7:1 label on the hover fill fails AA). The brand-tinted
  metadata chips in the Prithvi explorer, FAQ numbers, and the archive "Clear filters" hover
  become neutral surface chips with ink-secondary text — brand text on a 10% tomato wash only
  reaches 3.9:1 (light) / 4.5:1 (dark) on card, below the AA text gate. Regenerated:
  `src/generated/*`, `docs/design/*.generated.md`, `tokens/generated/*`.
- The homepage "Recent writing" bento is now a tall-lead mosaic: the lead essay spans eight desktop
  columns and two rows (the layout manifest gains an optional per-tier `rows` field, emitted as
  `grid-row: span`), two cards fill the right column, and the bottom row tiles the remaining width
  with two more cards and the "All essays" archive tile — five essays shown in total. Tablets show
  the lead full-width above paired tiles; phones stack. Editorial cards now fill their stretched
  grid slots (`block-size: 100%`, resolving to auto in non-stretched contexts), and the no-JS
  landing check waits for `domcontentloaded` rather than the `load` event, which a stalled image
  request can delay indefinitely.
- The homepage "Recent writing" section is a responsive bento grid of editorial cards: the lead
  essay spans eight desktop columns beside one card, then three equal cards and a new "All essays"
  archive tile (the generated `r-card` default variant with the `r-topic` link treatment) tile the
  grid exactly — 8+4 then 4+4+4 with no holes. Tablets show the lead full-width above paired tiles;
  phones stack. Four essays are shown (as before, the featured essay stays in the hero); image
  `sizes` were recomputed for the new spans (`HOME_LEAD_SIZES`, `HOME_BENTO_SIZES`), the
  `writing.list` slot retired, and the manifest rows/documention/fixtures regenerated.
- Editorial cards no longer render the standfirst description: the overlay keeps the mono meta line,
  serif linked title, optional topics, and the "Read article" action (topic cards unchanged). The
  unused `.r-editorial-description` rule is removed from the generated surfaces, and the image
  sizing spec now measures the compact topic selection in an isolated context — the cover file is
  shared with the archive grid, so a warm HTTP cache kept a larger already-fetched candidate and
  made the old in-page check race-prone.
- The homepage hero is one full-bleed banner, per the author's reference: featured essay covers
  rotate as the section's background images beneath a transparent header (solid again on scroll),
  pulled up behind it by the generated `.r-hero-banner` margin. The visible overlay carries only
  the active essay's serif title and its white pill "Read study" CTA on a pinned-dark `code-panel`
  base with washes; the page's h1 statement is visually hidden inside the banner (outline, one-h1
  contract, and SEO copy intact), and the archive stat line and secondary review path are omitted
  on this surface. Featured essays come first, the newest archive fills the rest. The carousel is
  native scroll-snap (no carousel library); the overlay layer is pointer-transparent except its
  interactive elements so swipes reach the background track. Autoplay pauses on hover, focus,
  hidden tabs, and any manual interaction, is toggled by a small Pause/Play control, and is
  disabled under `prefers-reduced-motion`; the story progress segments and the toggle sit below
  the banner, right-aligned and deliberately small (24px targets, an author-approved exception to
  the 44px rule), inactive slides are `inert`, and slide changes are announced through a polite
  live region once autoplay is off. The no-JS header rule moves from `position: static` to
  `relative` (the banner now extends behind the header, and a static header ignores `z-index`, so
  the noscript nav would be unclickable), and slide text gains `overflow-wrap: break-word` so long
  essay words cannot push the page past 320px at 200% text size.
- Manifest changes behind it: `hero.text`/`hero.visual` now span the full grid at every tier with
  stacked rows, the hero h1 scale is monotonic (32 → 44 → 44 → 52 → 52, replacing the approved 41px
  lg dip that existed only because the old 5/7 text column narrowed), and the visual slot's
  primitive is now `card`. `EditorialCard` gains an optional `titleAs` prop; hero slide titles stay
  h3 under a visually hidden carousel h2, so the outline remains h1 → h2 → h3 and long essay titles
  never fight the browser suite's three-line h2 wrap cap at phone widths. DESIGN.md records the
  author-approved overlay exception for the hero slides. Generated surfaces regenerated; no
  hand-edited outputs.
- The mobile drawer's header now carries the "reme." wordmark instead of the word "Menu"; items are
  grouped under mono captions (Archive / Interactive / Elsewhere / Appearance) with the figure lab
  added, and the theme row is the generative theme switch — a segmented system/light/dark control
  (`show_theme_switch` in the figure registry) whose desktop-header and assistant-thread renderings
  are the same component bound to the same site state. `ThemeMenu` retired.
- The homepage gains four sections: Recently revised (essays with real `updated` dates), a live
  figure-lab spotlight (the registry's `WipeCompare` rendered in place, linking to `/lab`), an
  assistant teaser whose sample prompts derive from the archive (`suggestPrompts`, never hardcoded),
  and a "How this site is made" colophon strip. All sections are server-rendered and crawlable.

### Added
- Third integration batch, completing the per-post figure floor across all 19 posts: the
  public-reading notes essay (note-pipeline flow diagram, practice pathway with drafts-abandoned
  cost, named-costs switches, quiz), the repository-reading method (signals matrix, repo-as-structure
  org chart, request-trace flow diagram, quiz), the benchmark reproduction (measurement matrix with
  the real warm/cold numbers, three-fork gap pathway, reporting-checklist switches, quiz), and the
  tooling draft (tool list stack, workflow flow diagram, draft-as-structure org chart, quiz).
- The diagram family of generative-UI components: `FlowDiagram` (stepped block/flow-chart trace
  over a typed node graph), `OrgChart` (expand/collapse hierarchical tree with live leaf counts), and
  `PathwayMap` (sequential forks whose choices accumulate a route cost) — logic in
  `lib/figures/{flow,tree,pathway}.ts`, fixtures for `/lab`, three registry archetypes
  (`flow-diagram-trace`, `tree-expand-org`, `route-choice-pathway`), and the lab page budget still
  green.
- Second integration batch: five more posts at ≥4 distinct archetypes each, all data essay-derived —
  Apache Superset (platform org chart, asset matrix, platform-owner switches, quiz), OWASP WSTG
  (testing pathway, practice/inference matrix, report anatomy atlas, quiz), Perspective API (mode
  matrix, boundary pathway, placement switches, quiz), RustDesk (connection flow diagram, boundary
  matrix, audit switches, quiz), and the GTA VI emulator claim (inspected-file matrix, claim anatomy
  atlas, verification pathway, quiz).
- Every GitHub repo teardown retitled and re-slugged around call-to-action phrasing
  (e.g. `apache-airflow-review-should-you-use-it`, `rustdesk-review-before-you-deploy`); MDX
  frontmatter, evidence directories, post modules, figure bindings, and registry posts lists all
  follow the new slugs.
- The per-post figure contract: every adopting post carries **≥4 distinct interaction archetypes**,
  enforced by `test/post-figures.test.ts` (manifest ↔ registry ↔ MDX-body agreement, posts derived
  from the registry — no hand list). First batch integrated with real, essay-derived data: the Airflow
  teardown (component layer stack, evidence-ledger matrix, pilot-checklist switches, review quiz), the
  Svelte teardown (compiler-pipeline stack, reactivity-boundary matrix, decision-checkpoint switches,
  reactivity quiz), the p-value essay (misreadings matrix, model-assumption switches, results-paragraph
  anatomy atlas, reading quiz), and the welcome post (page-anatomy atlas, §9 gates matrix, page-weight
  budget split with real caps, how-the-site-works quiz). Three new library archetypes built for these
  data shapes: `LayerStack` (accordion-layer-stack), `BudgetSplit` (partition-drag-allocation), and
  `MetricMatrix` (column-sort-matrix). Data modules live in `lib/post/<slug>.ts`; thin bindings in
  `components/post/*-figures.tsx`; the post-layout template gained genre layouts (teardown / methods /
  meta) and a do-not-force-fit list.
- Batch two — five more teardowns bound to their reviewed facts: **n8n** (concerns matrix, workflow-run
  anatomy pins, adoption switches, retry/licence quiz), **NATS Server** (JetStream layer stack, server
  source-map matrix, delivery-guarantee switches, reliability quiz), **Polars** (decision matrix with
  the unmeasured column, lazy-query anatomy pins, plan-confidence switches, adjective quiz), **PostHog**
  (hobby Compose stack, decision matrix, parity switches, parity quiz), and **Plane** (Compose layer
  stack, acceptance-criteria matrix, migration switches, migration quiz). Nine posts now carry ≥4
  unique generative-UI figures each.
- The interactive-figure library and its constitution. `components/library/`
  holds seven reusable, data-driven learning figures — `WipeCompare`
  (drag-wipe comparison), `TradeoffPad` (2-D parameter drag with budget
  shading), `RacePlayback` (transport replay with live ranks), `LensPeek`
  (hover lens swapping the layer under it), `HotspotAtlas` (pinned annotations
  with keyboard tour), `AssumptionSwitches` (toggle assumptions, outcomes
  re-derive), and `SelfCheckQuiz` (answer-reveal self-check) — each with a
  declared interaction archetype, a fixture, and pure logic in `lib/figures/`
  under unit test. `lib/figures/registry.ts` is the single source of truth: the
  MDX component map, the assistant's generative `tools.by_name`, and figure
  routing all derive from it, so every figure (library and adopted) is
  maintained as generative UI by construction. `FIGURE_CONSTITUTION.md` fixes
  the twelve rules agents follow, enforced by `test/figure-constitution.test.ts`;
  two templates (`GENERATIVE_FIGURE_TEMPLATE`, `GENERATIVE_POST_LAYOUT`) and
  `npm run figures:new` scaffold the next figure and the next figure-bearing
  essay. `/lab` renders the whole registry live and is the pre-adoption proving
  ground. The Prithvi post remains the scoped prototype; its components stay
  post-local and are registered as adopted (result charts flagged legacy).
- Three interactive figures in the Prithvi-EO-2.0 essay, each with a distinct interaction pattern and
  each also wired as generative UI in `/assistant` (a routed tool call renders the same component in
  the thread): `MaskedPatchReconstructor` (ratio slider 0–90% → staggered un-mask reveal of the 6×10
  patch grid, deterministic via a seeded PRNG, with the 4×60=240-token readout), `SeasonScrubber`
  (a 12-month range input interpolating an illustrated NDVI field between five sampled keyframes,
  pretraining months Apr/Jun/Sep/Nov highlighted), and `CheckpointLadder` (listbox pill picker →
  animated width/left marker with payload cards for parameters, metadata training, and pretraining
  GPU cost). Facts live in the pure module `lib/post/prithvi.ts` (13 unit tests); figure routing in
  `lib/assistant/retrieval.ts` (5 tests). `AGENTS.md` §12 and §18.10 record the standing rule:
  every interactive post figure must server-render its initial state and must be maintained as
  generative UI, via `MessagePrimitive.Content components={{ tools: { by_name } }}` — the
  `makeAssistantToolUI` escape hatch is deprecated in assistant-ui 0.15.x.
- The dispatch service: `POST /api/dispatch` is the site's only write interface — an
  agent or client sends `email` + `message` and the handler validates, rate-limits,
  and forwards to the operator's delivery webhook (`DISPATCH_WEBHOOK_URL`). It is a
  service, not a mailbox: nothing is stored or logged, a filled honeypot answers 202
  but delivers nothing, unconfigured deployments answer 503 `dispatch_not_configured`
  instead of pretending to deliver, and rate limiting is two-tiered — a Cloudflare
  edge rule (5 POSTs / 10 min / client IP, zone configuration) plus an in-isolate
  fixed-window limiter keyed by a daily-salted SHA-256 hash, so no raw IP is
  persisted (`lib/dispatch/`). The endpoint is catalogued in the RFC 9727
  api-catalog (fifth entry with a `dispatch.json` OpenAPI spec), llms.txt, the agent
  card, and a GET contract document; `npm run test:production` exercises contract,
  validation, honeypot, delivery, and the 429 burst end to end. The contact page is
  deliberately unchanged — it still links GitHub issues and the private security
  advisory, and the "no contact form" copy remains true. See `AGENTS.md` §21.3.
- Strict Content-Security-Policy for scripts (v4.1 audit item 3): every HTML
  route now gets a per-request nonce policy from `middleware.ts` — forwarded on
  the request headers, which is where Next's render layer reads it — with
  `'self'`, `'wasm-unsafe-eval'`, and build-time SHA-256 hashes for the
  prerendered pages' cached inline scripts (theme boot + RSC flight), and no
  `'unsafe-inline'`, no `'unsafe-eval'`, no `'strict-dynamic'`. Non-HTML
  machine routes get `script-src 'none'`. The prerendered hashes live in the
  committed generated manifest `lib/security/csp-manifest.generated.ts`
  (`npm run csp:gen` / `csp:verify`; CI verifies it after the build), and
  `generateBuildId` is pinned so the manifest stays byte-stable across
  rebuilds. The source mix is empirical: current Chromium does not sanction
  external `<script src>` tags by hash, and `strict-dynamic` would make it
  ignore `'self'` — both measured before the policy was fixed. Certification
  is three-layered: unit tests, the production smoke re-checking every served
  page against its served policy, and `test/browser/reme-v4-csp.spec.ts`
  asserting zero CSP violations plus executed boot scripts on static, dynamic
  and 404 routes. Inline *styles* keep `style-src 'unsafe-inline'` until the
  whole-site token migration retires them. See `AGENTS.md` §21.1.

### Changed
- Article hero made minimalist: title and one byline row (`By <author> · date · updated · reading
  time`) sit above the cover image; the dense furniture moved to more relevant places —
  `PostHeroBanner` retired in favour of `PostCover` (`hero` style → 21/9 frame), tag chips live at
  the article's end, the author card became the byline link, the description stays in metadata/JSON-LD,
  and the abstract-artwork cover no longer repeats the title.
- "reme." wordmark recoloured ("re" and "." in brand accent, "me" in ink — gradient rejected per the
  no-gradient-text rule) and bumped one size step; mobile search and menu icons are bare (no
  border/circle chrome).
- Mobile header carries only search and the menu trigger; theme and RSS moved into the drawer. The
  trigger icon is now Material Symbols' `view_cozy` (inline SVG, Apache-2.0) with a 90°-per-click
  rotation on the emphasize easing, `motion-reduce` safe. DESIGN.md's mobile-drawer section records it.

### Added
- `/assistant` thread sync to the author's Assistant Cloud project (assistant-ui's hosted backend,
  `proj_0k1j9pkb7977`). The publishable frontend URL lives in `NEXT_PUBLIC_ASSISTANT_BASE_URL`;
  the browser holds an anonymous, account-less identity (localStorage refresh token, 30 days) and
  threads, titles, and run reports persist for the author's dashboard. The model stays local —
  answers still come from the build-time index. Unset, the thread stays in-memory. `AGENTS.md`
  §15.8 and §18 record the decision; the assistant page and the privacy policy disclose it.
- `.mcp.json` with eight MCP servers (shadcn, GitHub, Figma, fetch, sequential thinking, DeepWiki,
  Brave search, Firecrawl), environment-variable placeholders only, plus `.agents/mcp/README.md` for
  the per-server instructions and `npm run check:mcp` to spawn each stdio server and handshake with it
  (verified here: shadcn 7 tools, sequential thinking 1, Firecrawl 28 keyless; Brave needs a key,
  remote servers need a login).
- `AGENTS.md` §17 states the MCP contract (untrusted output, no credentials, nothing publishes, local
  authority wins), and `test/mcp-config.test.ts` enforces the trio of config + contract + manual so a
  server cannot be added without documentation.

### Changed
- Search no longer inlines every essay's body into `/search`. Titles, descriptions, and tags stay in the
  page (so `?q=` is still server-rendered); full text moves to the static, `noindex`, cacheable
  `/search-index.json`, fetched when a reader focuses or types in the field. Index building and
  ranking live in `lib/search.ts` and are covered by `test/search.test.ts`.

### Added
- `predeploy` now refuses a `NEXT_PUBLIC_SITE_URL` whose host is not one of the Worker's routes in
  `wrangler.jsonc` (override with `ALLOW_FOREIGN_DOMAIN_DEPLOY=1`).
- CI asserts the served headers (crawl signal, HTML cache policy, HSTS) and the `/search-index.json`
  artifact, not only page bodies.

## [1.2.0] — 2026-11-24

Follow-up to the SEO audit: trust pages, copy fixes, caching, and the first paper review.

### Added
- `/contact` — the real channels (repository issues, GitHub profile, private security advisory) and what
  happens to a message. No form, because there is nothing to store it in.
- `/privacy` — no accounts, analytics, cookies, or third-party scripts; the one theme preference in
  `localStorage`; what Cloudflare necessarily logs at the edge. Linked from the footer and sitemap.
- First research-essay review: *Prithvi-EO-2.0: what the model adds, and what it hides* — 3D and
  metadata embeddings, the GEO-Bench claim, a metadata ablation plan, and the fine-tuning path.

### Changed
- Titles: the `| ResearchWithMe` suffix is dropped when a title already names the site or would exceed
  ~60 characters. Archive page renamed to "Essays on research and reproducible code".
- Meta descriptions rewritten to 150–160 characters on `/blog`, `/tags`, `/tags/[tag]`, `/search`,
  `/about`, `/contact`, `/privacy`, and both posts.
- Home page H1 now shares its query language with the title: "Research papers and open code, reviewed
  in public."
- Cache policy in `next.config.ts`: HTML `max-age=0, s-maxage=31536000, stale-while-revalidate=86400`;
  feeds and machine artifacts one hour; `/_next/static` immutable.
- `security.txt` and the contact page read their channels from `CONTACT` in `lib/site.ts`.

## [1.1.0] — 2026-11-24

The site adopts [`AGENTS.md`](./AGENTS.md) as an engineering contract: crawlable, parseable, citable,
operable. The rules are asserted against the built output by `npm run check:site`.

### Added
- `/blog` as the article tree, with one-hop permanent redirects from `/posts` and `/posts/:slug`.
- Machine-readable surface: `/feed.json` (JSON Feed 1.1), `/llms.txt`, `/.well-known/security.txt`,
  `/blog/<slug>/markdown`, and `/errors/<status>` (RFC 9457 `application/problem+json` or markdown,
  honoring `Accept`, with `retryable` and `Retry-After` only on 429/503).
- JSON-LD `@id` graph: one `Person` (`/about#person`), one `WebSite`, `BlogPosting` per article with
  `wordCount` and a real `dateModified`, `BreadcrumbList`, `ProfilePage`, `CollectionPage` + `ItemList`,
  and `FAQPage` only where a FAQ is visible.
- `faq:` frontmatter, rendered on the page and mirrored into structured data.
- Visible breadcrumbs (`components/seo/Breadcrumbs.tsx`) built from the same array as their JSON-LD.
- `/search` renders results server-side for `?q=` and is hydrated afterwards, so search works without
  JavaScript.
- Per-crawler `robots.txt` groups (Googlebot, Bingbot, DuckDuckBot, Applebot, OAI-SearchBot, GPTBot,
  ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended) and a `Content-Signal` header that matches
  them.
- `npm run check:site` and `npm run verify`, wired into CI after the production build: headings,
  canonicals, unique metadata, JSON-LD, image dimensions, sitemap/page parity, orphans, feeds,
  artifacts, JS/CSS/font budgets.

### Changed
- Sitemap excludes tag archives with fewer than three posts and every `noindex` route; `lastmod` is the
  post's real revision date instead of the build date.
- Articles advertise `<link rel="alternate" type="text/markdown">`, and the shared metadata builder gives
  every page a 1200×630 card.
- Removed `meta keywords` and the `%s | reme` title template; titles now end in the full site name.
- Search is a `<form method="get" action="/search">`, so it submits without JavaScript.
- Typography is a single downloaded family (Plus Jakarta Sans); Inter and Newsreader are gone, and mono
  text uses the system stack.
- Article HTML ships with no animation runtime: the preloader, GSAP/Lenis smooth scroll, `motion`, and
  the route-transition wrapper were removed. `ReadingProgress` is a dependency-free scroll listener.

### Removed
- Dependencies `motion`, `gsap`, and `lenis`, along with `components/motion`, `components/preloader`, and
  `lib/motion`.
- `public/.well-known/security.txt` as a static file (now generated from `SITE.url`).

## [1.0.0] — 2026-11-24

The multi-author publishing platform becomes a single-author MDX blog. Git is the CMS.

### Added
- MDX content pipeline: `content/posts/*.mdx` is read from disk, validated with Zod
  (`lib/content/schema.ts`), and rendered with `next-mdx-remote` and the site's
  remark/rehype plugins. Frontmatter errors fail the build with the file name and field.
- Routes: `/` (lead essay, latest writing, topics), `/posts` (archive by year), `/posts/[slug]`,
  `/tags`, `/tags/[tag]`, `/search`, `/about`.
- Per-post table of contents generated from the MDX source, with scroll-spy highlighting, and a
  citation box with one-click copy.
- MDX components available without imports: `Callout`, `Figure`, `Video`, `KeyTakeaways`,
  `Sidenote`, plus a code block with syntax highlighting and a copy control.
- Build-time static generation for posts, tags, RSS, sitemap, and 1200×630 social cards.
- Client-side search over a generated index (Fuse.js), with `?q=` support and no network calls.
- `npm run new -- "Title"` scaffolds a dated draft post.
- Vitest suites for frontmatter validation, the loader (drafts, sorting, duplicate slugs, alt text),
  TOC extraction, and MDX compilation of every post in the repository.

### Changed
- The site is statically generated: post pages use `generateStaticParams` with
  `dynamicParams = false`, so unknown slugs are real 404s.
- `outputFileTracingIncludes` carries `content/` into the standalone/OpenNext bundle.
- The deploy guard now checks only the canonical origin (`NEXT_PUBLIC_SITE_URL`) instead of Supabase
  credentials.
- README, PRODUCT.md, DESIGN.md, and CLAUDE.md now describe the single-author site.
- Old URLs redirect: `/post/:slug` → `/posts/:slug`, `/feed` → `/posts`, `/category/:slug` → `/tags`,
  `/authors` and `/author/:id` → `/about`.

### Removed
- Supabase: auth, database adapters, RLS migrations, storage, realtime, and all `NEXT_PUBLIC_SUPABASE_*`
  configuration.
- The editorial studio (`/dashboard`, `/write`, `/editor`), the writers directory, editorial board,
  applications, and contribution flows.
- Research-network surfaces (claims, evidence, sources, graph, projects, workspaces, reviews, tools,
  assistant, citations), their API routes, libraries, and tests.
- Transactional email, LinkedIn automation, the assistant/outbox Workers, API discovery documents
  (OpenAPI, MCP, A2A, OAuth metadata), WebMCP, Web Bot Auth, and the markdown-negotiation middleware.
- Dependency pruning: 355 packages removed, including Supabase, Plate, React Email, Resend, Gemini,
  Recharts, Lottie, and Playwright.

### Migrated
- Twelve repository-teardown drafts from `docs/articles/` were moved into `content/posts/` with
  frontmatter derived from their headers. They remain `draft: true` until their status is reviewed.

## [Unreleased]

### Changed
- Resolved the three UI/UX-audit decisions (2026-11-25): kickers above headings are gone — the
  homepage hero eyebrow and the two section labels were deleted (headings carry their own weight;
  the essay count lives in the hero's stat block), and the lab's metadata chips moved below each
  figure heading. The code-panel syntax palette is tokenized: ten `code-*` tokens in both semantic
  sets (pinned dark by design), CI-gated for contrast in `tokens:check`, with the blue syntax hues
  replaced by teal/light-violet and the comment hue warmed — no blue anywhere in the UI. And
  `check:site` now asserts a `/lab` page-specific JS budget (≤ 80 KB gz) beside the article's,
  so the figure library cannot grow unnoticed.

### Added
- The `impeccable` design-review skill (pbakaus/impeccable v4.11.0, verbatim) installed into
  `.agents/skills/`, and the audit it produced: `UIUX-AUDIT.md` grades the frontend 17/20 (Good) —
  implementation integrity passes on the registry-derivation discipline, and it drove three fixes
  shipped in the same commit: `touch-action` on the drag surfaces (`WipeCompare`, `TradeoffPad`,
  `LensPeek` — pointer drags no longer lose to page scroll on touch) and removal of a dead
  acknowledge transition in the compact theme switch. Author decisions queued: the kicker/eyebrow
  pattern (the site's own DESIGN.md bans it; homepage sections and the hero eyebrow trip it), the
  pinned code-panel syntax palette, and a `/lab` JS budget gate.
- Honest engagement layer for writers. A profile-strength meter (`components/engagement/
  ProfileStrength.tsx`) shows on `/dashboard/access` and on the empty-draft state of
  `/dashboard/(studio)/writing`, computed from real signals (email confirmed, identity linked,
  application approved, first draft saved, first submission, first article published) with
  unit-tested weights; at 100 it says "You're publishable" instead of asking for more.
  `ReadingStreak` and `GoalRing` are built and tested but deliberately unmounted — no
  reading-events source or goal exists to feed them.
- Mobile bottom navigation gains an optional `newInLibrary` badge on the Library tab. It renders
  only when handed a real count of 1 or more (99+ cap, `aria-label` "Library: N new since your
  last visit"); `0`, `null` and an absent prop render no badge at all. No count source is wired
  yet — the badge lights up when one ships.
- `Field` (`components/primitives/Field.tsx`): accessible label + hint + error composite
  (ReactNode slots, textual "(required)" marker). `Button` now supports `loading`
  (`aria-busy`, spinner, disabled while busy).
- One `components/ui` barrel re-exporting the seven composites (Alert, DataTable, Dialog,
  EmptyState, RouteSkeleton, Skeleton, Toast).
- CI guards: `lib/__tests__/forbidden-copy.test.ts` (confirmshame, fake scarcity, win-back copy
  and `!!` in buttons), `lib/__tests__/notification-copy.test.ts` (scenario-registry emails
  scanned for banned phrases; non-transactional mail must name a concrete value; subjects ≤ 78
  chars; preheader ≠ subject), and `.github/PULL_REQUEST_TEMPLATE.md` carrying the unit-mismatch
  anchoring check regex cannot see. `lib/engagement/copy.ts` holds the reviewed strings.

### Changed
- Design-system refactor execution (2026-11-23). The raw-palette migration was verified complete:
  the only raw family left in `app/`/`components/` is the allowlisted modal scrim. Sign-in and
  session chrome now provably render nothing for signed-out visitors and nothing pre-hydration;
  humanizer copy was removed from the value-first framing of signup and the access page;
  ContributeWizard defaults are honest (no pre-filled topics/tags/AI provider, `aiHumanReviewed`
  starts false). See `docs/design-system/migration-plan.md` §Execution 2026-11-23.

### Removed
- Product storefront, checkout/payment webhooks, entitlement code, sales navigation,
  downloadable product bundles and their build/test pipeline. Account API keys,
  free usage allowance, profiles, and research publishing remain available.
- Payment-provider CSP allowances and deployment configuration. A forward database
  migration disables legacy billing access while preserving historical records;
  see `docs/commerce-retirement.md` for the deployment handoff.

### Changed
- Sign-in offers Google, LinkedIn, Discord, and email/password. LinkedIn uses
  Supabase's OpenID Connect provider (`linkedin_oidc`, scopes `openid profile
  email`), not the deprecated legacy connector; Discord uses `discord` with
  `openid identify email connections`. All three provider buttons carry their marks and an
  "Opening …" state. A disabled provider now explains itself instead of echoing
  the upstream error, and a signed-in reader landing on `/login` gets a "Go to
  your dashboard" action rather than only the writer application.
- Profiles are editable by their owner. `/dashboard/profile` (new Profile tab)
  edits name, `/author/` slug, role, institution, field, bio, ORCID, GitHub,
  website, Scholar, and directory visibility, with the photo card beside the
  form. `lib/profile/validation.ts` mirrors the database constraints, so a taken
  slug or a malformed ORCID is explained inline. The write is one upsert on the
  caller's own row under the existing owner-only policies; "Edit profile" now
  opens this page instead of the dead `/settings` link.
- Dashboard and account surfaces share one chrome: a social-style profile header
  (circular photo, name, role/affiliation/member-since, bio, edit/new-article
  actions) and a sticky, horizontally scrollable section switcher
  (Desk · My writing · My reading · Articles · Comments · Applications ·
  Account). The vertical sidebar is gone, and `/dashboard/account` no longer
  renders a second site header and footer inside the shell.
- The mobile navigation is now a right-side drawer covering roughly two-thirds of
  the viewport over a dimmed scrim, with a pinned account/sign-out footer,
  background scroll lock, Escape and focus-trap behaviour intact.
- One MDX editor for every studio: `components/editor/MdxEditor.tsx` backs the
  writer studio, the dashboard studio, and the scholarly workspace. The
  scholarly MDX pane is editable again (Apply to blocks / Revert) and
  `lib/v34/mdx-roundtrip.ts` folds it back into structured evidence, claim, and
  citation blocks losslessly.
- The writers directory always shows the editorial lead, and the known
  editor-in-chief resolves to a truthful minimal profile so the Editor page and
  `/author/myself-aas` no longer 404.
- `/editor` requires editor access and shows who is signed in plus human save
  states instead of raw sync enums.

### Added
- Google, LinkedIn, and Discord sign-in documentation:
  `docs/sign-in-providers.md` records the provider matrix, scopes, the verified
  Supabase configuration, the provider-console redirect URLs (including the
  warning that a Discord bot-install URL is not a sign-in URL), and the failure
  messages, and
  `docs/design-system/login-oauth-audit-2026-11-17.md` holds the review.
- Truthful profile counters. `supabase/migrations/20261117001500_v34_profile_social_counts.sql`
  adds the `v34_profile_social_counts(uuid)` aggregate (followers, saves
  received, published reviews) over the existing follow graph, library, and
  contribution tables, executable by signed-in users only and returning counts
  rather than identities. The profile header shows the three numbers when the
  aggregate succeeds and hides the strip entirely when it does not — a measured
  zero still renders as `0`. Applied to the live project.
- Artifact storage no longer requires Cloudflare R2. R2 asks for a payment
  method even on its free allowance, so scholarly exports and render manifests
  now default to **Supabase Storage** (private bucket, signed URLs, Free plan,
  no card). `lib/v34/artifact-storage.ts` resolves `supabase → r2 → inline`,
  overridable with `ARTIFACT_STORAGE_PROVIDER`; `supabase/migrations/20261117001400_v34_supabase_artifact_storage.sql`
  provisions the bucket and widens `storage_provider` to accept `supabase`; and
  `npm run storage:provision:supabase` (plus `--check`) provisions it through
  the Storage API. Setup and limits: `docs/artifact-storage.md`.
- Assistant API. The database migration is applied; the API answers `503`
  until the owner sets `API_BRIDGE_SECRET` and its digest row
  (`docs/assistant-api.md`, "Owner: deploy"):
  `POST /api/v1/assistant/answers` and `GET /api/v1/usage`, authenticated with
  API keys that are created and revoked on the account page; a burst limit per
  key on the Workers Rate Limiting binding with a KV fallback; an exact
  monthly allowance per account with idempotent retries, kept in Postgres
  (`supabase/migrations/20261114000200_api_keys.sql`); and the MCP tool
  `ask_archive`, which uses the same key and allowance. The database functions
  are gated by the API's own secret, `API_BRIDGE_SECRET`, separate from the
  billing one.
- A second Worker, `researchwithme-assistant` (`workers/assistant`), that makes
  the Assistant's model call and is reached only through a service binding.
  Its binding in `wrangler.jsonc` is commented out until that Worker is
  deployed, so the site answers in-process for now.
  `npm run worker:assistant:check` is now part of `npm run quality`.
- Design documents for the Assistant API: the spec with a capability map and
  an assessment of whether the API can be charged for
  (`docs/superpowers/specs/2026-11-14-assistant-api-spec.md`), the contract,
  diagrams and guides (`docs/assistant-api.md`), ADR-001 (`docs/decisions/`),
  and the implementation plan
  (`docs/superpowers/plans/2026-11-14-assistant-api.md`).
- Three overview dashboards, one per audience, designed with the
  `dashboard-designer` skill: `/dashboard/desk` (editors: applications
  awaiting a decision, stalled drafts, comments, publishing trend, coverage by
  discipline), `/dashboard/writing` (a writer's own byline: drafts and what
  each is missing, publishing trend, likes against the desk average) and
  `/dashboard/reading` (any signed-in account: reading list, new in the
  archive, writer application state). One period filter (4 / 12 / 52 weeks)
  drives every panel; every headline figure is compared with the previous
  period or a stated target. Metric maths lives in `lib/dashboard/metrics.ts`.
- Dashboard refinements from the `kpi-dashboard-design` skill: a "Needs
  attention" list under the headline figures (missed targets first, each
  linked to its fix), a "How this is counted" definition on every figure from
  one shared registry, card sparklines, a fifth process figure on the desk and
  writing dashboards (median days from first save to publication), and a
  comment-spike alert that uses the desk's own moving baseline.
- Dashboard sidebar is grouped into Overview and Studio (or Account for
  readers). Demo mode, whose studio is open, now shows the studio set.

### Removed
- Legacy paper archive (`/papers`, `/paper/[slug]`) and quarterly PDF editions
  (`/editions`) retired; routes now 404 and all nav/footer/API references
  removed.
- Seeded bundled corpus; article data now comes exclusively from the CMS
  (Supabase in production, JSON files in demo mode).
- Placeholder archives, ISSN `2994-0821`, and minted `10.5555/rwm.*` DOIs.
  The platform no longer claims a journal ISSN, DOI prefix, peer review
  status, or editorial board beyond the named editor-in-chief (Ashif Ahmed
  Shuvo).
- Bengali/Arabic i18n layer (`lib/i18n`, `components/i18n`,
  `cloudflare-pages/src/server/locale.ts`); site is English-only with
  `lang="en" dir="ltr"`.

### Changed
- Header simplified to three primary items (Home / Writers / Assistant),
  reading-list, search, theme toggle, and an adaptive sign-in / Write for
  us / Studio CTA that reflects signed-out, reader, and editor states.
- /editorial-board now renders `components/EditorPage.tsx` instead of a
  fictional multi-person board.
- `lib/search/catalog-index.ts` is articles+writers+pages only;
  CommandPalette uses hardcoded English strings.
- CC BY 4.0 remains the stated content licence.

### Added
- WebMCP tools (`public/webmcp.js`): `search_articles`, `list_categories`, and
  `get_article` registered on page load against `document.modelContext` and,
  for scanner shims and older preview builds, `navigator.modelContext`. All
  three are read-only and query the existing `/api/articles` endpoint. Served
  as a static asset from both the Next.js and Cloudflare Pages builds, with the
  registration scoped by an `AbortSignal` so tools unregister by aborting.
- English-only source detector (`lib/__tests__/english-only.test.ts`).
- Post-cleanup Supabase reconciliation migration
  (`supabase/migrations/20261113000200_reconcile_after_cleanup.sql`) and
  owner runbook (`supabase/MIGRATION-RECONCILE-2026-11-13.md`).
- Npm-only package-manager enforcement (`packageManager` + preinstall guard).
- Full-stack Impeccable audit report (`audit-report.md`, score 15/20).
- Lemon Squeezy billing: `/pricing` and `/dashboard/account` surfaces, a
  server-created checkout (`app/api/billing/checkout`), the signed webhook
  (`app/api/webhooks/lemonsqueezy`), and the entitlement read
  (`app/api/billing/entitlement`). Reading stays un-gated.
- Billing schema (`supabase/migrations/20261113000300_billing.sql`): customers,
  subscriptions, orders, and an idempotency log, written through one
  `SECURITY DEFINER` function guarded by a bridge secret — no service-role key.
- Lemon.js overlay loading on the two surfaces that sell, with the CSP allowance
  pinned by a test.
- Owner runbook for billing configuration and go-live (`docs/billing.md`).
- Auth.md agent-registration discovery: protected-resource metadata at
  `/.well-known/oauth-protected-resource`, an `agent_auth` block added to the
  authorization-server document only when the upstream server is reachable, and
  a `/auth.md` walkthrough that names the real RFC 7591 registration endpoint
  rather than inventing `/agent/auth`.
- CSP allowance for `@supabase/auth-js` on jsDelivr, scoped to the package path,
  so the Supabase OAuth consent flow is not blocked once that server is enabled.
- `/.well-known/openid-configuration`, answering from the same implementation as
  `/.well-known/oauth-authorization-server` so OIDC-first agents find the metadata.
- A captured-metadata fallback for OAuth discovery (`lib/oauth-metadata.ts`), so a
  failed upstream round-trip from the Worker no longer reports "no OAuth" about a
  working configuration. Responses state whether they are live or captured.

### Fixed
- OAuth discovery relayed upstream metadata only in theory: it fetched with
  `redirect: 'error'`, which the Workers runtime rejects outright, so every
  request threw before it was sent and the snapshot answered `200` in its place.
  The relayed document was therefore always a week-old capture, and nothing in
  the response distinguished that from a transient outage. It now uses
  `redirect: 'manual'`; a 3xx is a failed round-trip. Found by running the built
  worker, not the unit tests, which cannot see the constraint.
- The relay and the protected-resource metadata now share one loader
  (`loadDiscovery`): one fetch, one validation, so they cannot disagree about
  whether the authorization server is usable.
- OAuth protected-resource metadata now names the authorization server by the
  issuer it actually publishes, resolved at request time, instead of pointing
  `authorization_servers` at this origin. RFC 9728 §3.3 has clients reject
  metadata whose returned `issuer` differs from the identifier they requested,
  so the self-reference made the document — including the `agent_auth` block it
  was meant to deliver — unusable. Supabase serves RFC 8414 at the canonical
  path, so its issuer is its metadata location. The relay and the PRM now share
  one validator, and the array is empty rather than guessed when no issuer
  validates.
- Web Bot Auth directory responses are now signed, as Cloudflare requires:
  `tag="http-message-signatures-directory"` over `("@authority";req)`. Without
  the self-signature a copied JWKS proves nothing about who controls the host.
  The signature uses the serving host, so preview deployments sign correctly.
- `Signature-Agent` is emitted as a quoted structured string rather than the
  dictionary form `sig="…"`, and `signature-agent` is now covered by the
  signature. Cloudflare rejects both mistakes; a signer that produces headers a
  verifier refuses is worse than no signer.
- Dropped the unsupported `key` component parameter and renamed the signature
  label to `sig1`, matching Cloudflare's parser.
- The directory's `503` now logs its reason server-side, so a missing secret is
  distinguishable from a runtime without Ed25519 WebCrypto.

- Mobile search placeholder no longer references "DOI".
- About/Contact/Privacy/Error/Not-found copy aligned with the truthful
  product story.
- 676/677 Vitest tests pass; 0 TypeScript errors; 0 ESLint errors (one
  pre-existing `import/no-anonymous-default-export` warning in
  `open-next.config.ts`).
