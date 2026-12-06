# 3D explainer shorts — reusable prompt & render template

A locked pipeline that turns each post's existing 3D cover into a short, silent, loopable
explainer clip embedded inside the post. Every video in the set must be indistinguishable in
design language: same frame, same grid, same type, same motion law. Only the artwork and the
title line change.

Governing skill: `ai-video-generation` (101-skills/superpowers). See **Environment** below for
why its `belt` / inference.sh route cannot run here and what runs instead.

---

## Why this template is block-structured

A generative video model asked twenty times for "an explainer for this post" returns twenty
different videos: different camera, different pacing, different typography, different aspect
handling. The same failure mode as the cover set, and the same fix. Split the specification into
a **frozen FRAME block**, a **frozen MOTION block**, a **frozen TYPE block**, and a single
**SCENE slot** that varies per post. Concatenate in that order every time.

The frame and motion blocks are *code*, not prose, so they cannot drift. That is the difference
between a set that looks related and a set that looks deliberate.

## Block 1 — FRAME (frozen)

```
canvas     1920 × 1080, 16:9, 30 fps
duration   5.0 s  (150 frames) — scene token `citation-end-card`
safe zone  all critical content inside the central 80%;
           nothing but backdrop within 60 px of any edge
ground     seamless warm ivory #F2EDE4, no horizon, no vignette
grid       cover plate occupies x∈[232,984]; text column x∈[1064,1688]
           plate is vertically centred on y=540
```

## Block 2 — MOTION (frozen)

Exactly three moves, in this order. No cuts, no transitions, no camera shake.

```
1  plate     scale 1.000 → 1.022 over 0–150 f, easing cubic-bezier(0.2, 0, 0, 1)
2  shadow    opacity 0.14 → 0.10, same curve, same span
3  sweep     a 220 px soft highlight, 8 % ivory at peak, crosses the plate
             left→right over 30–105 f, then holds off-frame
```

Everything else is static. The restraint is the identity: a viewer should be able to play any two
clips side by side and see the same breath.

## Block 3 — TYPE (frozen)

```
headline  Newsreader (repo variable font), 62 px, colour #1C1C1E, line-height 1.12,
          max 3 lines, wrapped to the text column, no hyphenation
eyebrow   Inter (repo variable font), 22 px, letter-spacing 0.14em, uppercase,
          colour #C93D0C — the post's tag or section, max 24 characters
rule      3 px bar, #C93D0C, 72 px wide, 28 px below the headline block
wordmark  Inter 18 px, #1C1C1E at 55 % opacity, bottom-left of the text column
```

No text of any kind is allowed inside the art plate. Text lives only in the text column. This
keeps the art reusable and the typography editable.

## Block 4 — SCENE slot (the only per-post variation)

```
plate      the post's deployed 1200 × 675 cover WebP, scaled to 752 × 423 and
           clipped to a 24 px radius, sitting on a soft elliptical contact shadow
headline   ≤ 90 characters, sentence case, verbatim from the post title
eyebrow    the post's primary tag, uppercased
```

## Step-by-step execution

1. **Resolve fonts.** librsvg in this sandbox has zero system fonts. Embed the repo's
   `public/fonts/*.woff2` as base64 `@font-face` inside the SVG. Verify by rasterising one frame
   and checking the glyphs are not fallback boxes.
2. **Build the master SVG.** One template function, four blocks above, `{{SLOT}}` substitution for
   plate/title/eyebrow. Never fork the template per post.
3. **Rasterise frames.** `sharp(Buffer.from(svg)).png()` per frame. 150 frames per clip.
   Rasterising is the only per-frame cost; it is CPU-bound and deterministic.
4. **Encode.** Pipe the PNG byte stream into the Remotion-bundled ffmpeg:
   `-r 30 -f image2pipe -s 1920x1080 -vcodec png -i - -c:v libx264 -pix_fmt yuv420p -crf 23
   -movflags +faststart`. No browser, no network. See **Environment**.
5. **Emit a poster.** The cover WebP is the poster — never generate a second still.
6. **Wire the embed.** `<Video src="/videos/<slug>.mp4" poster="/images/covers/<slug>.webp"
   caption="…" title="…" />` immediately after the post's lead paragraph. The `Video` component
   already exists in `components/mdx/mdx-components.tsx` and reads the landscape-HD default from
   the generated token contract.
7. **Respect the publication lock.** Posts with `changed: false` in
   `docs/writing/revision-manifest.json` are SHA-256 pinned. Embedding into them requires
   flipping `changed` to `true` and recording a new `beforeSha256`. Decide this deliberately;
   it weakens the "source preserved byte-for-byte" guarantee for those posts.
8. **Gate.** `vitest run` → `npm run build` → `npm run check:site`. Confirm the videos land in
   `public/videos/` and are served, and that total added weight stays sane.

## Advanced techniques that actually move the result

**Freeze motion in code, not in adjectives.** "Slow cinematic push" is unrepeatable. A cubic-bezier
token applied over a fixed frame span is exact, and it is the same token the site's design system
already declares (`motion.easing.*` in `tokens.video.json`). Derive from the contract; do not
invent.

**Give the highlight a fixed traversal window, not a loop.** A sweep that runs 30→105 f and then
stays off-frame reads as intentional. A looping shimmer reads as a loading state.

**Draw the text column as a real grid.** Fixed x-bounds for plate and text, both centred on y=540,
mean twenty clips interleave cleanly in a feed and no title ever wraps into the art.

**Cap the headline at three lines at 62 px.** Wrapping is the one thing that varies most between
posts with long titles. Measure the wrap at build time and fail the render if it exceeds three
lines, rather than discovering it visually.

**Keep the plate at its native aspect.** 752 × 423 is exactly 1200 × 675 at 0.6267. Any other
number letterboxes the art or crops it.

**Encode once, at CRF 23, yuv420p, faststart.** `yuv420p` for broad decoder support, `faststart`
so the moov atom precedes the payload and the clip begins without a full download. A 5 s 1080p
clip of near-static art sits comfortably under 500 KB.

**Prefer a silent clip.** The skill's models can emit audio, but an explainer short inside a
reading column that makes noise unprompted is hostile. Silent, muted-capable, `playsInline`.

## Environment — what actually runs here

The `ai-video-generation` skill drives 40+ models through the inference.sh `belt` CLI. That route
is unavailable in this sandbox, verified rather than assumed:

| Requirement | State |
| --- | --- |
| `belt` CLI | absent |
| `api.inference.sh`, `inference.sh` | HTTP 000 |
| credentials | none in env |
| `npm view @inference-sh/cli` | 404 — not a published npm package |
| Remotion bundled browser | `remotion.media` ECONNRESET, cannot download |
| system `ffmpeg` | absent |
| **`@remotion/compositor-linux-x64-gnu/ffmpeg`** | **present, ffmpeg 7.1, libx264 + libvpx-vp9 + aac** |

So the encode path is the Remotion compositor's bundled ffmpeg — the same binary the repo's own
`videos/` pipeline resolves through `getExecutablePath()`. Frames are composed in Node with
`sharp` instead of a headless browser. That is a **deterministic motion-graphics** implementation,
not text-to-video or image-to-video synthesis: it animates the real cover art under a locked
motion law and renders exactly the same 150 frames every run.

Wiring the skill's real models later needs `belt login` plus network access to inference.sh, and
the prompt blocks above transfer directly — LOCK-equivalent frame/motion/type blocks, one scene
slot per post.
