import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };

type Props = {
  start: number;
  end: number;
  role: 'outgoing' | 'incoming';
  children: React.ReactNode;
};

/**
 * THE standard scene-to-scene cut for still-photo parallax reels: a quick
 * zoom + directional motion blur, landing on a hard cut with NO
 * cross-dissolve. Two stills briefly overlapping (the classic whip-pan
 * mistake) reads as a double exposure the instant you pause the video —
 * verified against a frame-by-frame review of this exact transition before
 * this component existed. Don't reintroduce opacity blending here; if a
 * future scene genuinely wants a dissolve, build a separate `Dissolve`
 * component rather than adding an opacity prop to this one.
 */
export const WhipCut: React.FC<Props> = ({ start, end, role, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, end], [0, 1], clamp);
  if (p <= 0 && role === 'outgoing') return <>{children}</>;
  if (p <= 0 && role === 'incoming') return null;

  const progress = role === 'outgoing' ? p : 1 - p;
  const zoom = 1 + 0.28 * progress;
  const blurPx = 5 + 160 * progress;

  return (
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, filter: `blur(${blurPx}px)` }}>
      {children}
    </div>
  );
};
