import type { FC } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { transitionFrames, videoTokens } from '../../shared/reme-tokens.mjs';

export type CitationEndCardProps = {
  title: string;
  tagline: string;
  source: string;
  footerLeft: string;
  footerRight: string;
};

/**
 * Defaults mirror lib/site.ts (SITE.tagline, SITE.url, SITE.license) as plain
 * JSON values, because Remotion shallow-merges input props over defaultProps
 * and props travel as JSON on the command line (`--props='{...}'`). The
 * anti-drift assertions in test/video-compositions.test.ts keep these
 * aligned with the site's single source of truth.
 */
export const citationEndCardDefaults: CitationEndCardProps = {
  title: 'Open science, reviewed in public.',
  tagline: 'Essays on research papers, open-source repositories, and reproducible work.',
  source: 'researchwith.me/blog',
  footerLeft: 'https://researchwith.me',
  footerRight: 'CC BY 4.0 · No paywall',
};

const color = videoTokens.color;
const font = videoTokens.font.latin;

/** Entrance motion from the token contract: 12 frames ≈ 400 ms at 30 fps. */
const ENTER_FRAMES = transitionFrames('transition-standard');

/**
 * The essay-closing end card named by the video token contract's
 * `scene.citation-end-card` (5 s at the standard fps). Brand language matches
 * the OG images: canvas background, tomato top rule, serif headline,
 * mono metadata footer. Every color and font family is read from the
 * generated contract — no hand-picked hex values (build.mjs §44).
 */
export const CitationEndCard: FC<CitationEndCardProps> = ({
  title,
  tagline,
  source,
  footerLeft,
  footerRight,
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, ENTER_FRAMES], [0, 1], {
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ background: color.canvas, fontFamily: font.interface }}>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 18,
          background: color.action.primary,
        }}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: '72px 84px',
          opacity: enter,
          transform: `translateY(${(1 - enter) * 24}px)`,
        }}
      >
        <div
          style={{
            fontFamily: font.editorial,
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: color['text-primary'],
          }}
        >
          reme.
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div
            style={{
              fontFamily: font.editorial,
              fontSize: 84,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              fontWeight: 700,
              color: color['text-primary'],
              maxWidth: 1400,
            }}
          >
            {title}
          </div>
          <div style={{ width: 220 * enter, height: 6, background: color.action.primary }} />
          <div style={{ fontSize: 30, color: color['text-secondary'], maxWidth: 1200 }}>
            {tagline}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 24,
            fontFamily: font.metadata,
            fontSize: 24,
            color: color['text-secondary'],
          }}
        >
          <span>{source}</span>
          <span>{footerLeft}</span>
          <span>{footerRight}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
