# Hyper-Realistic Cover Image Prompt Template

## Design Principles (from Meta AI Image Prompt Best Practices)

Every cover image follows the same structural template to ensure **brand consistency**
across all posts. The template embeds the seven key factors that produce better AI
image results: **subject, action, style, background, color, framing, and mood**.

## Template

```
Hyper-realistic 3D render, wide-shot, centered composition. [SUBJECT], [DETAIL 1],
[DETAIL 2]. Deep charcoal background, warm amber and brand-orange accent lighting,
soft directional key light from upper left, subtle rim lighting, volumetric haze.
High dynamic range, 8K resolution, photorealistic detail, polished editorial
technical aesthetic, professional and refined mood. No text, no watermark.
```

## Template Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `[SUBJECT]` | The main subject — the "anchor" of the image. Lead with this. | "interconnected modular task blocks arranged in a circular scheduling wheel" |
| `[DETAIL 1]` | Primary supporting element that reinforces the subject. | "with separate glowing worker lanes branching outward" |
| `[DETAIL 2]` | Secondary element that adds context or narrative depth. | "connected by luminous data flow pathways" |

## Fixed Elements (identical across all covers)

These elements are locked to guarantee visual consistency:

- **Style**: `Hyper-realistic 3D render` — photorealistic quality with clean rendering
- **Framing**: `wide-shot, centered composition` — the subject is always the focal point
- **Background**: `Deep charcoal background` — consistent dark canvas for all covers
- **Color palette**: `warm amber and brand-orange accent lighting` — consistent warm tones
- **Lighting**: `soft directional key light from upper left, subtle rim lighting, volumetric haze`
- **Technical quality**: `High dynamic range, 8K resolution, photorealistic detail`
- **Mood**: `polished editorial technical aesthetic, professional and refined mood`
- **Constraints**: `No text, no watermark` — clean output with no rendered text

## Why This Works

1. **Subject first**: The prompt leads with the subject (the "anchor"), as Meta AI
   recommends. Generators weight the beginning of a prompt more heavily.
2. **Specific, concrete nouns**: "interconnected modular task blocks" instead of
   "a workflow" — concrete descriptions produce sharper, more accurate results.
3. **Consistent color palette**: Same amber/orange/charcoal palette across all
   covers achieves brand consistency, as recommended by Meta AI.
4. **Named lighting**: "soft directional key light from upper left" is a concrete,
   real-world lighting description — not vague terms like "beautiful lighting."
5. **Clear style and medium**: "Hyper-realistic 3D render" tells the model exactly
   what visual treatment to apply.
6. **Negative constraints**: "No text, no watermark" prevents common AI image
   failure points.
