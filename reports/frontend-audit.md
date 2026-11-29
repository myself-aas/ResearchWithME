# Frontend technical audit

**Scope:** Current working-tree production build, with emphasis on the new editorial cards and their surrounding homepage, archive, topic, article, assistant, contact and search surfaces. Checked in headless Chromium at 390 × 844 and, where noted, 320–1536 px. This is not a certification across all pages, browsers, devices or assistive technologies.

## Implementation integrity verdict

**Provisional pass, with material exceptions.** The editorial cards reuse actual archive metadata, cover art, generated palette roles, semantic links and a shared primitive; the assistant keeps data on a solid surface. This is recognizably the site's existing editorial system, not an unrelated template. However, the global selected-state rule breaks a legacy research control, the enlarged-text layout clips content, and whole-tree migration is incomplete. The Impeccable engine could not download its release asset in this environment; consequently its bundled detector did not run and this verdict is based on source inspection and independent checks, not that detector.

## Audit health score

| Dimension | Score | Key finding |
|---|---:|---|
| Accessibility | 2/4 | Article figure has invalid listbox relationships and unreadable selected text. |
| Performance | 3/4 | Initial landing JavaScript exceeds the project's 50 KB target; image sizes mismatch some cards. |
| Theming | 2/4 | Selected-state styling clashes with foreground tokens in both themes. |
| Responsive design | 2/4 | Normal-size layouts reflow; 200% root text sizing clips the landing slider and widens the article. |
| Implementation integrity | 3/4 | Shared cards are coherent, but legacy/generated-system boundaries produce cross-surface regressions. |
| **Total** | **12/20** | **Acceptable — significant work needed.** |

## Executive summary

**10 verified issues:** 0 P0, 5 P1, 5 P2, 0 P3. Prioritize selected-state contrast and semantics, enlarged-text reflow, then article code and checklist accessibility. Recheck the full article and card surfaces in both themes after fixes.

## Detailed findings

### P1 — Selected checkpoint text fails contrast in both themes
- **Location:** `components/post/CheckpointLadder.tsx:43–54`; global generated `[aria-selected=true]` rule emitted by `scripts/design/system.ts:229` (`src/generated/design.css:425`).
- **Category / impact:** Accessibility, theming. The global rule overrides the selected button background while its foreground remains the on-primary color. Axe measured **1.16:1** in light and **1.23:1** in dark at 12 px, making the active checkpoint difficult to read.
- **Standard:** WCAG 2.1 SC 1.4.3 (4.5:1 for normal text).
- **Recommendation:** Scope the generic selected rule to intended primitives or pair an appropriate foreground with the selected background; add light/dark regression coverage for the actual control.
- **Suggested command:** `$impeccable harden`.

### P1 — Checkpoint selector has invalid listbox ownership and behavior
- **Location:** `components/post/CheckpointLadder.tsx:43–60`.
- **Category / impact:** Accessibility. A `listbox` contains ordinary `li` wrappers with button `option` descendants; axe reports invalid required children, parents and list-item semantics. The custom listbox pattern also does not implement the expected arrow-key selection behavior. Screen-reader and keyboard users may not understand or efficiently operate the control.
- **Standard:** WCAG 2.1 SC 1.3.1 and 4.1.2; ARIA listbox pattern.
- **Recommendation:** Prefer a labeled native radio group, or implement a complete listbox with valid ownership and keyboard behavior. Test with keyboard and a screen reader.
- **Suggested command:** `$impeccable harden`.

### P1 — Enlarged text clips the figure slider and causes article overflow
- **Location:** `components/library/WipeCompare.tsx:77–89`, `components/library/FigureChrome.tsx:36–41`, `app/blog/[slug]/page.tsx:102–106`.
- **Category / impact:** Responsive/accessibility. With the root font set to 200% at a 390 px viewport, the landing figure's `min-w-56` label and range extend to about x=505 while the containing figure clips overflow; part of the slider is inaccessible visually. The article document's scroll width grows to **657 px**. This is an emulated root-text-size test, not a physical-device zoom or a complete WCAG reflow determination.
- **Standard:** Related to WCAG 1.4.4 text resize; verify SC 1.4.10 with actual browser zoom.
- **Recommendation:** Allow figure controls and article grid tracks to shrink/wrap at enlarged text; test 200% text and browser zoom at 320–390 px with the whole control visible.
- **Suggested command:** `$impeccable adapt`.

### P1 — Generated article checklist controls lack labels
- **Location:** `content/posts/prithvi-eo-2-0-multi-temporal-foundation-model.mdx:472–478`; Markdown compilation in `components/mdx/MdxContent.tsx:20–22`.
- **Category / impact:** Accessibility. Seven GFM checklist inputs render disabled without associated labels; axe reports each. The status of a checklist item may be unclear to assistive-technology users.
- **Standard:** WCAG 1.3.1 and 4.1.2.
- **Recommendation:** Render the checklist as appropriately labeled/read-only semantic content, or link each disabled input to its item text; add an article-level accessibility test.
- **Suggested command:** `$impeccable harden`.

### P1 — Scrollable article code blocks are not keyboard-focusable
- **Location:** `components/mdx/CodeBlock.tsx:35–39` and associated code-block styling.
- **Category / impact:** Accessibility. Axe found **11** scrollable `pre` elements with no keyboard-focusable content at mobile width. A keyboard-only reader may be unable to scroll long commands to inspect their full contents.
- **Standard:** WCAG 2.1.1 Keyboard.
- **Recommendation:** Give overflowing code regions an accessible name, focusability and visible focus treatment, and verify horizontal scrolling with a keyboard.
- **Suggested command:** `$impeccable harden`.

### P2 — Landing JavaScript misses the recorded performance budget
- **Location:** `scripts/design/payload.ts`; homepage imports in `app/page.tsx:8–10`.
- **Category / impact:** Performance. The reproducible build check reports **140,179 bytes gzipped** of HTML-declared initial JavaScript against the project's **50,000-byte** target. This is a bundle estimate, not a measured real-user loading time.
- **Standard:** Project performance budget, not a WCAG violation.
- **Recommendation:** Profile framework/shared chunks and homepage client islands; reduce or defer code only where SSR and figure behavior remain intact, then retest against the same budget.
- **Suggested command:** `$impeccable optimize`.

### P2 — One image `sizes` rule mismatches both small and wide cards
- **Location:** `components/design/EditorialCard.tsx:10–13`; `components/post/PostCover.tsx:110–118`.
- **Category / impact:** Performance and visual fidelity. At a 1280 px viewport, a 355 px topic card requests a `w=750` image because `sizes` declares 700 px, while the 1088 px-wide archive spotlight also requests `w=750`. This can waste bytes in smaller cards and undersupply pixels for the large card.
- **Standard:** Image-responsive performance best practice.
- **Recommendation:** Give wide, compact and grid variants accurate breakpoint-specific `sizes`; test selected `currentSrc` at 1× and 2× DPR.
- **Suggested command:** `$impeccable optimize`.

### P2 — Topic index requires excessive vertical scanning on a phone
- **Location:** `app/tags/page.tsx:45–50`; `scripts/design/surfaces.ts:9–19`.
- **Category / impact:** Responsive/implementation integrity. At 390 px, the 35-topic page is approximately **13,370 px** tall; the first cards measure about **323 px** each. The full-bleed treatment now makes a simple archive index much longer to scan.
- **Standard:** Usability, not an automatic WCAG failure.
- **Recommendation:** Retain editorial imagery for featured topics but offer a genuinely compact index/list variant or an accessible filter without concealing topics from the initial HTML.
- **Suggested command:** `$impeccable adapt`.

### P2 — Repeated generic card actions are hard to distinguish out of context
- **Location:** `components/design/EditorialCard.tsx:23–27`.
- **Category / impact:** Accessibility/usability. Every essay card supplies both a linked title and a separate link named “Read article.” In a screen reader's links list, repeated actions do not identify their essay; they also add tab stops.
- **Standard:** Link-purpose usability concern; contextual WCAG conformance needs assistive-technology review.
- **Recommendation:** Make each action's accessible name include its title, or use a single clearly named link per card while keeping topic links independent.
- **Suggested command:** `$impeccable clarify`.

### P2 — Whole-tree design-system migration is not covered by the passing scoped lint
- **Location:** `scripts/design/lint.ts` migrated-file list; `npm run design:lint:all`; cross-surface rule in `scripts/design/system.ts:229`.
- **Category / impact:** Implementation integrity/theming. The whole-tree inventory reports **826 findings in 54 of 102 files**, whereas the normal lint covers ten migrated files. These are token-escape inventory entries, not 826 confirmed defects; many legacy utilities are intentional. The selected-state collision above is a verified example of the risk at this boundary.
- **Standard:** Project migration contract, not a WCAG violation by itself.
- **Recommendation:** Triage inventory by component and scope generated global selectors; extend integration tests across migrated and legacy surfaces rather than treating every inventory entry as a bug.
- **Suggested command:** `$impeccable harden`.

## Patterns and systemic issues

- Global generated styles and legacy Tailwind surfaces share the cascade; a rule validated on the landing page can break an article figure.
- Accessibility automation currently covers the landing and GenUI fixtures, but not the tested full article and its MDX-generated controls.
- The card family shares one media `sizes` hint across materially different layouts, and its compact variant is still tall for a large topic index.

## Positive findings

- All **21** existing production Playwright design tests passed, including card reflow at 320, 390, 768, 1024 and 1280 px; light/dark landing geometry; no-JavaScript FAQ; and GenUI fixture tests.
- Whole-page axe scans at 390 px found no violations on the homepage, archive, topics, assistant, contact or search in either theme. The article failures are listed above. Axe marked some image-overlay contrast and ARIA checks incomplete, so a clean automated result is not a complete accessibility certification.
- The card overlay has a tested worst-case text contrast calculation, preserves complete text in normal flow, and uses separate semantic links. The production site check passed 2,604 checks across 64 pages and 19 articles.
- A synthesized Chromium mobile touch gesture moved the homepage wipe slider from 50% to 75%. This is not physical-device testing; cancellation and other figure gestures remain untested.
- Reduced-motion rules are scoped and preserve state changes rather than applying a universal kill switch. Cards support forced colors, although a full forced-colors manual review remains outstanding.

## Recommended actions

1. **[P1] `$impeccable harden`** — Correct the checkpoint selected colors and replace or repair its ARIA interaction pattern; label MDX checklist states and make code regions keyboard-scrollable.
2. **[P1] `$impeccable adapt`** — Repair 200% text resizing on the article and homepage slider; verify real browser zoom and assistive technology.
3. **[P2] `$impeccable optimize`** — Profile initial JavaScript and tune responsive image `sizes` by card variant.
4. **[P2] `$impeccable adapt`** — Make the topic index compact enough to scan on mobile.
5. **[P2] `$impeccable clarify`** — Make repeated essay actions distinguishable in links lists.
6. **[P2] `$impeccable harden`** — Scope generated selectors and extend tests to legacy article surfaces.
7. **`$impeccable polish`** — Perform the final cross-theme, keyboard, zoom, device and screen-reader pass after fixes.

## Follow-up status

The follow-up implementation addressed the checkpoint semantics and selected
colors, enlarged-text clipping, task-list names, keyboard-focusable code,
responsive card images, topic-index density, repeated link names, and the
unscoped selected-state rule. Tests were extended to the article in both themes.
The landing initial script estimate fell from 140,179 to 121,238 gzip bytes,
but remains above the 50,000-byte budget. The whole-tree token inventory remains
an incremental migration rather than a completed site-wide conversion. The
Impeccable detector, physical-device and screen-reader checks remain unverified.
