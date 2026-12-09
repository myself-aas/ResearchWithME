# Isometric Explainer Video — Prompt Template

## Source

Based on the **Opus 5.5-Isometric Explainer Video** skill from YouMind
(`https://youmind.com/skills/isometric-explainer-video-oxwcVr6MriMyAE`) and
isometric explainer best practices from Pexo, Adori AI, and motion graphics
references.

## Core Principle

Turn a process, system, or concept into a captioned **isometric explainer**
with precise line tracing, component assembly, visible flows, and connected
camera moves. Every video follows the same locked visual system so the set
reads as one series.

## Isometric Projection Rules

1. **Fixed 30-degree angle** — all three axes at 120° apart, no vanishing point
2. **Parallel lines stay parallel** — far objects same size as near ones
3. **Top and two sides visible** — everything reads at once from one vantage
4. **Never tilt off-axis** — the instant parallel lines converge, the style
   reads as a mistake rather than a decision

## Visual Style (Locked Across All Videos)

| Element | Value |
|---------|-------|
| **Projection** | True isometric, 30° axes, orthographic (no perspective) |
| **Medium** | SVG line art rasterised to PNG frames |
| **Stroke** | Constant 2px, round caps and joins, non-scaling |
| **Palette** | 4 colours: ivory ground `#F2EDE4`, ink `#1C1C1E`, accent `#C93D0C`, soft line `#6B6B70` |
| **Fills** | White `#FFFFFF` faces, no gradients, no shadows |
| **Accent reserve** | `#C93D0C` reserved for the active/highlighted element only |
| **Grid** | Dot grid on the ground plane, 1.5px, `#D6D5D0` |
| **Typography** | Serif for headlines, sans for eyebrows and subtitles |
| **Camera** | Slow locked-angle push (≤3% scale), no pans that break the axis |

## Motion Law (Locked)

1. **Component assembly** — parts rise into place along the Z axis, bottom-up
   stagger, `easeOutCubic` 0.5–0.7s per element
2. **Flow animation** — packets/lines travel along connecting paths between
   components (not the components themselves). Movers travel along grid axes,
   `easeInOutSine` per leg
3. **Highlight sweep** — one accent sweep crosses the active element once per
   scene, `easeInOutSine`, 1.5s
4. **Camera** — locked angle, 3% scale push across the whole piece, never
   tilts
5. **Pacing** — 60–90 seconds at 130–150 wpm (slower than conversational).
   Our clips are 32 seconds, so narration is ~75 words

## Narration Script Template

Each video's narration follows this structure (75 words, 130–150 wpm):

```
[HOOK] [1 sentence — what this system is, 10–15 words]

[TOUR] [2–3 sentences — direct attention around the visible isometric scene,
25–35 words] Mention each component by name and what it does. The viewer can
already see the whole system, so the narration is a guided tour, not a reveal.

[FLOW] [1–2 sentences — describe what moves between the parts, 15–20 words]

[CLOSE] [1 sentence — the key takeaway or verdict, 10–15 words]
```

**Rules:**
- Write against a view where everything is visible at once
- Direct attention, don't introduce — the viewer sees the whole scene
- Use concrete nouns: "the scheduler wheel" not "the scheduling component"
- Match subtitles word-for-word with the narration
- No invented claims — lift facts from the post's own description and verdict

## Subtitle Rules

1. **Position**: bottom center, 46px, sans-serif, `#1C1C1E` on a semi-transparent
   ivory bar (`#F2EDE4` at 85% opacity)
2. **Max 2 lines** per caption, max 32 characters per line
3. **Sync**: each caption appears when its words are spoken, disappears 0.3s
   after
4. **No lettering on objects** — subtitles are the only text in the frame

## Audio

1. **TTS narration** — English, clear professional tone, 130–150 wpm
2. **No background music** — narration only (keeps the technical clarity)
3. **Audio format** — AAC in the final MP4, 192kbps

## Scene Structure (5 scenes × ~6.4 seconds = 32 seconds)

| Scene | Time | Content |
|-------|------|---------|
| 1 | 0–6.4s | Hook: system assembles from ground up |
| 2 | 6.4–12.8s | Component 1 highlighted, narration directs attention |
| 3 | 12.8–19.2s | Component 2 highlighted, flow between parts animated |
| 4 | 19.2–25.6s | Component 3 highlighted, flow continues |
| 5 | 25.6–32s | Close: full scene visible, verdict narration, hold |

## Template Variables

| Variable | Description |
|----------|-------------|
| `[SUBJECT]` | The system/concept being explained (e.g., "Apache Airflow's task orchestration") |
| `[COMPONENT_1]` | First key component and its role |
| `[COMPONENT_2]` | Second key component and its role |
| `[COMPONENT_3]` | Third key component and its role |
| `[FLOW]` | What moves between the components |
| `[VERDICT]` | The post's key takeaway or verdict |

## Why This Works

1. **Subject-first**: the narration leads with what the system is, as Meta AI
   recommends for image prompts — the same principle applies to video
2. **Consistent palette**: same 4-colour system across all videos for brand
   consistency
3. **Locked camera**: isometric angle never breaks, which is the single most
   important rule of the style
4. **Flows, not objects**: animating what moves between parts (not the parts
   themselves) is what makes isometric look correct
5. **Tour, not reveal**: the viewer sees the whole scene, so narration directs
   attention rather than introducing components
