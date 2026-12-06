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

## Scene contract

Five scenes, one clip, 32 s total. The scene list is frozen; only the copy and
which text card is used vary per post.

| # | id | length | shows | text source |
| --- | --- | --- | --- | --- |
| 1 | `cover` | 6 s | the post cover, drifting, headline typeset beside it | `title` |
| 2 | `claim` | 7 s | full-width card: headline over the post summary | `title` + `description` |
| 3 | `question` | 6 s | a chapter break — one question, large type | `faq[0].question` |
| 4 | `answer` | 7 s | the answer, with the question as a muted kicker | `faq[0].answer` |
| 5 | `verdict` | 6 s | the close: the author's verdict, headline as kicker | `## Verdict` |

**Every word on screen comes from the post.** Title, authored `description`, the
first authored FAQ pair, and the author's own Verdict paragraph. Nothing is
generated, summarised or paraphrased — this pipeline cannot invent a claim, and
that is a property of the construction, not a promise.

### Why an FAQ beat

A review post answers a question; showing the question before the answer is the
cheapest honest way to make 32 seconds feel structured. It also means the middle
of the film carries the author's own verification language rather than a narrator
inventing stakes.

## Block 1 — FRAME (frozen)

```
canvas     1920 × 1080, 16:9, 30 fps
duration   32.0 s (960 frames)
           cover 6 s + claim 7 s + question 6 s + answer 7 s + verdict 6 s
safe zone  all critical content inside the central 80%;
           nothing but backdrop within 60 px of any edge
ground     seamless warm ivory #F2EDE4, no horizon, no vignette
grid       cover plate occupies x∈[232,984]; text column x∈[1064,1688]
           plate is vertically centred on y=540
```

## Block 2 — MOTION (frozen)

Exactly three moves, in this order. No cuts, no transitions, no camera shake.

```
1  plate     scale 1.000 → 1.022 across scene 1, easing cubic-bezier(0.2, 0, 0, 1)
2  shadow    opacity 0.14 → 0.10, same curve, same span
3  sweep     one 220 px soft highlight per scene, 8 % ivory at peak, crossing
             over the scene's 20 %–70 % window, then holding off-frame
4  dissolve  cross-dissolve into each new scene, 0.48 s (14 f), ease-in
```

Everything else is static. The restraint is the identity: a viewer should be
able to play any two clips side by side and see the same breath. One sweep per
scene — never a loop — is what separates an editorial beat from a loading state.

The dissolve reuses the contract's own scene-transition value,
`motion.video.transitions.scene = 0.48s` in `tokens.video.json`, so it is
derived rather than invented.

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
plate        the post's deployed 1200 × 675 cover, re-encoded to PNG at 2×
             (1504 × 846) because librsvg cannot decode WebP, clipped to a 24 px
             radius on a soft elliptical contact shadow
headline     verbatim frontmatter `title`; scene 1 fits it in the 624 px text
             column at 4 lines max, scene 2 at 3 lines in the card
description  verbatim frontmatter `description`, 137–274 chars across the set
verdict      the `## Verdict` paragraph, stripped of markdown, links, and
             trailing page furniture, then clipped at a sentence boundary to
             ≤ 300 chars with an ellipsis
eyebrow      the post's primary tag, uppercased
```

### Auto-fit law

Fixed measure, fixed line cap, size steps down. Never wrap-then-overflow:

| element | chars/line | max lines | size | floor |
| --- | --- | --- | --- | --- |
| scene 1 headline | 22 | 4 | 56 | 40 |
| scene 2 headline | 40 | 3 | 60 | 42 |
| scene 2 body | 68 | 8 | 38 | 26 |
| scene 3 question | 30 | 4 | 80 | 48 |
| scene 4 answer | 62 | 6 | 40 | 26 |
| scene 5 verdict | 52 | 6 | 54 | 30 |

A hard character cut leaves a dangling clause, so long verdicts and answers are
clipped at a sentence boundary and terminated with an ellipsis. Three posts carry
1,300–1,460-character verdicts; without this step the close overflows the frame.

### Vertical rhythm law

Every text card uses the same sequential stack, not independent centring:

```
label baseline          contentTop + 22
kicker baseline         label baseline + 40      (only when a kicker exists)
first body baseline     contentTop + KICK_GAP + size * 0.78
rule                    last baseline + size * 0.42 + 18
contentTop              cardCentre - totalHeight / 2
```

Centring a height that omitted the label and the rule was the bug that pushed
every block high and left a void beneath it. Named gap constants
(`LABEL_GAP 30`, `KICK_GAP 62`, `RULE_GAP 38`) keep the four text scenes stacking
identically while their type scales differ.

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
6. **Render the set.** `npm run video:explainer`. Roughly 20 s per clip, 540 frames each.
7. **Wire the embed.** `<Video src="/videos/<slug>.mp4" poster="/images/covers/<slug>.webp"
   caption="…" title="…" />` immediately after the post's lead paragraph. The `Video` component
   already exists in `components/mdx/mdx-components.tsx` and reads the landscape-HD default from
   the generated token contract.
8. **Respect the publication lock.** Posts with `changed: false` in
   `docs/writing/revision-manifest.json` are SHA-256 pinned. Embedding into them requires
   flipping `changed` to `true` and recording a new `beforeSha256`. Decide this deliberately;
   it weakens the "source preserved byte-for-byte" guarantee for those posts.
9. **Gate.** `vitest run` → `npm run build` → `npm run check:site`. Confirm the videos land in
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

## Extending with Veo 3-1 (the `video-extend` route)

The `video-extend` skill routes to RunComfy's Google Veo 3-1 `extend-video`,
which continues an existing clip with consistent motion, lighting and identity.
Its endpoint and prompting rules are recorded here so the route is ready the
moment credentials exist.

```
endpoint   google-deepmind/veo-3-1/extend-video        (hero quality)
           google-deepmind/veo-3-1/fast/extend-video   (iteration)
invoke     runcomfy run google-deepmind/veo-3-1/extend-video \
             --input '{"video_url": "...", "prompt": "..."}' --output-dir ./out
exit codes 64 args · 65 schema · 69 upstream 5xx · 75 retryable · 77 not signed in
```

### The skill's four rules, restated as they apply to this series

1. **The source clip carries identity, lighting, framing and physics.** The
   prompt describes only what happens *next*. Re-describing the scene is the most
   common way an extend drifts.
2. **Anchor the camera explicitly.** "camera stays static" or "camera continues
   pushing in". Unanchored extends wander.
3. **One beat per call.** A beat is one change of attention, not one change of
   scene. Our five scenes are already five beats — an extend should lengthen a
   scene, never combine two.
4. **Chain 3–5 s at a time.** Identity drift accumulates per generation, so long
   chains degrade. A 32 s film built from chained extends needs re-anchoring.

### Continuation prompts for this series

Written against the frozen FRAME/MOTION/TYPE contract, so if Veo becomes
reachable they extend the existing films rather than starting a new style.

```
# beat 1 -> 2  (cover into claim)
camera stays static. the cover plate continues its slow drift and settles;
the text block fades to the next card without moving the frame.

# any scene -> next scene
camera stays static. one soft highlight finishes its pass left to right,
then the current card cross-dissolves to the next at the same position.
no new objects enter the frame; palette and lighting unchanged.

# lengthening a held card
camera stays static. nothing new happens; the existing type holds perfectly
still while the backdrop's soft shadow settles a little further.
```

The third prompt is the useful one: a held card is the only thing Veo can extend
without inventing content, and inventing content is exactly what this series
forbids. Extending to add *motion* would mean hand-waving over author text.

### Why it cannot run here

`runcomfy` binary absent, `RUNCOMFY_TOKEN` absent, no `~/.config/runcomfy/token.json`,
and `model-api.runcomfy.net` returns HTTP 000 from this sandbox. The skill ships
no supporting-files directory. So the extension was executed locally instead:
durations and frame counts were raised (18 s / 540 f -> 32 s / 960 f) and two
new scenes were added from authored content. See
`videos/3d-shorts/build-explainer.mjs`.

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
