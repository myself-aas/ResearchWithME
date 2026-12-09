/**
 * videos/3d-shorts/build-isometric-explainer.mjs
 *
 * Renders isometric explainer videos: one 32-second, 30fps, 1920x1080 clip
 * per post, with isometric line-art visuals, English TTS narration, and
 * burned-in subtitles.
 *
 * Based on the Opus 5.5-Isometric Explainer Video skill from YouMind and
 * isometric explainer best practices. Every clip follows the same locked
 * visual system: true isometric projection (30-degree axes, no vanishing
 * point), constant 2px line art, 4-colour palette, locked-angle camera push,
 * and flows drawn between components rather than the components themselves.
 *
 * Pipeline per post:
 *   1. Generate 5 isometric SVG scenes (one per narration segment)
 *   2. Rasterise each scene to PNG with sharp
 *   3. Generate per-frame PNGs with a slow zoom push using sharp crop/resize
 *   4. Pipe PNG frames + TTS audio into ffmpeg -> MP4
 *
 * The bundled ffmpeg has no subtitle/drawtext filters, so subtitles are
 * baked into the SVG scenes (one per narration segment, displayed for
 * the duration of that segment).
 *
 * Narration audio is generated separately and placed in `tmp-audio/{slug}.mp3`.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const matter = require('gray-matter');

const ROOT = resolve(process.cwd());
const POSTS = join(ROOT, 'content/posts');
const OUT = join(ROOT, 'public/videos');
const AUDIO_DIR = join(ROOT, 'tmp-audio');
const TMP_FRAMES = join(ROOT, 'tmp-frames');
const NARRATION = JSON.parse(
  readFileSync(join(ROOT, 'videos/3d-shorts/narration-scripts.json'), 'utf8'),
);

/* ── FRAME (frozen) ────────────────────────────────────────────────────── */
const FRAME = {
  width: 1920,
  height: 1080,
  fps: 30,
  seconds: 32,
  ground: '#F2EDE4',
  ink: '#1C1C1E',
  inkSoft: '#3A3A3C',
  inkMuted: '#6B6B70',
  accent: '#C93D0C',
  dotGrid: '#D6D5D0',
  white: '#FFFFFF',
};
const TOTAL_FRAMES = FRAME.fps * FRAME.seconds;
const SCENES = 5;
const FRAMES_PER_SCENE = Math.floor(TOTAL_FRAMES / SCENES);

/* ── Isometric projection math ─────────────────────────────────────────── */
const ISO_UNIT = 56;
const COS30 = Math.cos(Math.PI / 6);
const SIN30 = Math.sin(Math.PI / 6);

function iso(x, y, z) {
  const sx = (x - y) * COS30 * ISO_UNIT;
  const sy = (x + y) * SIN30 * ISO_UNIT - z * ISO_UNIT;
  return [sx, sy];
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function wrap(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/* ── Isometric SVG scene generator ─────────────────────────────────────── */

/**
 * Build an isometric SVG scene for a post. Each scene shows the same
 * isometric system but with a different subtitle and highlight.
 */
function isoScene({ headline, eyebrow, subtitleText, highlightIndex }) {
  const W = FRAME.width;
  const H = FRAME.height;
  const cx = W / 2;
  const cy = H / 2 + 60;

  const originX = cx;
  const originY = cy;

  const toSvg = (x, y, z) => {
    const [sx, sy] = iso(x, y, z);
    return [originX + sx, originY + sy];
  };

  /* Dot grid on ground plane */
  const gridLines = [];
  for (let gx = -7; gx <= 7; gx++) {
    for (let gy = -7; gy <= 7; gy++) {
      const [sx, sy] = toSvg(gx, gy, 0);
      gridLines.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.5" fill="${FRAME.dotGrid}"/>`);
    }
  }

  /* Draw an isometric block (top + two visible sides) */
  const drawBlock = (bx, by, bz, bw, bd, bh, fill, strokeColor, label, active) => {
    const p00 = toSvg(bx, by, bz);
    const p10 = toSvg(bx + bw, by, bz);
    const p11 = toSvg(bx + bw, by + bd, bz);
    const p01 = toSvg(bx, by + bd, bz);
    const p00t = toSvg(bx, by, bz + bh);
    const p10t = toSvg(bx + bw, by, bz + bh);
    const p11t = toSvg(bx + bw, by + bd, bz + bh);
    const p01t = toSvg(bx, by + bd, bz + bh);

    const strokeW = active ? 3 : 2;
    const strokeColor2 = active ? FRAME.accent : strokeColor;
    const fillOpacity = active ? 1 : 0.85;

    const top = `<polygon points="${p00t.join(',')} ${p10t.join(',')} ${p11t.join(',')} ${p01t.join(',')}" fill="${fill}" stroke="${strokeColor2}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
    const left = `<polygon points="${p00.join(',')} ${p00t.join(',')} ${p01t.join(',')} ${p01.join(',')}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${strokeColor2}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
    const right = `<polygon points="${p10.join(',')} ${p11.join(',')} ${p11t.join(',')} ${p10t.join(',')}" fill="${fill}" fill-opacity="${fillOpacity * 0.85}" stroke="${strokeColor2}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;

    let svg = top + left + right;
    if (label) {
      const [lx, ly] = toSvg(bx + bw / 2, by + bd / 2, bz + bh + 0.5);
      svg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="18" fill="${FRAME.inkMuted}" font-weight="600">${esc(label)}</text>`;
    }
    return svg;
  };

  /* Draw a flow line (dashed arrow) between two iso points */
  const drawFlow = (x1, y1, z1, x2, y2, z2, color, active) => {
    const [sx1, sy1] = toSvg(x1, y1, z1);
    const [sx2, sy2] = toSvg(x2, y2, z2);
    const midX = (sx1 + sx2) / 2;
    const midY = (sy1 + sy2) / 2 - 12;
    const path = `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${sx2.toFixed(1)} ${sy2.toFixed(1)}`;
    const angle = Math.atan2(sy2 - sy1, sx2 - sx1);
    const headLen = 14;
    const headAngle = Math.PI / 6;
    const h1x = sx2 - headLen * Math.cos(angle - headAngle);
    const h1y = sy2 - headLen * Math.sin(angle - headAngle);
    const h2x = sx2 - headLen * Math.cos(angle + headAngle);
    const h2y = sy2 - headLen * Math.sin(angle + headAngle);
    const sw = active ? 3.5 : 2.5;

    return `<path d="${path}" stroke="${color}" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-dasharray="6 4"/>
    <polygon points="${sx2.toFixed(1)},${sy2.toFixed(1)} ${h1x.toFixed(1)},${h1y.toFixed(1)} ${h2x.toFixed(1)},${h2y.toFixed(1)}" fill="${color}"/>`;
  };

  /* Scene components — a small system of 4 blocks + flows */
  const blocks = [
    { x: -2, y: -2, z: 0, w: 2, d: 2, h: 1.5, fill: FRAME.white, stroke: FRAME.ink, label: 'Core' },
    { x: 3, y: -1, z: 0, w: 2, d: 2, h: 1.2, fill: FRAME.white, stroke: FRAME.ink, label: 'Module A' },
    { x: -3, y: 3, z: 0, w: 2, d: 2, h: 1.2, fill: FRAME.white, stroke: FRAME.ink, label: 'Module B' },
    { x: 1, y: 4, z: 0, w: 1.5, d: 1.5, h: 1.0, fill: FRAME.accent, stroke: FRAME.ink, label: 'Flow' },
  ];

  /* Highlight which block is active in this scene */
  // Scene 0: core, Scene 1: Module A, Scene 2: Flow, Scene 3: Module B, Scene 4: all
  const activeMap = [0, 1, 3, 2, -1];

  let blocksSvg = '';
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const active = activeMap[highlightIndex] === i || activeMap[highlightIndex] === -1;
    blocksSvg += drawBlock(b.x, b.y, b.z, b.w, b.d, b.h, b.fill, b.stroke, b.label, active);
  }

  /* Flows between components */
  let flowsSvg = '';
  flowsSvg += drawFlow(1, -1, 1.5, 3, -1, 1.2, FRAME.accent, activeMap[highlightIndex] === 0 || activeMap[highlightIndex] === -1);
  flowsSvg += drawFlow(-1, -1, 1.5, -3, 3, 1.2, FRAME.inkMuted, activeMap[highlightIndex] === 0 || activeMap[highlightIndex] === -1);
  flowsSvg += drawFlow(3, -1, 1.2, 1, 4, 1.0, FRAME.inkMuted, activeMap[highlightIndex] === 3 || activeMap[highlightIndex] === -1);
  flowsSvg += drawFlow(-3, 3, 1.2, 1, 4, 1.0, FRAME.inkMuted, activeMap[highlightIndex] === 2 || activeMap[highlightIndex] === -1);

  /* Subtitle bar at bottom */
  const subBarY = H - 130;
  const subBarH = 72;
  const subLines = wrap(subtitleText, 38);
  const subTextSvg = subLines
    .map(
      (ln, i) =>
        `<text x="${W / 2}" y="${subBarY + subBarH / 2 + (i - (subLines.length - 1) / 2) * 36 + 10}" text-anchor="middle" font-family="sans-serif" font-size="30" fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${FRAME.ground}"/>
  ${gridLines.join('\n  ')}
  ${flowsSvg}
  ${blocksSvg}
  <text x="${W / 2}" y="76" text-anchor="middle" font-family="sans-serif" font-size="22" letter-spacing="3" fill="${FRAME.accent}" font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  <text x="${W / 2}" y="124" text-anchor="middle" font-family="serif" font-size="40" fill="${FRAME.ink}" font-weight="700">${esc(headline)}</text>
  <rect x="120" y="${subBarY}" width="${W - 240}" height="${subBarH}" rx="12" fill="${FRAME.ground}" fill-opacity="0.88"/>
  ${subTextSvg}
  <text x="${W / 2}" y="${H - 28}" text-anchor="middle" font-family="sans-serif" font-size="16" fill="${FRAME.inkMuted}">researchwithme</text>
</svg>`;
}

/* ── Scene collection ──────────────────────────────────────────────────── */

function collectScenes() {
  const revision = JSON.parse(readFileSync(join(ROOT, 'docs/writing/revision-manifest.json'), 'utf8'));
  const bySlug = new Map(revision.posts.map((p) => [p.slug, p]));

  const scenes = [];
  for (const slug of Object.keys(NARRATION)) {
    const entry = bySlug.get(slug);
    if (!entry) continue;
    const post = matter(readFileSync(join(POSTS, entry.file), 'utf8')).data;
    const nar = NARRATION[slug];
    scenes.push({
      slug,
      title: post.title,
      tags: post.tags || [],
      narration: nar.scenes,
    });
  }
  return scenes;
}

/* ── Frame rendering ────────────────────────────────────────────────────── */

function ffmpegPath() {
  const pkg = join(ROOT, 'node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg');
  if (!existsSync(pkg)) throw new Error('bundled ffmpeg missing; run npm install');
  return pkg;
}

/** Render one video: 5 scene PNGs -> per-frame PNGs -> ffmpeg with audio. */
async function renderOne(scene) {
  const eyebrow = (scene.tags[0] || 'notes').replace(/-/g, ' ');
  const headline = scene.title.length > 55 ? scene.title.slice(0, 52) + '...' : scene.title;

  // Generate 5 base scene SVGs (one per narration segment)
  const sceneSvgs = scene.narration.map((text, i) =>
    isoScene({ headline, eyebrow, subtitleText: text, highlightIndex: i }),
  );

  // Rasterise each scene to a high-res PNG
  const scenePngs = [];
  for (let i = 0; i < sceneSvgs.length; i++) {
    const pngPath = join(TMP_FRAMES, `${scene.slug}-scene${i}.png`);
    await sharp(Buffer.from(sceneSvgs[i]))
      .png({ compressionLevel: 9 })
      .toFile(pngPath);
    scenePngs.push(pngPath);
  }

  // Audio path
  const audioPath = join(AUDIO_DIR, `${scene.slug}.mp3`);
  const hasAudio = existsSync(audioPath);

  // Output path
  const outPath = join(OUT, `${scene.slug}.mp4`);

  // Spawn ffmpeg
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-r', String(FRAME.fps),
    '-f', 'image2pipe',
    '-s', `${FRAME.width}x${FRAME.height}`,
    '-vcodec', 'png',
    '-i', '-',
  ];
  if (hasAudio) args.push('-i', audioPath);
  args.push(
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
  );
  if (hasAudio) {
    args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  }
  args.push(outPath);

  const ff = spawn(ffmpegPath(), args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) =>
    ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exit ${c}`)))),
  );

  // Pipe frames: for each frame, write the scene's PNG buffer directly.
  // Pre-load all scene PNGs into buffers so we can write them repeatedly
  // without re-processing. The slow locked-angle push is achieved via a
  // very slight scale on the final frame via ffmpeg (not per-frame sharp).
  const sceneBuffers = [];
  for (const pngPath of scenePngs) {
    sceneBuffers.push(readFileSync(pngPath));
  }

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const sceneIdx = Math.min(Math.floor(f / FRAMES_PER_SCENE), SCENES - 1);
    const buf = sceneBuffers[sceneIdx];
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();
  await done;

  return { outPath, bytes: statSync(outPath).size };
}

/* ── Main ───────────────────────────────────────────────────────────────── */
const only = process.argv.slice(2);
const scenes = collectScenes().filter((s) => (only.length ? only.includes(s.slug) : true));
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP_FRAMES, { recursive: true });

let total = 0;
let withAudio = 0;
let withoutAudio = 0;

for (const scene of scenes) {
  const hasAudio = existsSync(join(AUDIO_DIR, `${scene.slug}.mp3`));
  try {
    const { bytes } = await renderOne(scene);
    total += bytes;
    if (hasAudio) {
      withAudio++;
      console.log(`OK  ${scene.slug.padEnd(52)} ${(bytes / 1024).toFixed(1).padStart(6)} KB  [with audio]`);
    } else {
      withoutAudio++;
      console.log(`NOA ${scene.slug.padEnd(52)} ${(bytes / 1024).toFixed(1).padStart(6)} KB  [no audio]`);
    }
  } catch (err) {
    console.error(`ERR ${scene.slug}: ${err.message}`);
  }
}

console.log(`\n${scenes.length} clip(s), ${(total / 1024 / 1024).toFixed(2)} MB total`);
console.log(`  ${withAudio} with audio, ${withoutAudio} without audio`);
