# videos/ — the video pipeline

ResearchWithMe renders motion media from the design system, never from
hand-picked values. This directory is the consumer side of the contract that
`tokens/scripts/build.mjs` (§44) declares: **motion/video MUST use generated
tokens**.

```
tokens/src/*.json
  └─ npm run tokens:build
       ├─ tokens/generated/tokens.video.json   machine-readable contract
       ├─ tokens/generated/tokens.video.css    same values as CSS custom properties
       └─ (tokens.ts etc. for the site)
videos/shared/reme-tokens.mjs                  the bridge: fps, resolutions,
                                               scene lengths, transition frames
videos/remotion/                               Remotion players
  ├─ index.ts                                  registerRoot
  ├─ Root.tsx                                  <Composition> registrations
  └─ components/CitationEndCard.tsx            token-driven end card
videos/3d-shorts/
  ├─ build-shorts.mjs                          legacy 3D explainer shorts (5s)
  ├─ build-explainer.mjs                       legacy 5-scene 3D explainer (32s)
  ├─ build-isometric-explainer.mjs             isometric explainer videos (32s, audio)
  ├─ narration-scripts.json                    narration text per post (5 scenes each)
  └─ embed-shorts.mjs                          embed clips into post MDX
remotion.config.ts                             CLI entry point
```

`test/video-compositions.test.ts` is the offline certification: it walks the
composition tree as plain React elements (no browser) and fails if any fps,
frame, duration, or transition value drifts from the contract — or if the end
card's defaults drift from `lib/site.ts`.

## Compositions

| id | scene token | fps | frame | duration |
| --- | --- | --- | --- | --- |
| `citation-end-card` | `scene.citation-end-card` (5 s) | `fps.standard` (30) | `resolution.landscape-hd` (1920×1080) | 150 frames |

The id is the scene token name; the Remotion CLI always takes it explicitly:

```bash
npm run video:compositions          # list ids (needs the bundled browser)
npm run video:bundle                # offline bundle certification
npm run video:render                # render citation-end-card → out/citation-end-card.mp4
npm run video:still                 # one frame → out/citation-end-card-still.png
```

## Rendering workflow (remotion-render skill)

Rendering uses **Remotion's bundled browser**. Do not set `--browser-executable`,
`browserExecutable`, or `chromeMode` unless the owner explicitly requests a
different browser. The bundled browser downloads on first render — that
download needs normal internet access (see "Sandbox certification" below).

```bash
# video, with input props (shallow-merged over defaultProps)
npx remotion render citation-end-card out/video.mp4 --props='{"title": "…"}'
npx remotion render citation-end-card out/video.mp4 --props=./props.json

# a still
npx remotion still citation-end-card out/still.png --frame=75

# several frames as images in one call (element-[frame].[ext], zero-padded)
npx remotion render citation-end-card out/frames --frames=0,30,90 --image-format=png

# transparent video — ProRes 4444 (for editing software)
npx remotion render citation-end-card out/transparent.mov \
  --image-format=png --pixel-format=yuva444p10le --codec=prores --prores-profile=4444

# transparent video — VP9 WebM (for browsers)
npx remotion render citation-end-card out/transparent.webm \
  --image-format=png --pixel-format=yuva420p --codec=vp9

# test renders should not bill telemetry
npx remotion render citation-end-card out/draft.mp4 --is-production=false
```

**License.** Remotion requires a license for companies; individuals and other
qualifying users may render with `--license-key=free-license`. Only pass
`--license-key` when a real key is available (an empty value is not a valid
key), and confirm the qualification before the first production render. See
https://www.remotion.dev/docs/license.

**OpenTimelineIO export.** When an editable timeline is requested (DaVinci
Resolve, Premiere), follow the skill's `opentimeline.md` workflow — native
clips where possible, rendered fallbacks otherwise, never a silent omission.
It needs the `opentimelineio` Python package (PyPI) and has not been exercised
here because no timeline export was requested.

## Hyperframes (declared, not scaffolded)

The renderer tokens also declare `web-video: hyperframes`. No Hyperframes
compositions exist yet; static HTML compositions, when they come, read
`tokens/generated/tokens.video.css` (CSS custom properties `--reme-video-*`)
and share derivations through `videos/shared/reme-tokens.mjs`.

## Sandbox certification

This repository's CI sandbox cannot reach the CDN that serves Remotion's
bundled browser, so **video rendering cannot be certified here** — and the
skill forbids substituting a different browser unless the owner asks. What is
certified offline instead:

- `npm run video:bundle` — the entry point bundles cleanly (webpack, no browser).
- `npm run test` — composition metadata, token derivations, JSON-serializable
  props, and the site-identity anti-drift assertions.
- `npm run lint && npm run typecheck` — the pipeline code conforms.

On a networked machine, the certification steps are `npm run
video:compositions` (ids list), then `npm run video:render` / `video:still`,
inspecting the outputs. Record the results in the audit document
(`docs/design/REMOTION-AUDIT.md`) before treating rendering as proven.

## Adding a composition

1. If it needs a new scene length, resolution, fps, or transition: add it to
   the token sources (`tokens/src/`) and run `npm run tokens:build` — the
   contract is generated, never hand-edited.
2. Derive every value through `videos/shared/reme-tokens.mjs`; composition
   files contain no literal fps/frame/duration numbers.
3. Register the `<Composition>` in `videos/remotion/Root.tsx` with the scene
   token as its id.
4. Extend `test/video-compositions.test.ts` so the new composition is covered
   by the offline certification, including anti-drift defaults if it mirrors
   site identity.
