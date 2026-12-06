# 3D cover system — reusable prompt template

A locked, reproducible pipeline for rendering editorial cover art as 3D objects. The goal is
**uniformity**: all 20 covers must read as frames from one photo shoot. Only the hero object changes.

Governing skill: `banner-design` (nextlevelbuilder/ui-ux-pro-max-skill), 3D/Sculptural art
direction, 16:9 hero format. Composition obeys that skill's safe-zone rule: critical content in
the central 70–80%, nothing within 50–100 px of any edge.

---

## Why this template is structured as blocks

Image models drift. If you supply one prose paragraph per cover, each render invents its own camera,
its own backdrop warmth, its own shadow softness, and the set stops looking like a set. The fix is to
split the prompt into a **verbatim LOCK block** that never changes and a **SUBJECT slot** that is the
only thing that varies. Every prompt in the set is `LOCK + SUBJECT + NEGATIVE`, concatenated in that
order with identical punctuation. That is what makes the pattern identical rather than merely similar.

## Block 1 — LOCK (paste verbatim, never edit per-cover)

```
3D editorial cover render, 16:9 landscape, single hero object. Seamless warm ivory studio
backdrop (#F2EDE4) sweeping into an infinite floor, no horizon line. Three-point softbox
lighting: large diffused key at 45 degrees upper-left, low fill from camera-left lifting
shadows to 25 percent, crisp rim light from upper-right separating the silhouette. Matte
clay and soft-touch resin materials with subtle subsurface scattering and fine surface
grain; satin finish, no gloss, no chrome, no mirror. Controlled palette only: terracotta
#C4633F, sage #8A9A7B, slate #4A5A6A, mustard #D9A441, charcoal #2E2E2E, ivory #F5F0E8.
Camera: 3/4 isometric elevation about 22 degrees above the ground plane, 50mm equivalent,
slight top-down perspective, object centred in the middle 70 percent of the frame with
generous negative space in the lower third. Soft elliptical contact shadow directly beneath
the object, tight falloff, no hard cast shadows, no coloured bounce. Shallow depth of field
at f/8 with the hero object fully sharp. Editorial magazine quality, physically accurate
light transport, clean studio photography, no text.
```

## Block 2 — SUBJECT slot (the only per-cover variation)

Write the subject in **structural** language — what the object *is* and how it is built — never in
atmosphere language. From the `layer-3d` skill: "3D prompts reward structural language and ignore
atmosphere… Name the form: overall silhouette, proportions, how parts join, surface material, and the
level of detail." Words like *beautiful*, *dramatic*, *moody* belong to image prompts and here they
only add noise.

Template for the slot:

```
Subject: a single [FORM] built from [PARTS AND JOINERY], proportioned [RATIO], surfaced in
[MATERIAL ASSIGNMENT], showing [DETAIL LEVEL]. [OPTIONAL: one glass or translucent element.]
```

## Block 3 — NEGATIVE (paste verbatim, never edit per-cover)

```
No text, no letters, no numbers, no logos, no watermarks, no user interface, no flat vector
illustration, no line art, no pencil sketch, no dark background, no gradients on the backdrop,
no busy detail in the corners, no duplicate objects, no cropped edges, no human hands.
```

## Step-by-step execution

1. **Fix the canvas.** 16:9. Render at 1536×864 so the downscale to 1200×675 lands cleanly on pixel
   grid; never render smaller than the delivery size.
2. **Compose three blocks.** `LOCK` + `SUBJECT` + `NEGATIVE`. No edits to LOCK or NEGATIVE — that is
   the whole contract. Editing the LOCK block per cover is the single most common way a unified set
   falls apart.
3. **Render one cover.** Inspect before batching. Check: backdrop value matches #F2EDE4, key light is
   upper-left, exactly one contact shadow, hero centred, lower third clear.
4. **Batch the rest.** A failure at step 3 costs one render; a failure discovered at step 20 costs
   twenty.
5. **Normalise.** Convert with `sharp`: `.resize(1200, 675, { fit: 'cover', position: 'attention' })`
   → `.webp({ quality, effort: 6 })`, stepping quality down from 88 in increments of 3 until the file
   is ≤150 KB. Never let the encoder do the framing — `fit: cover` on an already-16:9 source is a no-op,
   so a crop here means the render was off-ratio.
6. **Verify mechanically.** For each file assert `width === 1200`, `height === 675`,
   `format === 'webp'`, `bytes ≤ 150_000`, and that all 20 SHA-256 hashes are distinct.
7. **Gate.** `vitest run` (editorial test enforces dims/size/uniqueness) → `npm run build` →
   `npm run check:site`. Refresh `publication-manifest.json` byte counts.

## Advanced techniques that actually move the result

**Make the palette a hard constraint, not a suggestion.** Listing six hex values with a "controlled
palette only" clause constrains the model far more tightly than naming colours in prose. It is the
cheapest way to keep twenty independent renders on one colour story.

**Specify lighting by ratio, not by adjective.** "Fill lifting shadows to 25 percent" and "rim light
from upper-right separating the silhouette" are measurable; "dramatic lighting" is not, and the model
will interpret it differently every time.

**Name the elevation in degrees.** "22 degrees above the ground plane" holds across renders. "Isometric"
alone does not — models drift between 15° and 45°, and the set looks tilted.

**Reserve the lower third on purpose.** The banner-design safe-zone rule puts critical content in the
central 70–80%. Keeping the lower third empty means the covers survive being cropped by card layouts
and social previews without decapitating the hero object.

**Use one translucent element as the only allowed gloss.** Matte everywhere plus exactly one glass part
gives the eye a single highlight to land on. All-matte reads flat; all-glossy reads like a toy advert.

**Constrain thin geometry.** From `layer-3d`: thin protrusions, chains, cloth and hair are where 3D
fails. Where a subject needs a thin element, thicken it deliberately in the prompt ("slender but solid
rod, minimum 3 percent of object width") rather than hoping.

**Do not describe reflections, caustics, or ambient occlusion.** They follow from the material and
lighting clauses you already set, and naming them invites the model to overdo them.

## Subject slots for the deployed set

Each line is the SUBJECT block only; wrap with LOCK and NEGATIVE per above.

| # | Cover | SUBJECT slot |
| --- | --- | --- |
| 1 | apache-airflow | A wagon-wheel gear hub with eight spokes, black cable tracks radiating outward to small stacked card piles in cream, terracotta, sage and charcoal, arranged as a closed loop around the hub. |
| 2 | apache-superset | A glass-walled corner room on stacked ochre plinths, floating ivory dashboard slabs inside holding abstract pie and bar forms, pipe runs to three charcoal server cubes, a padlocked iron gate at the base. |
| 3 | n8n | A coral envelope at left, a terracotta gear at centre, a coral cube at right, joined by black cable runs, with a closed grey rail loop carrying coral discs beneath. |
| 4 | nats-jetstream | Four black rails converging from the left, each carrying ivory envelope forms, passing through a pale-blue arch gate, one branch coiling around a stacked ivory-and-terracotta drum at right. |
| 5 | plane | An ivory filing tray at lower left holding neat card stacks, a stone arch bridging to a large flat work surface tiled with a grid of small cream, sage and slate cards, a slate arch gate at the entry. |
| 6 | polars | A trellis of black posts hung with translucent sage and pale-blue data cards, over a blue plotted ribbon that threads through three charcoal and green gate frames into a stack of blue-green plates. |
| 7 | owasp-wstg | A transparent acrylic cube enclosing a layered stack of paper panels and small charcoal server racks, beside a blank checklist card, a clay shield with a keyhole and a barred gate with a padlock. |
| 8 | perspective-api | A small faceted glass polyhedron holding a lavender-teal checkerboard, joined by a glass tube of teal granules to a large faceted cage enclosing a tall stack of thin checkerboard plates. |
| 9 | gta6-emulator | An open cardboard carton, a magnifying glass held above its opening, a mustard warning triangle behind, a charcoal controller with a coiled cable at right. |
| 10 | posthog | An ivory rounded panel holding three sage rows, a single charcoal connector line passing through a mustard capsule into a terracotta spiked sphere at right. |
| 11 | read-a-repository | An open two-page document of grey ruled lines, overlaid by a magnifying glass whose lens encloses a four-node graph in teal, terracotta, mustard and slate. |
| 12 | reproducing-a-benchmark | Two ivory timer cards side by side, the left with a terracotta dial and a raised hand, the right with a slate dial and a pale slash, joined by a sage arrow. |
| 13 | rustdesk | Two ivory monitor slabs on stands, the left framed slate and the right framed sage, joined through a mustard shield holding a keyhole. |
| 14 | svelte | A document card of grey ruled lines at left, a terracotta right-pointing wedge at centre, a UI card at right made of a sage header bar over mustard, slate and terracotta panels. |
| 15 | tooling-notes | A document card of grey rules, a sage terminal slab bearing a white chevron and underscore, a second document card topped by a mustard circular clip, joined by a thin connector. |
| 16 | what-a-p-value | A charcoal axis with a sage bell curve, a vertical threshold rod right of centre with the tail region raised in terracotta, a mustard disc with a raised exclamation mark above it. |
| 17 | heart-net | A cow in side profile built from dozens of small glowing amber nodes joined by raised edges, pale contour ridges tracing the body, a small orange microchip on a baseline below the hooves. |
| 18 | grape-berry | A backlit amber grape cluster on a vine with a slender metal probe inserted into one berry, concentric arc rings with tick marks sweeping right, a rising orange trace crossing them. |
| 19 | walnut | A walnut suspended from a slender stem on a branch that turns into a translucent stressed beam, sine ridges along the beam, stress arcs at the junction, a three-peak response ridge behind. |
| 20 | notes-from-a-year | An open book of deckled paper with abstract grey, coral and mustard marks, a row of clothbound books at right, a kraft card leaning against them, a terracotta pot with a seedling, fine gold thread looping across. |

## Known limits of this environment

`meshy-3d-generation`, `layer-3d` and `threejs-image-generator` were installed and read, but none can
execute here: their APIs (`api.meshy.ai`, `api.layer.ai`, `generativelanguage.googleapis.com`) return
HTTP 000 from this sandbox, and no `MESHY_API_KEY`, `LAYER_API_KEY` or `GEMINI_API_KEY` exists, nor the
`meshy` CLI or `uv` runtime. Those three skills produce *meshes* and *textures*; a mesh still needs a
renderer to become a flat cover image, and no renderer is available. This template therefore renders
through the runtime's authorized image generator, which is the path `banner-design` explicitly permits
for visuals. Re-running through Meshy or Layer would require credentials and network access, and would
still need a render stage afterward.
