# Cover prompts, read from the deployed artwork

Each entry records what the deployed WebP in `public/images/covers/` actually depicts, so the
prompt can be re-run later without the original conversation. Read the on-disk files first; do not
reconstruct a prompt from the post title.

The deployed set is not one house style. It is three, and regenerating a cover into the wrong family
is a visible regression:

| Family | Ground | Medium | Covers |
| --- | --- | --- | --- |
| **Clay diorama** | warm cream, soft studio shadow | 3D isometric miniatures, matte clay/plastic, terracotta + sage + slate + mustard | airflow, superset, n8n, nats, plane, polars, owasp, perspective |
| **Flat line** | warm cream, pale halo, soft ellipse shadow | flat vector, 2–3px charcoal stroke, muted fills, no text | gta6, posthog, read-a-repo, reproducing-benchmark, rustdesk, svelte, tooling, p-value |
| **Dark engraving** | near-black charcoal (#1b1a18) | fine engraved linework, amber + burnt-tomato glow, high contrast | heart-net, grape-berry, walnut |

Seven covers are `custom-vector` (`docs/writing/covers/*.svg`) and are the source of truth for the
flat-line family: posthog, readrepo, benchmark, rustdesk, svelte, tooling, pvalue. Regenerating those
as raster art discards an editable original — prefer editing the SVG.

---

## clay-diorama

### apache-airflow-review-should-you-use-it
> Isometric clay diorama on a warm cream ground: a terracotta wagon-wheel gear hub at centre with
> eight spokes, radiating black cable tracks that fan outward and connect small stacks of matte
> rectangular task cards (cream, terracotta, sage, charcoal) arranged in loops and branches. Soft
> diffuse studio shadow, shallow depth of field, no text, no logos.

### apache-superset-review-before-you-self-host
> Isometric clay diorama on warm cream: a glass-walled corner room built on stacked ochre plinths,
> containing floating ivory dashboard cards with pie and bar charts; blue-and-mustard network diagrams
> orbit outside; data pipes lead right into three dark server cubes; a black iron gate with a padlock
> stands at the foot of the steps. No text.

### n8n-review-before-you-automate
> Isometric clay diorama on warm cream: a coral envelope at left, a large terracotta gear at centre,
> arrow tracks flowing right to a coral cube, and a closed loop of grey rails carrying coral discs
> back into the gear; a small coral gate sits below the loop. Soft shadow, no text.

### nats-jetstream-review-before-you-ship
> Isometric clay diorama on warm cream: four black rails sweeping in from the left in converging
> curves, each carrying ivory envelope shapes; a pale-blue arch gate spans the middle; beyond it the
> rails split and one branch coils into a loop around a stacked ivory-and-terracotta storage drum.
> No text.

### plane-review-before-you-migrate
> Isometric clay diorama on warm cream: an ivory filing tray at lower left, a stone arch bridging to a
> large flat ivory work surface tiled with grids of blank project cards; a small slate-blue arch gate
> marks the entry point. Soft shadow, no text.

### polars-review-before-you-switch
> Isometric clay diorama on warm cream: a trellis of black posts and rails hung with translucent sage
> and pale-blue data cards; a blue plotted sheet flows beneath it like fabric, then threads through a
> row of dark-green and charcoal gate frames and emerges as a tidy stack of blue-green plates at
> right. No text.

### owasp-wstg-review-how-to-test
> Isometric clay diorama on torn cream paper: a transparent acrylic cube containing a layered
> application stack (paper panels, server racks, riser blocks); to its right a printed checklist with
> empty square bullets, a metal magnifying glass resting on it, a clay shield with a padlock, and a
> small barred gate with a padlock. No text.

### perspective-api-review-before-you-moderate
> Isometric clay diorama on warm cream: two faceted glass polyhedra — a small dodecahedron at left
> holding a tiny lavender-teal checkerboard, connected by a glass tube of teal dust to a larger
> glass cage at right enclosing a tall stack of thousands of thin checkerboard tiles. No text.

## flat-line

### gta6-emulator-review-verify-the-claim
> Pencil-and-wash illustration on textured cream paper: an open cardboard carton with "SOFTWARE"
> lettering, a large black magnifying glass held over its opening, a yellow warning triangle behind
> it, and a charcoal game controller with a frayed cable at right. Grain texture, no colour fills.

### posthog-review-before-you-self-host *(custom-vector — prefer editing the SVG)*
> Flat vector illustration on warm cream: an ivory panel of three rounded sage-green list rows at
> left, a thin black connector line through a mustard capsule into a terracotta spiky blob at right
> with a small teal dot. Charcoal stroke, pale sage halo, soft ellipse shadow.

### read-a-repository-before-you-run-it *(custom-vector)*
> Flat vector on warm cream: an open two-page document of grey text rules, overlaid at right by a
> magnifying glass whose lens holds a four-node graph in teal, terracotta, mustard and slate. Pale
> sage halo, soft ellipse shadow.

### reproducing-a-benchmark-that-did-not-survive *(custom-vector)*
> Flat vector on warm cream: two ivory timer cards side by side — the left holding a terracotta dial
> with a white clock hand, the right a slate-blue dial with a white slash — joined by a pale-green
> arrow. Mustard buttons on top. Pale sage halo, soft ellipse shadow.

### rustdesk-review-before-you-deploy *(custom-vector)*
> Flat vector on warm cream: two ivory monitor cards on stands, the left framed in slate blue and the
> right in sage, joined by a black line through a mustard shield holding a white keyhole. Pale sage
> halo, soft ellipse shadow.

### svelte-review-before-you-migrate *(custom-vector)*
> Flat vector on warm cream: a document card of grey text rules at left, a terracotta right-pointing
> triangle in the middle, and a UI card at right composed of a sage header bar and three
> rounded panels in mustard, slate blue and terracotta. Pale sage halo, ellipse shadow.

### tooling-notes-for-a-research-kit *(custom-vector)*
> Flat vector on warm cream: a document card of grey rules, a sage-green terminal card centred with a
> white chevron and underscore prompt, and a second document card at right topped by a mustard circle
> clip. Thin black connector line, pale sage halo, ellipse shadow.

### what-a-p-value-does-not-tell-you *(custom-vector)*
> Flat vector on warm cream: a charcoal horizontal axis and vertical y-axis, a sage-green bell curve,
> a vertical threshold line to the right of centre with the tail filled terracotta, and a mustard
> circle with a black exclamation mark above the tail. Pale sage halo, soft ellipse shadow.

## dark-engraving

### heart-net-architecture-benchmarks-edge-evidence
> Near-black charcoal ground, fine engraved linework: a side profile of a cow drawn as a network graph
> of amber and burnt-tomato nodes joined by glowing edges, with white topographic contour lines
> inside the body; a small orange microchip sits on a horizontal baseline beneath the legs.

### grape-berry-temperature-forecasting-cover
> Near-black charcoal, engraving style: a backlit amber grape cluster on the vine at left with a metal
> thermistor probe inserted into one berry; a low sun sits on a vineyard horizon; concentric arc rings
> with tick marks sweep right, crossed by a rising orange temperature trace.

### selective-walnut-vibration-harvesting-cover
> Near-black charcoal, engraving style: a walnut suspended from a slender stem at right, hanging from
> a branch that turns from botanical wood into a translucent stressed beam; sine waves travel along
> it, stress arcs glow at the stem junction, and a three-peak response curve with two dashed
> threshold lines floats behind.

## still-life

### notes-from-a-year-of-public-reading
> Photoreal editorial still life, warm window light, shallow depth of field: an open book of deckled
> handmade paper marked with loose grey, coral and mustard brushstrokes and thin ink rules (no legible
> words); vintage clothbound books in sage, rust and cream at right; a small kraft card of abstract
> marks leaning against them; a terracotta pot with a green seedling in front; fine gold thread looping
> across the desk. Blurred bookshelf and bright window behind.

---

## Re-running with RunComfy

The third column of the family table maps onto the skill's router: `clay-diorama` and `dark-engraving`
are photoreal-adjacent rendered looks → `blackforestlabs/flux-2-klein/9b/text-to-image` at
`width: 1536, height: 864, steps: 25`; `flat-line` is design/illustration → the same endpoint, or
`openai/gpt-image-2/text-to-image` at `size: "1536_1024"` if exact in-image text is ever wanted.
None of these prompts ask for text, because the deployed set carries none.
