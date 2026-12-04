import type { FC } from 'react';
import { Composition } from 'remotion';
import {
  defaultResolution,
  defaultScene,
  resolutions,
  sceneDurationInFrames,
  standardFps,
} from '../shared/reme-tokens.mjs';
import { CitationEndCard, citationEndCardDefaults } from './components/CitationEndCard';

/**
 * The Remotion root for ResearchWithMe video compositions.
 *
 * Every composition takes its fps, frame size, and duration from the
 * generated video token contract (tokens/scripts/build.mjs §44) through
 * videos/shared/reme-tokens.mjs — nothing is hand-tuned in this file.
 * Render one with:
 *
 *   npx remotion render citation-end-card out/citation-end-card.mp4
 *
 * (see videos/README.md for the full workflow, including stills, frames,
 * props, transparency, and licensing).
 */
export const RemotionRoot: FC = () => {
  const frame = resolutions[defaultResolution];
  return (
    <>
      <Composition
        id={defaultScene}
        component={CitationEndCard}
        durationInFrames={sceneDurationInFrames(defaultScene, standardFps)}
        fps={standardFps}
        width={frame.width}
        height={frame.height}
        defaultProps={citationEndCardDefaults}
      />
    </>
  );
};
