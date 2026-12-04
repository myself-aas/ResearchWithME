import type { ReactElement, ReactNode } from 'react';
import { Composition } from 'remotion';
import { describe, expect, it } from 'vitest';
import { SITE } from '@/lib/site';
import { citationEndCardDefaults } from '@/videos/remotion/components/CitationEndCard';
import { RemotionRoot } from '@/videos/remotion/Root';
import {
  defaultResolution,
  defaultScene,
  fps,
  resolutions,
  sceneDurationInFrames,
  sceneSeconds,
  transitionFrames,
  videoTokens,
} from '@/videos/shared/reme-tokens.mjs';

/**
 * The video pipeline's offline certification (the remotion-render skill's
 * browser-dependent commands cannot run where the bundled browser cannot be
 * downloaded): the composition tree is walked as plain React elements — no
 * browser, no render — and every fps/resolution/duration/transition value is
 * asserted against the generated token contract that tokens/scripts/build.mjs
 * §44 declares the single source of truth.
 */

/**
 * The props of a <Composition> this test verifies. React 19 types
 * ReactElement.props as `unknown`, so the walker needs the shape spelled out.
 */
type CompositionProps = {
  id: string;
  component: unknown;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  defaultProps: typeof citationEndCardDefaults;
  children?: ReactNode;
};

function collectCompositions(
  node: unknown,
  out: ReactElement<CompositionProps>[] = [],
): ReactElement<CompositionProps>[] {
  if (Array.isArray(node)) {
    for (const child of node) collectCompositions(child, out);
    return out;
  }
  if (!node || typeof node !== 'object') return out;
  const element = node as ReactElement<CompositionProps>;
  if (element.type === Composition) out.push(element);
  const children = element.props.children;
  if (children != null) collectCompositions(children, out);
  return out;
}

describe('video compositions ↔ generated token contract', () => {
  const compositions = collectCompositions(RemotionRoot({}));

  it('registers exactly one composition whose id is the scene token', () => {
    expect(compositions).toHaveLength(1);
    expect(Object.keys(videoTokens.motion.video.scene)).toContain('citation-end-card');
    expect(defaultScene).toBe('citation-end-card');
    expect(compositions[0].props.id).toBe(defaultScene);
    expect(compositions[0].props.component).toBeTypeOf('function');
  });

  it('takes fps, frame size, and duration from the contract, not by hand', () => {
    const [comp] = compositions;
    expect(comp.props.fps).toBe(fps.standard);
    expect(fps.standard).toBe(videoTokens.motion.video.fps.standard);
    const frame = resolutions[defaultResolution];
    expect(comp.props.width).toBe(frame.width);
    expect(comp.props.height).toBe(frame.height);
    expect(`${comp.props.width}x${comp.props.height}`).toBe(
      videoTokens.motion.video.resolution[defaultResolution],
    );
    expect(comp.props.durationInFrames).toBe(sceneDurationInFrames(defaultScene));
    expect(comp.props.durationInFrames).toBe(
      Math.round(sceneSeconds(defaultScene) * fps.standard),
    );
  });

  it('keeps defaultProps JSON-serializable, because props travel as JSON', () => {
    // The skill passes input props as inline JSON or a JSON file and Remotion
    // shallow-merges them over defaultProps — so the defaults must survive a
    // JSON round trip untouched.
    expect(JSON.parse(JSON.stringify(citationEndCardDefaults))).toEqual(citationEndCardDefaults);
    expect(compositions[0].props.defaultProps).toEqual(citationEndCardDefaults);
  });

  it('mirrors lib/site.ts so the card cannot drift from the site identity', () => {
    expect(citationEndCardDefaults.title).toBe(SITE.tagline);
    expect(citationEndCardDefaults.footerLeft).toBe(SITE.url);
    expect(citationEndCardDefaults.footerRight).toContain(SITE.license);
  });

  it('derives transition frames from the contract at any fps', () => {
    expect(transitionFrames('transition-fast')).toBe(
      videoTokens.motion.video['frames-at-30fps']['transition-fast'],
    );
    expect(transitionFrames('transition-standard')).toBe(12);
    expect(transitionFrames('transition-deliberate')).toBe(18);
    // 60 fps doubles the frame count for identical wall-clock motion.
    expect(transitionFrames('transition-standard', 60)).toBe(24);
  });

  it('parses every declared resolution and scene length', () => {
    for (const name of Object.keys(videoTokens.motion.video.resolution)) {
      const { width, height } = resolutions[name];
      expect(width, name).toBeGreaterThan(0);
      expect(height, name).toBeGreaterThan(0);
    }
    for (const key of Object.keys(videoTokens.motion.video.scene)) {
      expect(sceneSeconds(key), key).toBeGreaterThan(0);
    }
    expect(sceneDurationInFrames('citation-end-card', 60)).toBe(300);
  });
});
