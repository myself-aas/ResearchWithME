/**
 * videos/3d-shorts/build-explainer.mjs
 *
 * Five-scene, 32-second explainer per post. Supersedes the 18 s three-scene cut.
 *
 * Design contract: docs/writing/3d-video-system.md. Four frozen blocks apply to
 * every clip and every scene:
 *
 *   FRAME  1920x1080, 30 fps, ivory ground, plate grid + fixed text measures
 *   MOTION plate drift, shadow settle, exactly one highlight sweep per scene,
 *          cross-dissolve on the contract's own scene-transition value
 *   TYPE   eyebrow / kicker / headline / body roles, fixed sizes and colours
 *   SCENE  only the copy and which text card is used vary per post
 *
 * Every word on screen is lifted from the post: title, authored `description`,
 * the first authored FAQ pair, and the author's Verdict paragraph. Nothing is
 * generated, summarised or paraphrased -- an explainer that invents a claim is
 * worse than no explainer.
 *
 * Rendering: SVG composed in Node, rasterised by sharp, piped as PNG into the
 * ffmpeg binary shipped in @remotion/compositor-linux-x64-gnu. No browser and
 * no network, which is why this runs where the Remotion CLI and RunComfy
 * Veo extend cannot.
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
  cardGround: '#F7F3EC',
  ink: '#1C1C1E',
  inkSoft: '#3A3A3C',
  inkMuted: '#6B6B70',
  accent: '#C93D0C',
  plate: { x: 232, y: 540 - 423 / 2, w: 752, h: 423, radius: 24 },
  text: { x: 1064, w: 624 },
  card: { x: 232, y: 150, w: 1456, h: 780, radius: 28 },
  /** Body measure inside the card: 1456 - 2*84 gutter. */
  cardInner: { x: 316, w: 1288 },
};

/* ── SCENE LIST (frozen) ───────────────────────────────────────────────── */
const SCENES = [
  { id: 'cover', seconds: 6 },
  { id: 'claim', seconds: 7 },
  { id: 'question', seconds: 6 },
  { id: 'answer', seconds: 7 },
  { id: 'verdict', seconds: 6 },
];

/* ── MOTION (frozen) ───────────────────────────────────────────────────── */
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
const BOUNDS = (() => {
  let cursor = 0;
  return SCENES.map((s) => {
    const start = cursor;
    const end = cursor + Math.round(s.seconds * FRAME.fps);
    cursor = end;
    return { ...s, start, end };
  });
})();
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

/** Auto-fit law: fixed measure, fixed line cap, size steps down. */
function fit(text, maxChars, maxLines, startSize, floor) {
  let size = startSize;
  let lines = wrap(text, maxChars);
  while (lines.length > maxLines && size > floor) {
    size -= 2;
    lines = wrap(text, Math.round(maxChars * (startSize / size)));
  }
  return { lines: lines.slice(0, maxLines), size };
}

/** Exactly one highlight traversal per scene, in its middle window. */
function sweepFor(localFrame, sceneFrames, x, w, y, h) {
  const from = Math.round(sceneFrames * 0.2);
  const to = Math.round(sceneFrames * 0.7);
  if (localFrame < from || localFrame > to) return '';
  const st = (localFrame - from) / (to - from);
  const sx = x - MOTION.sweepWidth + (w + MOTION.sweepWidth * 2) * ease(st);
  return `<rect x="${(sx - MOTION.sweepWidth / 2).toFixed(1)}" y="${y}" width="${MOTION.sweepWidth}"
    height="${h}" fill="url(#sweep)"/>`;
}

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

/* ── Scenes 2-5: one text card, four different payloads ────────────────── */
/**
 * The card is identical for every text scene; only the copy, the label, and the
 * type scale change. Keeping one layout for all four is what makes the middle
 * of the film read as a sequence rather than four unrelated slides.
 */
function sceneCard({
  label,
  kicker,
  body,
  bodyScale, // { chars, maxLines, size, floor }
  bodyFont, // 'serif' | 'sans'
  localFrame,
  sceneFrames,
}) {
  const y = FRAME.card.y;
  const h = FRAME.card.h;
  const cy = y + h / 2;
  const r = FRAME.card.radius;
  const ix = FRAME.cardInner.x;

  const fitBody = fit(body, ...bodyScale);
  const lineHeight = fitBody.size * (bodyFont === 'serif' ? 1.32 : 1.42);
  const blockH = fitBody.lines.length * lineHeight;

  const kickText = kicker
    ? kicker.length > 96
      ? `${kicker.slice(0, 96).replace(/\s+\S*$/, '')}\u2026`
      : kicker
    : null;

  /*
   * Sequential vertical rhythm. Every gap is a named constant so the four text
   * scenes stack identically; only the type scale differs. The old version
   * centred a height that excluded the label and the rule, which pushed every
   * block high and left a void under it.
   */
  const LABEL_SIZE = 22;
  const LABEL_GAP = 30; // label baseline -> next element's top
  const KICK_SIZE = 24;
  const KICK_GAP = 62; // kicker baseline -> body top (clear of the label)
  const RULE_GAP = 38; // body bottom -> rule

  const labelH = LABEL_GAP;
  const kickH = kickText ? KICK_GAP : 0;
  const totalH = LABEL_GAP + kickH + blockH + RULE_GAP;

  const contentTop = cy - totalH / 2;
  const labelBaseline = contentTop + LABEL_SIZE;
  const kickerBaseline = labelBaseline + (kickText ? 40 : 0);
  const bodyTop = contentTop + LABEL_GAP + kickH;
  const firstBaseline = bodyTop + fitBody.size * 0.78;
  const ruleY = firstBaseline + (fitBody.lines.length - 1) * lineHeight + fitBody.size * 0.42 + 18;

  void labelH;

  return `
  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>
  <ellipse cx="${FRAME.card.x + FRAME.card.w / 2}" cy="${y + h + 26}"
    rx="${(FRAME.card.w / 2) * 0.9}" ry="26" fill="#1C1C1E"
    opacity="${MOTION.shadowTo}" filter="url(#soft)"/>
  <g clip-path="url(#card)">
    <rect x="${FRAME.card.x}" y="${y}" width="${FRAME.card.w}" height="${h}" fill="${FRAME.cardGround}"/>
    ${sweepFor(localFrame, sceneFrames, FRAME.card.x, FRAME.card.w, y, h)}
  </g>
  <rect x="${FRAME.card.x}" y="${y}" width="${FRAME.card.w}" height="${h}" rx="${r}" fill="none"
    stroke="#1C1C1E" stroke-opacity="0.10"/>
  <text x="${ix}" y="${labelBaseline.toFixed(1)}" font-family="${FACE.sans}"
    font-size="${LABEL_SIZE}" letter-spacing="3.1" fill="${FRAME.accent}"
    font-weight="600">${esc(label.toUpperCase())}</text>
  ${
    kickText
      ? `<text x="${ix}" y="${kickerBaseline.toFixed(1)}" font-family="${FACE.sans}"
      font-size="${KICK_SIZE}" fill="${FRAME.inkMuted}">${esc(kickText)}</text>`
      : ''
  }
  ${fitBody.lines
    .map(
      (ln, i) =>
        `<text x="${ix}" y="${(firstBaseline + i * lineHeight).toFixed(1)}"
      font-family="${bodyFont === 'serif' ? FACE.serif : FACE.sans}" font-size="${fitBody.size}"
      fill="${bodyFont === 'serif' ? FRAME.ink : FRAME.inkSoft}">${esc(ln)}</text>`,
    )
    .join('')}
  <rect x="${ix}" y="${ruleY.toFixed(1)}" width="72" height="3" fill="${FRAME.accent}"/>`;
}

function sceneClaim({ eyebrow, headline, description, localFrame, sceneFrames }) {
  // Headline as the card's own headline, description as the serif body.
  const head = fit(headline, 40, 3, 60, 42);
  const body = fit(description, 68, 8, 38, 26);
  const headLH = head.size * 1.14;
  const bodyLH = body.size * 1.42;
  const gap = 34;
  const headH = head.lines.length * headLH;
  const totalH = headH + gap + body.lines.length * bodyLH;
  const top = FRAME.card.y + FRAME.card.h / 2 - totalH / 2;
  const ix = FRAME.cardInner.x;

  return `
  <rect width="${FRAME.width}" height="${FRAME.height}" fill="${FRAME.ground}"/>
  <ellipse cx="${FRAME.card.x + FRAME.card.w / 2}" cy="${FRAME.card.y + FRAME.card.h + 26}"
    rx="${(FRAME.card.w / 2) * 0.9}" ry="26" fill="#1C1C1E"
    opacity="${MOTION.shadowTo}" filter="url(#soft)"/>
  <g clip-path="url(#card)">
    <rect x="${FRAME.card.x}" y="${FRAME.card.y}" width="${FRAME.card.w}" height="${FRAME.card.h}"
      fill="${FRAME.cardGround}"/>
    ${sweepFor(localFrame, sceneFrames, FRAME.card.x, FRAME.card.w, FRAME.card.y, FRAME.card.h)}
  </g>
  <rect x="${FRAME.card.x}" y="${FRAME.card.y}" width="${FRAME.card.w}" height="${FRAME.card.h}"
    rx="${FRAME.card.radius}" fill="none" stroke="#1C1C1E" stroke-opacity="0.10"/>
  <text x="${ix}" y="${(top - 30).toFixed(1)}" font-family="${FACE.sans}" font-size="22"
    letter-spacing="3.1" fill="${FRAME.accent}"
    font-weight="600">${esc(eyebrow.toUpperCase())}</text>
  ${head.lines
    .map(
      (ln, i) =>
        `<text x="${ix}" y="${(top + head.size * 0.36 + i * headLH).toFixed(1)}"
      font-family="${FACE.serif}" font-size="${head.size}"
      fill="${FRAME.ink}">${esc(ln)}</text>`,
    )
    .join('')}
  ${body.lines
    .map(
      (ln, i) =>
        `<text x="${ix}" y="${(
          top + headH + gap + body.size * 0.34 + i * bodyLH
        ).toFixed(1)}" font-family="${FACE.sans}" font-size="${body.size}"
      fill="${FRAME.inkSoft}">${esc(ln)}</text>`,
    )
    .join('')}`;
}

function sceneQuestion({ question, localFrame, sceneFrames }) {
  return sceneCard({
    label: 'the check',
    kicker: null,
    body: question,
    bodyScale: [30, 4, 80, 48],
    bodyFont: 'serif',
    localFrame,
    sceneFrames,
  });
}

function sceneAnswer({ question, answer, localFrame, sceneFrames }) {
  return sceneCard({
    label: 'the answer',
    kicker: question,
    body: answer,
    bodyScale: [62, 6, 40, 26],
    bodyFont: 'sans',
    localFrame,
    sceneFrames,
  });
}

function sceneVerdict({ eyebrow, headline, verdict, localFrame, sceneFrames }) {
  return sceneCard({
    label: eyebrow === 'verdict' ? 'verdict' : `${eyebrow} · verdict`,
    kicker: headline,
    body: verdict,
    bodyScale: [52, 6, 54, 30],
    bodyFont: 'serif',
    localFrame,
    sceneFrames,
  });
}

function svgFor(idx, localFrame, sceneFrames, ctx) {
  const body =
    idx === 0
      ? sceneCover({ ...ctx, localFrame, sceneFrames })
      : idx === 1
        ? sceneClaim({ ...ctx, localFrame, sceneFrames })
        : idx === 2
          ? sceneQuestion({ ...ctx, localFrame, sceneFrames })
          : idx === 3
            ? sceneAnswer({ ...ctx, localFrame, sceneFrames })
            : sceneVerdict({ ...ctx, localFrame, sceneFrames });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME.width}" height="${FRAME.height}"
  viewBox="0 0 ${FRAME.width} ${FRAME.height}">
  <defs>
    <clipPath id="plate"><rect x="${FRAME.plate.x}" y="${FRAME.plate.y}" width="${FRAME.plate.w}"
      height="${FRAME.plate.h}" rx="${FRAME.plate.radius}"/></clipPath>
    <clipPath id="card"><rect x="${FRAME.card.x}" y="${FRAME.card.y}" width="${FRAME.card.w}"
      height="${FRAME.card.h}" rx="${FRAME.card.radius}"/></clipPath>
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

/** Sentence-boundary clip; a hard cut leaves a dangling clause. */
function clipSentences(text, maxChars) {
  if (text.length <= maxChars) return text;
  const punctuation = '\u2026';
  const sentences = text.split(/(?<=[.!?])\s+/);
  let out = '';
  for (const sentence of sentences) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > maxChars) break;
    out = next;
  }
  return out
    ? `${out.replace(/[.!?]$/, '')}${punctuation}`
    : `${text.slice(0, maxChars - 1)}${punctuation}`;
}

/** Strip markdown emphasis, inline links and trailing page furniture. */
function plain(text) {
  const raw = String(text).replace(/^[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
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

function verdictText(content) {
  const m = content.match(/## Verdict\s*\n+([\s\S]*?)(?=\n## |\n*$)/);
  return m ? plain(m[1]) : null;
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
      const faq = data.faq?.[0];
      if (!faq?.question || !faq?.answer) throw new Error(`${entry.file} has no FAQ pair`);

      return {
        slug,
        cover,
        locked: entry.changed === false,
        headline: data.title,
        eyebrow: (data.tags?.[0] ?? 'notes').replace(/-/g, ' '),
        description: data.description,
        question: plain(faq.question),
        answer: clipSentences(plain(faq.answer), 330),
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
    const ctx = { ...scene, plate };

    let png = await sharp(Buffer.from(svgFor(idx, local, sceneFrames, ctx)))
      .png({ compressionLevel: 3 })
      .toBuffer();

    if (idx > 0 && local < TRANSITION_FRAMES) {
      const prev = BOUNDS[idx - 1];
      const prevPng = await sharp(
        Buffer.from(svgFor(idx - 1, prev.end - prev.start - 1, prev.end - prev.start, ctx)),
      )
        .png({ compressionLevel: 3 })
        .toBuffer();
      const alpha = ease(local / TRANSITION_FRAMES);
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
  `contract: ${SCENES.map((s) => `${s.id} ${s.seconds}s`).join(' + ')} = ` +
    `${TOTAL_FRAMES} frames @ ${FRAME.fps}fps (${TOTAL_FRAMES / FRAME.fps}s)`,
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
