import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { RoomKitAssets, RoomKitView } from './types';
import { cornerPinAbsolute } from './cornerPin';

const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const easeInOutCubic = Easing.inOut(Easing.cubic);

/**
 * Background slowest, painting+frame mid (they live ON the wall, so they
 * move with the background — same multiplier), foreground fastest. This is
 * the one piece of physics every parallax scene shares: depth determines
 * speed. Returns a distance in OUTPUT px (at rest, i.e. before the scene's
 * own zoom compounds it) — RoomScene converts that into the plate's native
 * pixel space for you.
 */
export const parallaxDistance = (
  frame: number,
  startFrame: number,
  durationFrames: number,
  baseDistancePx: number,
  speedMultiplier: number,
) => {
  const progress = spring({
    frame: frame - startFrame,
    fps: 30,
    config: { damping: 200, stiffness: 10, mass: 0.5 },
    durationInFrames: durationFrames,
  });
  return baseDistancePx * speedMultiplier * progress;
};

type Props = {
  kit: RoomKitView;
  assets: RoomKitAssets;
  paintingSrc: string;
  /** Square paintings only, for now — matches the brand's canvas stock. */
  paintingNaturalSize: number;
  startFrame: number;
  durationFrames: number;
  /** Pan distance in OUTPUT px, signed; left-pans negative, right-pans positive. At rest (frame 0) the pan is 0; it ramps to this value. */
  baseDistancePx: number;
  zoomTo: number;
  /** How far past an exact "cover" fit the plate is overscanned, so panning never exposes an edge. 1.12 = 12% margin. */
  overscan?: number;
};

/**
 * THE standard parallax room primitive. Give it one calibrated Room Kit
 * view, an asset bundle, and a painting — it composites plate, painting
 * (corner-pinned into the wall + relit to match the room), frame, and
 * foreground furniture, each at the right depth and parallax speed.
 *
 * Every layer renders inside ONE inner container sized to the plate's own
 * native pixel dimensions (`kit.sourceSize`) — that is the single
 * coordinate space `kit.canvasCorners` was measured in, so the painting
 * lands exactly where the bake script put it with no separate conversion
 * at each call site. The whole container is then scaled up to cover the
 * actual render frame. Swapping the artwork for a new reel is just a
 * different `paintingSrc`; adding a new wall angle is just a new Room Kit
 * (see scripts/room-kit/) — nothing here should need touching per-video.
 */
export const RoomScene: React.FC<Props> = ({
  kit,
  assets,
  paintingSrc,
  paintingNaturalSize,
  startFrame,
  durationFrames,
  baseDistancePx,
  zoomTo,
  overscan = 1.12,
}) => {
  const frame = useCurrentFrame();
  const { width: OW, height: OH } = useVideoConfig();
  const local = frame - startFrame;
  const [sw, sh] = kit.sourceSize;

  const coverScale = overscan * Math.max(OW / sw, OH / sh);
  const zoom = interpolate(local, [0, durationFrames], [1, zoomTo], { ...clamp, easing: easeInOutCubic });
  const totalScale = coverScale * zoom;

  // Convert an OUTPUT-px pan target into the inner container's native-px
  // space, at the STATIC cover scale (zoom is applied once, by the outer
  // transform, so it naturally compounds the pan too — a slightly larger
  // apparent pan as the scene pushes in, matching how a real dolly reads).
  const toNative = (outputPx: number) => outputPx / coverScale;

  const wallNative = toNative(parallaxDistance(frame, startFrame, durationFrames, baseDistancePx, 1));
  const fgNative = toNative(parallaxDistance(frame, startFrame, durationFrames, baseDistancePx, 2.5));

  const warp = cornerPinAbsolute(paintingNaturalSize, paintingNaturalSize, kit.canvasCorners);
  const { brightness, tintR, tintG, tintB } = kit.relight;
  // CSS can't tint per-channel directly; approximate the room's colour cast
  // with sepia (warms/desaturates toward a common cast) + hue-rotate (steers
  // it toward the dominant channel), then apply the measured exposure.
  const warmth = tintR - tintB; // >0 room light is warm, <0 room light is cool
  const hueRotate = Math.max(-18, Math.min(18, (tintG - (tintR + tintB) / 2) * 60));
  const relightFilter = [
    `brightness(${brightness})`,
    `sepia(${Math.max(0, Math.min(0.35, warmth * 0.5))})`,
    `hue-rotate(${hueRotate}deg)`,
    `saturate(${1 + Math.abs(warmth) * 0.15})`,
  ].join(' ');

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute', left: '50%', top: '50%', width: sw, height: sh,
          transform: `translate(-50%, -50%) scale(${totalScale})`, transformOrigin: 'center',
        }}
      >
        {/* depth 0: the wall itself */}
        <Img
          src={assets.plateSrc}
          style={{ position: 'absolute', left: 0, top: 0, width: sw, height: sh, transform: `translateX(${wallNative}px)` }}
        />
        {/* depth 0: painting, corner-pinned into the calibrated wall position, lit to match the room */}
        <Img
          src={paintingSrc}
          style={{
            position: 'absolute', left: 0, top: 0, width: paintingNaturalSize, height: paintingNaturalSize,
            transform: `translateX(${wallNative}px) ${warp}`, transformOrigin: 'top left', filter: relightFilter,
          }}
        />
        {/* depth 0: baked frame (sides, bevels, cast shadow) — travels with the wall */}
        <Img
          src={assets.frameSrc}
          style={{ position: 'absolute', left: 0, top: 0, width: sw, height: sh, transform: `translateX(${wallNative}px)` }}
        />
        {/* depth ~0.9m: furniture, closest to camera, fastest parallax */}
        <Img
          src={assets.foregroundSrc}
          style={{ position: 'absolute', left: 0, top: 0, width: sw, height: sh, transform: `translateX(${fgNative}px)` }}
        />
      </div>
    </AbsoluteFill>
  );
};
