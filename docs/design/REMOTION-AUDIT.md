# Remotion Render Pipeline Audit — ResearchWithMe

**Audit date**: 2026-12-03
**Skill**: `remotion-render` v4.0.548 (github.com/remotion-dev/skills) — its workflow guidance is the yardstick
**Installed renderer**: `remotion` + `@remotion/cli` **4.0.548** (exact match to the skill version)
**Repo contract**: `tokens/scripts/build.mjs` §44 — "motion/video MUST use generated tokens"; `tokens.generated/tokens.video.json` is the machine-readable contract, consumed "by videos/* (Hyperframes compositions, Remotion players) via videos/shared/reme-tokens.mjs"
**Target**: the repository itself (the site ships no video today; the `Video` MDX component is implemented but unused by any post)

---

## Findings (pre-fix)

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| F1 | Blocker (for any render) | The token contract declares `renderer.react-video: "remotion"`, but Remotion was not installed — `npx remotion render` could not run at all. | **Fixed** — `remotion` + `@remotion/cli` 4.0.548 in devDependencies. |
| F2 | Blocker (for the contract) | `build.mjs` §44 promises `videos/shared/reme-tokens.mjs` and `videos/*/compositions` consumers; neither existed. The generated video tokens (fps, resolutions, scene lengths, transition frames) had zero consumers. | **Fixed** — `videos/` scaffold: token bridge, Remotion root, first composition, README. |
| F3 | High | The skill requires passing a composition id explicitly ("Without it, Remotion shows an interactive picker, or fails in a non-interactive terminal"); no composition ids existed. | **Fixed** — `citation-end-card`, derived from the contract's `scene.citation-end-card` key. |
| F4 | Medium | The `Video` MDX component accepted no intrinsic dimensions while `Figure` documents them as required ("they reserve space and prevent CLS") — the player's box was unreserved before metadata loads. | **Fixed** — `width`/`height` props, defaulting to the contract's `landscape-hd` frame (1920×1080), parsed from `tokens.video.json`. |
| F5 | High (owner action) | **Render certification is blocked in this sandbox**: Remotion's bundled browser downloads from `remotion.media`, which the network policy resets (`ECONNRESET`). The skill forbids `--browser-executable`/`chromeMode` unless the owner explicitly requests a different browser, so no substitution was made. | **Unknown — deferred to owner.** Evidence and exact commands below. |
| F6 | Medium (owner action) | Remotion licensing: companies need a license key; qualifying users render with `--license-key=free-license`. Qualification is the owner's attestation (same pattern as the AdSense audit's owner items); the skill forbids passing an empty key. | **Unknown — attestation needed** before the first production render. |
| F7 | Low | The contract also declares `renderer.web-video: "hyperframes"`; no Hyperframes compositions exist and no skill for them was provided in this run. | **Documented, undecided** — scaffold-or-drop is an owner call; `videos/README.md` records the state. |
| F8 | Low | The skill's OpenTimelineIO export workflow is request-only ("Use it only for requested timeline exports"); no timeline export was requested. Needs `opentimelineio` from PyPI. | **Not exercised** — procedure documented in `videos/README.md`. |
| F9 | Medium | Adding the bundle output exposed a lint gap: `out/` is gitignored but not in ESLint's `globalIgnores`, so generated Remotion bundles were linted (68 warnings + errors in third-party bundle code). | **Fixed** — `out/**` added to `globalIgnores`. |

## Positive findings

- The video token outputs are generated and deterministic (`npm run tokens:build` / `tokens:check` green); the contract's scene table literally names this composition's scene (`citation-end-card: 5s`), fps variants (30/60), three resolutions, and transition frame counts at 30 fps — everything the first composition needs.
- The `Video` MDX component is accessibility- and policy-sound: `controls`, `poster`, `preload="metadata"`, `playsInline`, no autoplay, `aria-label` — consistent with the site's publisher-policy posture (AdSense audit ADS-UX-04/ADS-PUB-10: no obstructive media behavior).
- `out/` was already gitignored; render artifacts cannot leak into commits.
- The offline certification test pins the composition to the contract **and** to `lib/site.ts`, so neither the token values nor the brand defaults can drift silently.

## Certification performed offline (no browser)

| Check | Result |
| --- | --- |
| `npm run video:bundle` (webpack bundle of `videos/remotion/index.ts`) | **PASS** — bundle emits to `out/remotion-bundle/` (the `remotion compositions` attempt also bundles 100% in 3.5 s before needing a browser) |
| `test/video-compositions.test.ts` — composition id = scene token; fps/frame/duration taken from the contract; defaultProps JSON-serializable (the skill passes props as JSON); anti-drift vs `SITE.tagline`/`SITE.url`/`SITE.license`; transition derivation at 30/60 fps; every resolution and scene length parses | **6/6 PASS** |
| `npm run lint`, `npm run typecheck`, full unit suite | **PASS** (452 tests, 37 files) |
| `npm run video:compositions` | bundle ✓ → **browser download fails**: `ECONNRESET` on `https://remotion.media/chromium-headless-shell-linux-x64-158.0.8127.2.zip` |
| `npm run video:render` | same failure at the same download |

Remotion's own error names the sanctioned remedies: allow the download host, or `npx remotion browser ensure` at image-build time, or pass `browserExecutable` — the last one the skill forbids without an explicit owner request, so it was not used.

## What "improve" produced

```
remotion.config.ts                          entry point (no browser overrides)
videos/README.md                            pipeline map, skill commands, licensing, sandbox notes
videos/shared/reme-tokens.mjs               the §44 bridge: fps, resolutions, scenes, transitions
videos/remotion/index.ts                    registerRoot
videos/remotion/Root.tsx                    <Composition id="citation-end-card"> from token values
videos/remotion/components/CitationEndCard.tsx   token-driven end card (brand language matches the OG images)
test/video-compositions.test.ts             offline certification (6 tests)
components/mdx/mdx-components.tsx           Video: intrinsic dimensions from the contract
eslint.config.mjs                           out/** ignored
package.json                                video:compositions / video:bundle / video:render / video:still
```

The end card reads every color, font, transition length, frame size, and duration from the generated contract — no hand-picked hex values or frame counts anywhere in `videos/` (governance §44 satisfied).

## Owner actions before trusting renders

1. **Certify rendering on a networked machine** (or after `npx remotion browser ensure` in the build image): run `npm run video:compositions`, `npm run video:render`, `npm run video:still`; inspect the MP4/PNG. Record the results here.
2. **Confirm Remotion license qualification** (individual vs company); pass `--license-key` (or `free-license`) on production renders, `--is-production=false` on test renders.
3. **Decide Hyperframes** (F7): scaffold the `web-video` side when a web-video need appears, or drop the declaration.
4. **OTIO export** only when an editable timeline is actually requested (F8).

## Verdict

**Ready after owner certification** — the pipeline exists, is token-driven per the repo's own §44 governance, bundles cleanly, and is pinned by offline tests. What is *not* claimed: a rendered video. Rendering is blocked by this sandbox's network policy at the browser-download step, not by any code or composition defect; the skill's own commands are documented verbatim in `videos/README.md` for the machine that can run them.
