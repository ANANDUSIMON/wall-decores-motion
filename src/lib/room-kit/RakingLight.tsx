import React from 'react';
import { AbsoluteFill, interpolate, useVideoConfig } from 'remotion';

const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };

/**
 * A soft warm diagonal light band that sweeps across a scene — for a macro
 * texture pass on a painting's impasto, or any "catches the light" beat.
 * `localSec` is seconds since the scene (not the whole video) started.
 */
export const RakingLight: React.FC<{ localSec: number; from?: number; to?: number }> = ({ localSec, from = 0.5, to = 4.5 }) => {
  const { width, height } = useVideoConfig();
  const progress = interpolate(localSec, [from, to], [0, 1], clamp);
  const x = interpolate(progress, [0, 1], [-width * 1.2, width * 1.2]);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute', left: '50%', top: '50%',
          width: width * 0.19, height: height * 1.6,
          background: 'rgba(255, 220, 180, 0.12)',
          transform: `translate(-50%, -50%) rotate(45deg) translateX(${x}px)`,
        }}
      />
    </AbsoluteFill>
  );
};
