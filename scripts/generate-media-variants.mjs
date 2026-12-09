#!/usr/bin/env node
/**
 * Generate responsive media variants for blog covers and videos.
 *
 * Creates cropped variants for three viewport categories:
 *   - mobile   (9:16  / portrait)  → 1080×1920
 *   - tab-16x10 (16:10 / Android)  → 2560×1600 images, 1920×1200 videos
 *   - tab-4x3  (4:3   / iPad)     → 2560×1920 images, 1920×1440 videos
 *
 * Tab image widths are 2560 so a 2x-DPI display (devicePixelRatio 2) of the
 * ~1088px desktop card still requests enough source pixels (needs ≥ 2176).
 *
 * Sources:
 *   - Images: public/images/covers/*.webp + public/images/prithvi-temporal-layers.jpeg
 *   - Videos: public/videos/*.mp4
 *
 * Output:
 *   - public/images/covers/mobile/{name}.webp
 *   - public/images/covers/tab-16x10/{name}.webp
 *   - public/images/covers/tab-4x3/{name}.webp
 *   - public/videos/mobile/{name}.mp4
 *   - public/videos/tab-16x10/{name}.mp4
 *   - public/videos/tab-4x3/{name}.mp4
 *
 * Uses sharp for images and ffmpeg (Remotion's bundled binary) for videos.
 * Both crop from the centre so the composition stays intact.
 */

import { mkdirSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { execFileSync, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ── ffmpeg binary (Remotion bundles one) ──────────────────────────────────
const FFMPEG_CANDIDATES = [
  path.join(ROOT, 'node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg'),
  path.join(ROOT, 'node_modules/@remotion/compositor-linux-x64-musl/ffmpeg'),
];

function findFfmpeg() {
  for (const p of FFMPEG_CANDIDATES) {
    if (existsSync(p)) return p;
  }
  throw new Error('ffmpeg binary not found. Install @remotion/compositor-linux-x64-gnu.');
}

const FFMPEG = findFfmpeg();

// ── Target definitions ───────────────────────────────────────────────────
/**
 * @typedef {{ label: string, dir: string, imgW: number, imgH: number, vidW: number, vidH: number, ratio: number }} Variant
 */

/** @type {Variant[]} */
const VARIANTS = [
  { label: 'mobile', dir: 'mobile', imgW: 1080, imgH: 1920, vidW: 1080, vidH: 1920, ratio: 9 / 16 },
  { label: 'tab-16x10', dir: 'tab-16x10', imgW: 2560, imgH: 1600, vidW: 1920, vidH: 1200, ratio: 16 / 10 },
  { label: 'tab-4x3', dir: 'tab-4x3', imgW: 2560, imgH: 1920, vidW: 1920, vidH: 1440, ratio: 4 / 3 },
];

// ── Image processing (sharp) ─────────────────────────────────────────────
async function generateImageVariants(srcPath, baseName) {
  for (const v of VARIANTS) {
    const outDir = path.join(ROOT, 'public/images/covers', v.dir);
    mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, `${baseName}.webp`);

    if (existsSync(outPath) && statSync(outPath).size > 0) {
      console.log(`  ⏭️  ${path.basename(srcPath)} → ${v.dir}/${baseName}.webp (exists)`);
      continue;
    }

    await sharp(srcPath)
      .resize(v.imgW, v.imgH, {
        fit: 'cover',
        position: 'centre',
      })
      .webp({ quality: 85 })
      .toFile(outPath);

    console.log(`  🖼️  ${path.basename(srcPath)} → ${v.dir}/${baseName}.webp (${v.imgW}×${v.imgH})`);
  }
}

// ── Video processing (ffmpeg) ────────────────────────────────────────────
function generateVideoVariants(srcPath, baseName) {
  // First, probe the source dimensions by parsing ffmpeg's stderr output.
  // ffmpeg exits with code 1 when run with -i only (no output), so use spawnSync.
  const probeResult = spawnSync(FFMPEG, ['-i', srcPath], { encoding: 'utf8' });
  const probeOut = (probeResult.stderr || '') + (probeResult.stdout || '');
  // The output line looks like: "  Stream #0:0[0x1](und): Video: h264 ..., 1920x1080 [SAR 1:1 DAR 16:9]"
  const match = probeOut.match(/(\d{3,5})x(\d{3,5})/);
  if (!match) {
    throw new Error(`Could not determine video dimensions for ${srcPath}`);
  }
  const srcW = Number(match[1]);
  const srcH = Number(match[2]);

  for (const v of VARIANTS) {
    const outDir = path.join(ROOT, 'public/videos', v.dir);
    mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, `${baseName}.mp4`);

    // Skip if already generated (resume support).
    if (existsSync(outPath) && statSync(outPath).size > 0) {
      console.log(`  ⏭️  ${path.basename(srcPath)} → ${v.dir}/${baseName}.mp4 (exists)`);
      continue;
    }

    // Compute centre-crop width from the source height.
    const cropW = Math.round(srcH * v.ratio);
    const cropWEven = cropW % 2 === 0 ? cropW : cropW - 1;
    const cropX = Math.round((srcW - cropWEven) / 2);

    const filter = `crop=${cropWEven}:${srcH}:${cropX}:0,scale=${v.vidW}:${v.vidH}`;

    execFileSync(
      FFMPEG,
      [
        '-y',
        '-i', srcPath,
        '-vf', filter,
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '23',
        '-pix_fmt', 'yuv420p',
        '-an', // videos are silent
        outPath,
      ],
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
    );

    console.log(`  🎬  ${path.basename(srcPath)} → ${v.dir}/${baseName}.mp4 (${v.vidW}×${v.vidH})`);
  }
}

// ── Main ──────────────────────────────────────────────────────────────────
async function main() {
  console.log('🎨 Generating responsive media variants…\n');

  // ── Images ──
  const coversDir = path.join(ROOT, 'public/images/covers');
  /** @type {{ path: string, name: string }[]} */
  const imageSources = [];

  // All webp covers in the covers directory
  for (const file of readdirSync(coversDir).filter((f) => f.endsWith('.webp'))) {
    imageSources.push({
      path: path.join(coversDir, file),
      name: file.replace(/\.webp$/, ''),
    });
  }

  // Prithvi jpeg cover (not in the covers directory)
  const prithviPath = path.join(ROOT, 'public/images/prithvi-temporal-layers.jpeg');
  if (existsSync(prithviPath)) {
    imageSources.push({
      path: prithviPath,
      name: 'prithvi-temporal-layers',
    });
  }

  console.log(`📁 Processing ${imageSources.length} cover images…`);
  for (const src of imageSources) {
    await generateImageVariants(src.path, src.name);
  }

  // ── Videos ──
  const videosDir = path.join(ROOT, 'public/videos');
  /** @type {{ path: string, name: string }[]} */
  const videoSources = [];

  for (const file of readdirSync(videosDir).filter((f) => f.endsWith('.mp4'))) {
    videoSources.push({
      path: path.join(videosDir, file),
      name: file.replace(/\.mp4$/, ''),
    });
  }

  console.log(`\n📹 Processing ${videoSources.length} videos…`);
  for (const src of videoSources) {
    generateVideoVariants(src.path, src.name);
  }

  // ── Summary ──
  const totalImages = imageSources.length * VARIANTS.length;
  const totalVideos = videoSources.length * VARIANTS.length;
  console.log(`\n✅ Done. Generated ${totalImages} image variants and ${totalVideos} video variants.`);
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
