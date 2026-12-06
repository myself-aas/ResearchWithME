/**
 * videos/3d-shorts/build-explainer.mjs
 *
 * Long-form (18 s) three-scene explainer per post, superseding the 5 s short.
 *
 * Design contract: docs/writing/3d-video-system.md. The same four frozen blocks
 * apply across the whole series, and across all three scenes:
 *
 *   FRAME  1920x1080, 30 fps, ivory ground, plate grid + text grid
 *   MOTION plate drift, shadow settle, one highlight sweep per scene,
 *          cross-dissolve on the contract's scene transition
 *   TYPE   eyebrow / headline / body sizes and colours
 *   SCENE  only the plate, headline, body and optical treatment vary
 *
 * Every word that appears on screen comes from the post itself: the title, the
 * authored `description`, and the author's Verdict paragraph. Nothing is
 * generated, summarised or paraphrased here -- an explainer that invents a
 * claim is worse than no explainer.
 *
 * Rendered as SVG in Node, rasterised with sharp, piped into the ffmpeg binary
 * shipped in @remotion/compositor-linux-x64-gnu. No browser, no network.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const matter = require('gray-matter');

const ROOT = resolve(process.cwd());
const COVERS = join(ROOT, 'public/images/covers');
const POSTS = join(ROOT, 'content/posts');
const OUT = join(ROOT, 'public/videos');

/* ── FRAME (frozen) ────────────────────────────────────────────────────── */
const FRAME = {
  width: 1920,
  height: 1080,
  fps: 30,
  ground: '#F2EDE4',
  ink: '#1C1C1E',
  accent: '#C93D0C',
  plate: { x: 232, y: 540 - 423 / 2, w: 752, h: 423, radius: 24 },
  text: { x: 1064, w: 624 },
  /* Scene 2 uses a full-width card so long descriptions keep a readable size. */
  card: { x: 232, y: 150, w: 1456, h: 780, radius: 28 },
  pageMiddle: 540,
  /** Scene 3's text measure: full card width, minus a comfortable gutter. */
  verdictMeasure: 1200,
};

/* ── MOTION (frozen) ───────────────────────────────────────────────────── */
const SCENES = [
  { id: 'cover', seconds: 5 },
  { id: 'claim', seconds: 7 },
  { id: 'verdict', seconds: 6 },
];
const TRANSITION_SECONDS = 0.48; // tokens.video.json motion.video.transitions.scene
const MOTION = {
  scaleFrom: 1.0,
  scaleTo: 1.022,
  shadowFrom: 0.14,
  shadowTo: 0.1,
  sweepWidth: 220,
  sweepAlpha: 0.08,
};

const FACE = { serif: 'Liberation Serif', sans: 'sans-serif' };

const TOTAL_FRAMES = Math.round(SCENES.reduce((a, s) => a + s.seconds, 0) * FRAME.fps);
const sceneBounds = () => {
  let cursor = 0;
  return SCENES.map((s) => {
    const start = cursor;
    const end = cursor + Math.round(s.seconds * FRAME.fps);
    cursor = end;
    return { ...s, start, end };
  });
};
const BOUNDS = sceneBounds();
const TRANSITION_FRAMES = Math.round(TRANSITION_SECONDS * FRAME.fps);

/** cubic-bezier(0.2, 0, 0, 1) — the site's standard easing token. */
function ease(t) {
  const x1 = 0.2, y1 = 0, x2 = 0, y2 = 1;
  const bez = (a, b, s) => 3 * a * (1 - s) ** 2 * s + 3 * b * (1 - s) * s ** 2 + s ** 3;
  let lo = 0, hi = 1, s = t;
  for (let i = 0; i < 24; i++) {
    s = (lo + hi) / 2;
    if (bez(x1, x2, s) < t) lo = s;
    else hi = s;
  }
  return bez(y1, y2, s);
}

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

/** Fixed measure + fixed line cap; only the size steps down. */
function fit(text, maxChars, maxLines, startSize, floor) {
  let size = startSize;
  let lines = wrap(text, maxChars);
  while (lines.length > maxLines && size > floor) {
    size -= 2;
    lines = wrap(text, Math.round(maxChars * (startSize / size)));
  }
  return { lines: lines.slice(0, maxLines), size };
}

const sweepFor = (localFrame, sceneFrames, x, w, y, h) => {
  // One traversal per scene, in the middle third, then off-frame.
  const from = Math.round(sceneFrames * 0.2);
  const to = Math.round(sceneFrames * 0.7);
  if (localFrame < from || localFrame > to) return '';
  const st = (localFrame - from) / (to - from);
  const sx = x - MOTION.sweepWidth + (w + MOTION.sweepWidth * 2) * ease(st);
  return `<rect x="${(sx - MOTION.sweepWidth / 2).toFixed(1)}" y="${y}" width="${MOTION.sweepWidth}"
    height="${h}" fill="url(#sweep)"/>`;
};

/* ── SCENE 1: cover + headline ─────────────────────────────────────────── */
function sceneCover({ plate, eyebrow, headline, localFrame, sceneFrames }) {
  const t = localFrame / Math.max(1, sceneFrames - 1);
  const e = ease(t);
  const scale = MOTION.scaleFrom + (MOTION.scaleTo - MOTION.scaleFrom) * e;
  const shadow = MOTION.shadowFrom + (MOTION.shadowTo - MOTION.shadowFrom) * e;
  const { x, y, w, h, radius } = FRAME.plate;
  const cx = x + w / 2, cy = y + h / 2;

  const { lines, size } = fit(headline, 22, 4, 56, 40);
  const lineHeight = size * 1.12;
  const blockH = lines.length * lineHeight;
  const headTop = cy - blockH / 2 + size * 0.36;
  const tx = FRAME.text.x;

  return `
  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>
  <ellipse cx="${cx}" cy="${y + h + 26}" rx="${(w / 2) * 0.86}" ry="26" fill="#1C1C1E"
    opacity="${shadow.toFixed(4)}" filter="url(#soft)"/>
  <g transform="translate(${cx} ${cy}) scale(${scale.toFixed(5)}) translate(${-cx} ${-cy})">
    <g clip-path="url(#plate)">
      <image href="${plate}" x="${x}" y="${y}" width="${w}" height="${h}"
        preserveAspectRatio="xMidYMid slice"/>
      ${sweepFor(localFrame, sceneFrames, x, w, y, h)}
    </g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="none"
      stroke="#1C1C1E" stroke-opacity="0.10"/>
  </g>
  <text x="${tx}" y="${(cy - blockH / 2 - 34).toFixed(1)}" font-family="${FACE.sans}" font-size="22"
    letter-spacing="3.1" fill="${FRAME.accent}" font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  ${lines
    .map(
      (ln, i) =>
        `<text x="${tx}" y="${(headTop + i * lineHeight).toFixed(1)}" font-family="${FACE.serif}"
      font-size="${size}" fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('')}
  <rect x="${tx}" y="${(cy + blockH / 2 + 14).toFixed(1)}" width="72" height="3" fill="${FRAME.accent}"/>`;
}

/* ── SCENE 2: the claim, on the full-width card ────────────────────────── */
function sceneClaim({ eyebrow, headline, description, localFrame, sceneFrames }) {
  const t = localFrame / Math.max(1, sceneFrames - 1);
  const e = ease(t);
  const { x, y, w, h, radius } = FRAME.card;
  const cy = y + h / 2;

  const head = fit(headline, 40, 3, 60, 42);
  const para = fit(description, 68, 8, 38, 26);

  const headLineHeight = head.size * 1.14;
  const paraLineHeight = para.size * 1.4;
  const gap = 46;
  const totalH = head.lines.length * headLineHeight + gap + para.lines.length * paraLineHeight;
  const top = cy - totalH / 2;

  const pad = 84;
  const innerX = x + pad;
  const innerW = w - pad * 2;

  const lift = (1 - e) * 0 - 0; // card holds still; the sweep carries the motion
  void lift;

  return `
  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>
  <ellipse cx="${x + w / 2}" cy="${y + h + 26}" rx="${(w / 2) * 0.9}" ry="26" fill="#1C1C1E"
    opacity="${MOTION.shadowTo}" filter="url(#soft)"/>
  <g clip-path="url(#card)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#F7F3EC"/>
    ${sweepFor(localFrame, sceneFrames, x, w, y, h)}
  </g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="none"
    stroke="#1C1C1E" stroke-opacity="0.10"/>
  <text x="${innerX}" y="${(top - 40).toFixed(1)}" font-family="${FACE.sans}" font-size="22"
    letter-spacing="3.1" fill="${FRAME.accent}" font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  ${head.lines
    .map(
      (ln, i) =>
        `<text x="${innerX}" y="${(top + head.size * 0.36 + i * headLineHeight).toFixed(1)}"
      font-family="${FACE.serif}" font-size="${head.size}" fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('')}
  ${para.lines
    .map(
      (ln, i) =>
        `<text x="${innerX}" y="${(
          top + head.lines.length * headLineHeight + gap + para.size * 0.34 + i * paraLineHeight
        ).toFixed(1)}" font-family="${FACE.sans}" font-size="${para.size}"
      fill="#3A3A3C">${esc(ln)}</text>`,
    )
    .join('')}
  <rect x="${innerX}" y="${(top - 18).toFixed(1)}" width="${innerW}" height="1" fill="none"/>`;
}

/* ── SCENE 3: the author's verdict over the cover, dimmed ──────────────── */
/* ── SCENE 3: the author's verdict, type-only close ────────────────────── */
function sceneVerdict({ eyebrow, verdict, headline, localFrame, sceneFrames }) {
  const x = FRAME.card.x;
  const w = FRAME.verdictMeasure;

  const body = fit(verdict, 52, 6, 54, 30);
  const lineHeight = body.size * 1.32;
  const blockH = body.lines.length * lineHeight;

  // Kicker = the post headline, clipped to one line on a word boundary.
  const kicker =
    headline.length > 64 ? `${headline.slice(0, 64).replace(/\s+\S*$/, '')}\u2026` : headline;
  const top = 430; // fixed baseline: the block grows downward, never upward

  return `
  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>
  <text x="${x}" y="${(top - body.size * 1.85).toFixed(1)}" font-family="${FACE.sans}" font-size="22"
    letter-spacing="3.1" fill="${FRAME.accent}" font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  <text x="${x}" y="${(top - body.size * 0.78).toFixed(1)}" font-family="${FACE.sans}" font-size="24"
    fill="#6B6B70">${esc(kicker)}</text>
  <g clip-path="url(#verdictBox)">
    ${sweepFor(localFrame, sceneFrames, x, w, top - body.size, blockH + body.size * 1.4)}
  </g>
  ${body.lines
    .map(
      (ln, i) =>
        `<text x="${x}" y="${(top + i * lineHeight).toFixed(1)}" font-family="${FACE.serif}"
      font-size="${body.size}" fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('')}
  <rect x="${x}" y="${(top + blockH + body.size * 0.55).toFixed(1)}" width="72" height="3"
    fill="${FRAME.accent}"/>`;
}

function svgFor(sceneIndex, localFrame, sceneFrames, ctx) {
  const body =
    sceneIndex === 0
      ? sceneCover({ ...ctx, localFrame, sceneFrames })
      : sceneIndex === 1
        ? sceneClaim({ ...ctx, localFrame, sceneFrames })
        : sceneVerdict({ ...ctx, localFrame, sceneFrames });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME.width}" height="${FRAME.height}"
  viewBox="0 0 ${FRAME.width} ${FRAME.height}">
  <defs>
    <clipPath id="plate"><rect x="${FRAME.plate.x}" y="${FRAME.plate.y}" width="${FRAME.plate.w}"
      height="${FRAME.plate.h}" rx="${FRAME.plate.radius}"/></clipPath>
    <clipPath id="card"><rect x="${FRAME.card.x}" y="${FRAME.card.y}" width="${FRAME.card.w}"
      height="${FRAME.card.h}" rx="${FRAME.card.radius}"/></clipPath>
    <clipPath id="verdictBox"><rect x="${FRAME.card.x}" y="0" width="${FRAME.verdictMeasure}"
      height="${FRAME.height}"/></clipPath>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="26"/>
    </filter>
    <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="${MOTION.sweepAlpha}"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  ${body}
</svg>`;
}

/* ── content ───────────────────────────────────────────────────────────── */
const SLUG_ALIAS = {
  'grape-berry-temperature-forecasting-cover': 'grape-berry-temperature-forecasting-fam-lstm',
  'selective-walnut-vibration-harvesting-cover':
    'selective-walnut-vibration-harvesting-coupling-model',
};

/**
 * Sentence-boundary clip. A hard character cut leaves a dangling clause; a
 * clipped sentence with an ellipsis reads as deliberate editing. The full
 * verdict stays in the post -- the clip is a pointer, not a replacement.
 */
function clipSentences(text, maxChars) {
  if (text.length <= maxChars) return text;
  const sentences = text.split(/(?<=[.!?])\s+/);
  let out = '';
  for (const sentence of sentences) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > maxChars) break;
    out = next;
  }
  const ellipsis = '\u2026';
  return out ? `${out.replace(/[.!?]$/, '')}${ellipsis}` : `${text.slice(0, maxChars - 1)}${ellipsis}`;
}

/** Verdict paragraph, stripped of markdown emphasis, links and page furniture. */
function verdictText(content) {
  const m = content.match(/## Verdict\s*\n+([\s\S]*?)(?=\n## |\n*$)/);
  if (!m) return null;
  const raw = m[1].replace(/^[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();

  const keep = [];
  for (const sentence of raw.split(/(?<=[.!?])\s+/)) {
    if (/\]\(\//.test(sentence) || /this post remains a draft|do not imply/i.test(sentence)) break;
    keep.push(sentence);
  }

  return keep
    .join(' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|\*|_/g, '')
    .trim();
}

function collectScenes() {
  const revision = JSON.parse(
    readFileSync(join(ROOT, 'docs/writing/revision-manifest.json'), 'utf8'),
  );
  const bySlug = new Map(revision.posts.map((p) => [p.slug, p]));

  return readdirSync(COVERS)
    .filter((f) => f.endsWith('.webp'))
    .sort()
    .map((file) => {
      const cover = file.replace(/\.webp$/, '');
      const slug = SLUG_ALIAS[cover] ?? cover;
      const entry = bySlug.get(slug);
      if (!entry) throw new Error(`no revision entry for ${slug}`);
      const { data, content } = matter(readFileSync(join(POSTS, entry.file), 'utf8'));

      const verdict = verdictText(content);
      if (!verdict) throw new Error(`${entry.file} has no Verdict section`);
      if (!data.description) throw new Error(`${entry.file} has no description`);

      return {
        slug,
        cover,
        locked: entry.changed === false,
        headline: data.title,
        eyebrow: (data.tags?.[0] ?? 'notes').replace(/-/g, ' '),
        description: data.description,
        verdict: clipSentences(verdict, 300),
      };
    });
}

function ffmpegPath() {
  const p = join(ROOT, 'node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg');
  if (!existsSync(p)) throw new Error('bundled ffmpeg missing; run npm install');
  return p;
}

async function renderOne(scene) {
  // librsvg cannot decode WebP inside <image>; PNG data URIs do render.
  const plate = `data:image/png;base64,${(
    await sharp(join(COVERS, `${scene.cover}.webp`))
      .resize(FRAME.plate.w * 2, FRAME.plate.h * 2)
      .png({ compressionLevel: 9 })
      .toBuffer()
  ).toString('base64')}`;

  const outPath = join(OUT, `${scene.slug}.mp4`);
  const ff = spawn(
    ffmpegPath(),
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-r', String(FRAME.fps),
      '-f', 'image2pipe', '-s', `${FRAME.width}x${FRAME.height}`, '-vcodec', 'png',
      '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      outPath,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((res, rej) =>
    ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exit ${c}`)))),
  );

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const idx = BOUNDS.findIndex((b) => f >= b.start && f < b.end);
    const bound = BOUNDS[idx];
    const local = f - bound.start;
    const sceneFrames = bound.end - bound.start;

    const svg = svgFor(idx, local, sceneFrames, { ...scene, plate });

    // Cross-dissolve into each scene over TRANSITION_FRAMES on the contract's
    // easing. Compositing happens in the rasteriser, so the encoder still sees
    // one opaque frame per tick.
    let png = await sharp(Buffer.from(svg)).png({ compressionLevel: 3 }).toBuffer();
    if (idx > 0 && local < TRANSITION_FRAMES) {
      const prevBound = BOUNDS[idx - 1];
      const prevSvg = svgFor(
        idx - 1,
        prevBound.end - prevBound.start - 1,
        prevBound.end - prevBound.start,
        { ...scene, plate },
      );
      const prevPng = await sharp(Buffer.from(prevSvg)).png({ compressionLevel: 3 }).toBuffer();
      const alpha = ease(local / TRANSITION_FRAMES); // 0 -> 1
      png = await sharp(png)
        .composite([{ input: prevPng, blend: 'over', opacity: 1 - alpha }])
        .png({ compressionLevel: 3 })
        .toBuffer();
    }

    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  return { outPath, bytes: statSync(outPath).size };
}

const only = process.argv.slice(2);
const scenes = collectScenes().filter((s) => (only.length ? only.includes(s.slug) : true));
mkdirSync(OUT, { recursive: true });

console.log(
  `contract: ${SCENES.map((s) => `${s.id} ${s.seconds}s`).join(' + ')} = ${TOTAL_FRAMES} frames @ ${FRAME.fps}fps`,
);
let total = 0;
for (const scene of scenes) {
  const { bytes } = await renderOne(scene);
  total += bytes;
  console.log(
    `${scene.slug.padEnd(52)} ${(bytes / 1024).toFixed(1).padStart(7)} KB` +
      (scene.locked ? '  [locked]' : ''),
  );
}
console.log(`\n${scenes.length} clip(s), ${(total / 1024 / 1024).toFixed(2)} MB`);
