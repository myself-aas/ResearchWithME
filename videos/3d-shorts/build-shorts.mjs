/**
 * videos/3d-shorts/build-shorts.mjs
 *
 * Renders the locked 3D explainer shorts: one 5 s, 30 fps, 1920x1080 clip per
 * deployed cover, embedded inside its post.
 *
 * The design contract lives in docs/writing/3d-video-system.md. Four frozen
 * blocks (FRAME, MOTION, TYPE) plus one SCENE slot per post. Nothing about the
 * frame, the motion law, or the typography is decided in a per-post branch --
 * that identity is what makes the set read as one series.
 *
 * Frames are composed as SVG in Node and rasterised with sharp; they pipe into
 * the ffmpeg binary shipped inside @remotion/compositor-linux-x64-gnu, the same
 * binary @remotion/renderer resolves via getExecutablePath(). No browser and no
 * network are involved, which is why this runs where the Remotion CLI cannot.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const matter = require('gray-matter');

const ROOT = resolve(process.cwd());
const COVERS = join(ROOT, 'public/images/covers');
const POSTS = join(ROOT, 'content/posts');
const OUT = join(ROOT, 'public/videos');

/* ── FRAME block (frozen) ──────────────────────────────────────────────── */
const FRAME = {
  width: 1920,
  height: 1080,
  fps: 30,
  seconds: 5,
  ground: '#F2EDE4',
  ink: '#1C1C1E',
  accent: '#C93D0C',
  plate: { x: 232, y: 540 - 423 / 2, w: 752, h: 423, radius: 24 },
  text: { x: 1064, w: 624 },
};
const TOTAL_FRAMES = FRAME.fps * FRAME.seconds;

/* ── MOTION block (frozen) ─────────────────────────────────────────────── */
const MOTION = {
  scaleFrom: 1.0,
  scaleTo: 1.022,
  shadowFrom: 0.14,
  shadowTo: 0.1,
  sweepFrom: 30,
  sweepTo: 105,
  sweepWidth: 220,
  sweepAlpha: 0.08,
};

/** cubic-bezier(0.2, 0, 0, 1) — the site's `motion.easing.standard` token. */
function standardEase(t) {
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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Grep-free word wrap: greedy, measured against an average advance width. */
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

/**
 * librsvg cannot load the repo's woff2 variable fonts -- @font-face with either
 * format("woff2") or format("opentype") is silently ignored and every family
 * name falls back. Verified by rendering a labelled specimen per family: only
 * the fontconfig-served builds resolve. So the TYPE block names a family that
 * actually exists in the rasteriser rather than one that resolves in a browser.
 */
const FACE = { serif: 'Liberation Serif', sans: 'sans-serif' };

/** TYPE block + SCENE slot → one frame of SVG. */
function frameSvg({ frame, plateHref, headline, eyebrow, locked }) {
  const t = frame / (TOTAL_FRAMES - 1);
  const e = standardEase(t);
  const scale = MOTION.scaleFrom + (MOTION.scaleTo - MOTION.scaleFrom) * e;
  const shadow = MOTION.shadowFrom + (MOTION.shadowTo - MOTION.shadowFrom) * e;

  const { x, y, w, h, radius } = FRAME.plate;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Sweep crosses the plate across a fixed window, then stays off-frame.
  let sweepX = null;
  if (frame >= MOTION.sweepFrom && frame <= MOTION.sweepTo) {
    const st = (frame - MOTION.sweepFrom) / (MOTION.sweepTo - MOTION.sweepFrom);
    sweepX = x - MOTION.sweepWidth + (w + MOTION.sweepWidth * 2) * standardEase(st);
  }

  // Auto-fit: fixed column, fixed max line count; only the size steps down.
  // Keeping the column and the cap fixed is what makes the set uniform -- a
  // 99-character title shrinks rather than spilling out of the text column.
  const columnChars = 22;
  let size = 56;
  let lines = wrap(headline, columnChars);
  while (lines.length > 4 && size > 40) {
    size -= 4;
    lines = wrap(headline, Math.round(columnChars * (56 / size)));
  }
  const lineHeight = size * 1.12;
  const blockH = lines.length * lineHeight;
  const headTop = cy - blockH / 2 + size * 0.36;
  const tx = FRAME.text.x;

  const eyebrowY = cy - blockH / 2 - 34;
  const ruleY = cy + blockH / 2 + 14;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${FRAME.width}" height="${FRAME.height}" viewBox="0 0 ${FRAME.width} ${FRAME.height}">
  <defs>
    <style>text{font-kerning:normal;}</style>
    <clipPath id="plate"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"/></clipPath>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="26"/>
    </filter>
    <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="${MOTION.sweepAlpha}"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>

  <!-- contact shadow -->
  <ellipse cx="${cx}" cy="${y + h + 26}" rx="${(w / 2) * 0.86}" ry="26"
    fill="#1C1C1E" opacity="${shadow.toFixed(4)}" filter="url(#soft)"/>

  <!-- plate: animated scale about its own centre -->
  <g transform="translate(${cx} ${cy}) scale(${scale.toFixed(5)}) translate(${-cx} ${-cy})">
    <g clip-path="url(#plate)">
      <image xlink:href="${plateHref}" x="${x}" y="${y}" width="${w}" height="${h}"
        preserveAspectRatio="xMidYMid slice"/>
      ${sweepX === null ? '' : `<rect x="${(sweepX - MOTION.sweepWidth / 2).toFixed(2)}" y="${y}"
        width="${MOTION.sweepWidth}" height="${h}" fill="url(#sweep)"/>`}
    </g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"
      fill="none" stroke="#1C1C1E" stroke-opacity="0.10" stroke-width="1"/>
  </g>

  <!-- text column -->
  <text x="${tx}" y="${eyebrowY}" font-family="${FACE.sans}" font-size="22" letter-spacing="3.1"
    fill="${FRAME.accent}" font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  ${lines
    .map(
      (ln, i) =>
        `<text x="${tx}" y="${(headTop + i * lineHeight).toFixed(1)}" font-family="${FACE.serif}"
      font-size="${size}" fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('\n  ')}
  <rect x="${tx}" y="${ruleY}" width="72" height="3" fill="${FRAME.accent}"/>
  <text x="${tx}" y="${FRAME.height - 96}" font-family="${FACE.sans}" font-size="18"
    fill="${FRAME.ink}" fill-opacity="0.55">researchwithme${
      locked ? '   ·   publication-locked source' : ''
    }</text>
</svg>`;
}

/** Resolve the one cover/post pair set, mirroring the site's cover↔post contract. */
function collectScenes() {
  const covers = readFileSync
    ? null
    : null;
  const { readdirSync } = require('node:fs');
  const files = readdirSync(COVERS).filter((f) => f.endsWith('.webp')).sort();
  const alias = {
    'grape-berry-temperature-forecasting-cover': 'grape-berry-temperature-forecasting-fam-lstm',
    'selective-walnut-vibration-harvesting-cover':
      'selective-walnut-vibration-harvesting-coupling-model',
  };
  const revision = JSON.parse(readFileSync(join(ROOT, 'docs/writing/revision-manifest.json'), 'utf8'));
  const bySlug = new Map(revision.posts.map((p) => [p.slug, p]));

  return files.map((file) => {
    const cover = file.replace(/\.webp$/, '');
    const slug = alias[cover] ?? cover;
    const entry = bySlug.get(slug);
    if (!entry) throw new Error(`no revision-manifest entry for ${slug}`);
    const post = matter(readFileSync(join(POSTS, entry.file), 'utf8')).data;
    return {
      slug,
      cover,
      locked: entry.changed === false,
      headline: post.title,
      eyebrow: (post.tags?.[0] ?? 'notes').replace(/-/g, ' '),
    };
  });
}

function ffmpegPath() {
  const pkg = join(
    ROOT,
    'node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg',
  );
  if (!existsSync(pkg)) throw new Error('bundled ffmpeg missing; run npm install');
  return pkg;
}

async function renderOne(scene) {
  // librsvg cannot decode WebP inside <image>; a PNG data URI does render.
  const platePng = await sharp(join(COVERS, `${scene.cover}.webp`))
    .resize(FRAME.plate.w * 2, FRAME.plate.h * 2)
    .png({ compressionLevel: 9 })
    .toBuffer();
  const plateHref = `data:image/png;base64,${platePng.toString('base64')}`;

  const outPath = join(OUT, `${scene.slug}.mp4`);
  const ff = spawn(
    ffmpegPath(),
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-r', String(FRAME.fps),
      '-f', 'image2pipe',
      '-s', `${FRAME.width}x${FRAME.height}`,
      '-vcodec', 'png',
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
    const svg = frameSvg({ frame: f, plateHref, ...scene });
    const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 3 }).toBuffer();
    if (!ff.stdin.write(png)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();
  await done;
  return { outPath, bytes: statSync(outPath).size };
}

const only = process.argv.slice(2);
const scenes = collectScenes().filter((s) => (only.length ? only.includes(s.slug) : true));
mkdirSync(OUT, { recursive: true });

let total = 0;
for (const scene of scenes) {
  const { bytes } = await renderOne(scene);
  total += bytes;
  console.log(
    `${scene.slug.padEnd(52)} ${(bytes / 1024).toFixed(1).padStart(6)} KB` +
      (scene.locked ? '  [publication-locked]' : ''),
  );
}
console.log(`\n${scenes.length} clip(s), ${(total / 1024 / 1024).toFixed(2)} MB total`);
