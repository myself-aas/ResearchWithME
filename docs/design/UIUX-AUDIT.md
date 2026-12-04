# UI/UX Audit — ResearchWithMe

**Audit date**: 2026-12-01
**Skill**: `ui-ux-pro-max` (github.com/nextlevelbuilder/ui-ux-pro-max) — its 141-rule `references/quick-reference.md` (10 priority categories, Accessibility CRITICAL first) and `references/pro-rules.md` are the yardstick; `pro-rules.md` is scoped by the skill itself to native/mobile UI, so web checks use the quick reference
**Method**: the skill's query contract — smallest search mode per concern, 2–5 term queries, every returned row's domain/fit verified before use, retry-once on empty results, no `--force`, nothing persisted without verification
**Target**: the built site (production server on `:3105`), its components, and the v4 design system in `scripts/design/` + `tokens/`

---

## Findings (pre-fix)

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| U1 | Medium | **No current-page indicator in primary navigation.** The desktop header pills (Writing/Topics/Lab), the header search icon, and the mobile drawer rows had hover/focus styling but never marked the page the reader is on — no `aria-current`, no visual active state. Skill rule `Active State` (Navigation): "Current page/section should be visually indicated … Don't: no visual feedback on current location." Screen-reader users also lost location context on every navigation. | **Fixed** — `isCurrentPath()` in `lib/site.ts` (exact match + nested-prefix match, never a bare prefix); header pills, search icon, and drawer rows now carry `aria-current="page"` plus their own styling. The drawer adds a shape dot beside the color so the state never rides on hue alone. |
| U2 | Medium (CRITICAL category rule `safe-area-awareness`) | **`viewportFit: 'cover'` with no safe-area handling on most routes.** Only the three `.reme-page` routes (`/`, `/assistant`, `/lab/genui`) inset their tree via the design system. On every other route the sticky header, the skip link, and the mobile drawer could sit under a notch, Dynamic Island, or rounded corner in landscape. | **Fixed** — `.site-header-bar` rules mirror the Tailwind gutters inside `max(…, env(safe-area-inset-*))`; skip link and drawer panel carry `env()` insets; `.reme-page` routes fall back to plain gutters so the inset is never applied twice. On devices without insets every `env()` resolves to 0 and `max()` preserves today's layout exactly. |
| U3 | Medium (CRITICAL category rules `press-feedback`, `state-clarity`, `tap-delay`) | **Tailwind-styled buttons had no press feedback and waited on double-tap-zoom.** Touch devices have no hover: the first tap on header icons, the search clear button, code-copy, carousel controls, and chart toggles produced no visible response; no control set `touch-action: manipulation`. (The `.r-control-*` design-system primitives already had `:active` state layers, dashed disabled styling, and motion-token transitions — the gap was only in the utility-styled chrome.) | **Fixed** — global `button:not(:disabled):active { opacity: 0.75 }` (opacity only: layout bounds never shift, reads against both themes) and `touch-action: manipulation` on buttons, `[role=button]`, inputs, selects, textareas, and summaries. Pinch-zoom and panning are untouched, so WCAG 1.4.4 still passes. |
| U4 | Low (rule `loading-buttons`) | **The async capability probe on `/assistant` could be re-triggered while running.** "Check device support" ran `probeLocalCapabilities()` (which can await `gpu.requestAdapter()`) with no disabled/busy state; only the aria-live message gave progress. | **Fixed** — busy state disables the button while probing (design system's dashed disabled state applies), `aria-busy` is exposed, and `try/finally` guarantees recovery. The second control ("Load local model — unavailable") was already correctly disabled. |

## Observations (verified sound — no action)

- **ArchiveExplorer filters are not URL-synced** (rule `Deep Linking`). Accepted: it is an in-post browse widget; `/search` — the surface meant for shareable queries — does sync (GET form, reloaded URLs reach the server). `router.replace` per keystroke would trade performance for a feature the search page already owns.
- **Search and explorer inputs use `aria-label`/`sr-only` labels, not visible ones** (rule `Input Labels`). Accepted: the bad pattern is *placeholder as only label*; these are real programmatic labels, the search page shows a visible "Search" heading above the field, and the accessible name contains the visible text (WCAG 2.5.3).
- **Carousel controls are 24 px targets** — exactly the WCAG 2.2 AA web floor (24×24 CSS px), deliberately small per an in-source author note, and the only sub-44 px controls on the site.
- **Footer nav has no active state** — deliberate: a directory listing, not primary navigation.
- **Press dim is instant on Tailwind buttons** (rule `state-transition`): direct-manipulation feedback prioritizes latency; the `.r-control-*` family animates its state layers via motion tokens.
- **No per-route `loading.tsx`**: the site is statically generated; the one async surface (search full-text loading) carries an inline status.

## Positive findings

- **Touch targets**: the design-system invariant I17 asserts a global 44 px target (`scripts/design/system.ts`), comfortably above the WCAG 2.2 AA web floor of 24×24 CSS px — and the skill's native 44pt/48dp figures were *not* blindly applied to web (its own rule: "don't assume native guidance defines web conformance").
- **Focus & orientation**: skip link to `#main-content`, `focus-visible` rings on every control, `scroll-padding-top: 6rem` so the sticky header never obscures keyboard focus (Focus Not Obscured), TOC scrollspy with `aria-current="location"`, breadcrumbs with `aria-current="page"`.
- **The hero carousel is the reference implementation of the auto-rotation rules**: one timer, Pause/Play toggle, paused by hover, focus, hidden tab, or any manual control; `prefers-reduced-motion` removes autoplay and programmatic scrolling; off-slide content is `inert`, not `display:none`; segments carry `aria-current`; `aria-roledescription="carousel"` + `aria-live`.
- **Charts are never color-only**: `BenchmarkChart` pairs bars with a data-table toggle (`aria-pressed` series buttons); generative catalog charts use `role="img"` + descriptive `aria-label` + a real `<table>` with captions and row headers.
- **Icons**: one consistent family (Lucide, plus a single inline Material glyph for the menu trigger — no icon font downloaded), decorative icons `aria-hidden`, every icon-only control named, no emoji as structural icons.
- **Motion**: token-driven durations/easings (`ease-standard`, `motion-reduce:` variants throughout, a global reduced-motion block); every animation expresses state change, none decorative.
- **Theming**: semantic color roles generated per theme (light/dark), three-state theme switch (System/Light/Dark) reachable from both breakpoints, `colorScheme` + dual `themeColor` meta; contrast is gated in CI (`npm run quality` contrast checks pass in both themes).
- **Recovery paths**: 404/500 boundaries carry actionable links, a reset button, and `application/problem+json` alternates; search's empty state offers a shorter phrase, a topic suggestion, and an archive link; no form resets user input.
- **Beyond the checklist**: `prefers-contrast: more`, `forced-colors: active`, print styles, Bangla locale typography, and landscape reduced-motion all handled in the design system.
- **Zoom preserved**: no `user-scalable=no` anywhere; `touch-action: none/pan-y` appears only where a component genuinely owns the gesture (carousel track).

## Verification

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | **PASS** (exit 0) |
| `npm run quality` | **PASS** — 37 files / **455 tests** (452 existing + 3 new contract tests below) |
| `test/chrome-hero.test.ts` | **18/18** — includes three new contract tests: `isCurrentPath` matching semantics (nested routes light up, `/blogpost` does not match `/blog`), header/drawer `aria-current` wiring, and the touch/safe-area CSS contract |
| Production build + serve | `npm run build` clean; 11 routes + a post page all 200 (`/errors/404` correctly 404s) |
| Rendered-HTML verification | `/blog`: Writing pill has `aria-current="page"` + active classes; a nested post route lights its parent; `/`: zero `aria-current` (homepage is not a nav destination — no false positive); `/search`: icon link marked |
| Built-CSS verification | `.site-header-bar` `max()`/`env()` rules at all three breakpoints + plain `.reme-page` fallbacks, `button:not(:disabled):active{opacity:.75}`, and `touch-action:manipulation` all present in the emitted stylesheet |

## Skill-contract compliance

- Eight targeted searches across the `ux`, `icons`, `chart`, `product` domains plus a `--stack nextjs` pass; every result was verified on-topic before use (all returned hits — no retries needed, and no zero-result output was ever presented as data).
- `--design-system`/`--persist` was deliberately **not** run: this repo already *is* a token-driven design system (`tokens/generated/*`, `scripts/design/system.ts` v4 manifest with enforcement invariants). A second persisted system would collide with the generated tokens and `lib/site.ts`; the `--domain` audit mode was the correct fit.
- `--force` was not used (unauthorized, and unnecessary).
- Native-only pro-rules (44pt/48dp targets, haptics, safe-area *platform* chrome) were not transplanted onto web; the skill's own scope note and web rules governed.

## What "improve" produced

```
lib/site.ts                                isCurrentPath() — shared current-page matcher
components/layout/SiteHeader.tsx           active pill + search-icon aria-current; safe-area bar class
components/layout/MobileMenu.tsx           drawer active rows (aria-current + shape dot); env() insets
components/assistant/LocalModelAvailability.tsx   busy/disabled async probe
app/layout.tsx                             skip link respects safe-area insets
app/globals.css                            press feedback, tap-delay, .site-header-bar safe-area rules
test/chrome-hero.test.ts                   +3 contract tests (18 total)
docs/design/UIUX-AUDIT.md                  this report
```

## Verdict

**Ready.** No CRITICAL or HIGH rule violations remain. The four fixed findings were the complete set of actionable gaps across the ten priority categories; everything else verified sound, with the accepted observations recorded above so the reasoning survives the audit. The three new contract tests pin the fixes against regression.

## Post-audit follow-up (2026-12-04)

Three residual defects carried in the session's working notes (originally numbered 1, 3,
and 4) were re-verified against the code and a runtime tab-order audit of the production
build. Two were fixed (3 and 4); one (1) was closed as no-change after its candidate fix
was implemented, measured, and reverted for violating a pinned reflow contract. The
original findings above are left untouched as the historical record; this section is the
follow-up.

| # | Defect (re-verified) | Fix | Verification |
| --- | --- | --- | --- |
| 1 | `.site-header-icon` (`app/globals.css`) pins the header icon targets with fixed `inline-size`/`block-size` on the target token. The follow-up list suspected this fixed box: an unlayered fixed size overrides the rem-based utility sizes (`h-11`/`w-11`) on the same elements, so the box cannot grow with root text. | **Closed as no-change.** The candidate fix (min-size floors, so the box grows with root text) was implemented and measured — 44×44 at default root size, 55×55 at 20 px — and then **reverted**: it breaks the repo's own reflow contract. At a 320 px viewport with 200% text the growing icons reach 88 px and push the header row past the viewport, failing `test/browser/reme-v4-audit-fixes.spec.ts` ("200% text reflows at 320px": `scrollWidth <= width`, WCAG 1.4.10). The fixed 44 px box already satisfies the rule's stated intent — every icon target stays operable (I17) at any text size — while the row reflows. The rule's comment now records the contract and the reverted experiment. | Reflow spec green again; icons measure 44×44 at default and 200% text (fixed, by design). |
| 3 | The code-copy button (`components/mdx/CodeBlock.tsx`) was a 32 px target (`min-h-8`), below the site's own 44 px invariant (I17, `scripts/design/system.ts`). The original positive finding — carousel controls as "the only sub-44 px controls on the site" — missed it; the 24 px carousel controls remain the accepted, author-noted exception. | Real 44 px target: `min-h-11`. | Copy-control bounding box measures 44 px tall in the runtime check; quality gates pass. |
| 4 | The `/search` input had no visible keyboard focus ring. `focus:outline-none` (utilities layer) overrode the global `:where(a, button, input, …):focus-visible` ring (base layer), and the `focus-visible:outline-*` utilities set width and color but never style — a runtime tab audit measured `outline-style: none` on keyboard focus (WCAG 2.4.7). It was the only failing stop of 72 tab stops across `/`, a post page, and `/search`. | Removed `focus:outline-none`; text inputs always match `:focus-visible`, so the base ring and the `focus-visible` utilities now agree. | Runtime tab audit re-run after the fix: 0 gaps across all three surfaces. |
