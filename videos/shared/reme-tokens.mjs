/**
 * videos/shared/reme-tokens.mjs — the bridge promised by tokens/scripts/
 * build.mjs §44: the generated video token contract
 * (tokens/generated/tokens.video.json) is the single source of truth for fps,
 * resolution, scene timing, and transition frames for every video consumer
 * (Remotion players, Hyperframes compositions; static HTML compositions read
 * the same values as CSS custom properties from tokens.video.css).
 *
 * Do not hand-edit derived values here — regenerate the contract with
 * `npm run tokens:build` and this file follows it. The composition-metadata
 * test (test/video-compositions.test.ts) fails if any consumer drifts.
 */
import videoTokens from '../../tokens/generated/tokens.video.json' with { type: 'json' };

/** The generated contract itself, for consumers that need the raw shape. */
export { videoTokens };

/** fps variants from the contract: { standard: 30, "high-motion": 60 }. */
export const fps = videoTokens.motion.video.fps;

/** The canonical fps for new compositions unless motion is high-speed. */
export const standardFps = fps.standard;

/** "1920x1080" -> { width: 1920, height: 1080 }. */
export function resolution(name) {
  const [width, height] = String(videoTokens.motion.video.resolution[name] ?? '')
    .split('x')
    .map(Number);
  if (!width || !height) {
    throw new Error(`Unknown video resolution "${name}" in tokens.video.json`);
  }
  return { width, height };
}

/** Every declared resolution, keyed by its token name. */
export const resolutions = Object.fromEntries(
  Object.keys(videoTokens.motion.video.resolution).map((name) => [name, resolution(name)]),
);

/** The default composition frame: landscape HD. */
export const defaultResolution = 'landscape-hd';

/** Scene length in seconds; the contract writes them like "5s". */
export function sceneSeconds(key) {
  const seconds = parseFloat(videoTokens.motion.video.scene[key]);
  if (Number.isNaN(seconds)) {
    throw new Error(`Unknown video scene "${key}" in tokens.video.json`);
  }
  return seconds;
}

/** The canonical closing scene for essays. */
export const defaultScene = 'citation-end-card';

/** A scene's length in frames at a given fps (default: the standard fps). */
export function sceneDurationInFrames(key, fpsValue = standardFps) {
  return Math.round(sceneSeconds(key) * fpsValue);
}

/**
 * Transition length in frames. The contract states transition frames at
 * 30 fps; scale for any other fps so motion reads identically at 60.
 */
export function transitionFrames(kind, fpsValue = standardFps) {
  const base = videoTokens.motion.video['frames-at-30fps'][kind];
  if (base === undefined) {
    throw new Error(`Unknown transition kind "${kind}" in tokens.video.json`);
  }
  return Math.round((base * fpsValue) / 30);
}
