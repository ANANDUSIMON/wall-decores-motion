import React from 'react';
import { AbsoluteFill, Audio, Easing, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { RoomScene, WhipCut, RakingLight, useRoomKit } from '../lib/room-kit';
import { EndCard } from './EndCard';
import { TextBands, BottomScrim, activeBeat } from './TextBands';
import { BEAT, FPS, PAINTING_NATURAL_SIZE, ROOM_SCENES, SCENE } from './timeline';
import { Grade } from './Grade';

const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const easeIn = Easing.in(Easing.cubic);

const REEL_DIR = 'parallax-room';
const layer = (name: string) => staticFile(`${REEL_DIR}/layers/${name}`);
const PAINTING_SRC = staticFile(`${REEL_DIR}/painting.png`);
const AUDIO_SRC = staticFile(`${REEL_DIR}/audio/mix.wav`);

const FOREGROUND_BY_VIEW: Record<string, string> = {
  left_corner: 'left_corner_foreground.png',
  front: 'front_foreground.png',
  right_angle: 'right_angle_foreground.png',
};

/**
 * `parallax-room/` is this reel's SPECIFIC assembly: which three Room Kit
 * views it uses, in what order, with what text beats. All the heavy
 * lifting — wall calibration, corner-pin, relight, depth-correct parallax,
 * the whip-cut transition — lives in src/lib/room-kit and is shared with
 * any future reel. A new reel for a different room/painting is a new file
 * like this one plus a new Room Kit bake; it should not need new geometry
 * or compositing code.
 */
export const ParallaxRoom: React.FC = () => {
  const frame = useCurrentFrame();

  const s1Kit = useRoomKit(REEL_DIR, ROOM_SCENES.S1.view);
  const s2Kit = useRoomKit(REEL_DIR, ROOM_SCENES.S2.view);
  const s3Kit = useRoomKit(REEL_DIR, ROOM_SCENES.S3.view);
  if (!s1Kit || !s2Kit || !s3Kit) return null;

  const assetsFor = (view: string) => ({
    plateSrc: staticFile(`${REEL_DIR}/room-kit/${view}/plate.png`),
    frameSrc: staticFile(`${REEL_DIR}/room-kit/${view}/frame.png`),
    foregroundSrc: layer(FOREGROUND_BY_VIEW[view]),
  });

  const showS1 = frame >= SCENE.S1.start && frame <= SCENE.T1.end - 1;
  const showS2 = frame >= SCENE.T1.start && frame <= SCENE.T2.end - 1;
  const showS3 = frame >= SCENE.T2.start && frame <= SCENE.T3.end - 1;
  const showS4 = frame >= SCENE.S4.start;

  // T3 is a plain fade to black, not a whip — S3 just dims out over its window.
  const s3FadeOpacity = interpolate(frame, [SCENE.T3.start, SCENE.T3.end - 1], [1, 0], { ...clamp, easing: easeIn });

  const beat = activeBeat(BEAT, frame / FPS);
  const closeupActive = frame >= SCENE.S2.start && frame < SCENE.T2.start;
  const s2Local = (frame - SCENE.S2.start) / FPS;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      <Grade>
        {showS1 && (
          <WhipCut start={SCENE.T1.start} end={SCENE.T1.end - 1} role="outgoing">
            <RoomScene
              kit={s1Kit}
              assets={assetsFor(ROOM_SCENES.S1.view)}
              paintingSrc={PAINTING_SRC}
              paintingNaturalSize={PAINTING_NATURAL_SIZE}
              startFrame={SCENE.S1.start}
              durationFrames={SCENE.S1.end - SCENE.S1.start}
              baseDistancePx={ROOM_SCENES.S1.baseDistancePx}
              zoomTo={ROOM_SCENES.S1.zoomTo}
            />
          </WhipCut>
        )}

        {showS2 && (
          <WhipCut start={SCENE.T1.start} end={SCENE.T1.end - 1} role="incoming">
            <WhipCut start={SCENE.T2.start} end={SCENE.T2.end - 1} role="outgoing">
              <RoomScene
                kit={s2Kit}
                assets={assetsFor(ROOM_SCENES.S2.view)}
                paintingSrc={PAINTING_SRC}
                paintingNaturalSize={PAINTING_NATURAL_SIZE}
                startFrame={SCENE.S2.start}
                durationFrames={SCENE.S2.end - SCENE.S2.start}
                baseDistancePx={ROOM_SCENES.S2.baseDistancePx}
                zoomTo={ROOM_SCENES.S2.zoomTo}
              />
              <RakingLight localSec={s2Local} />
            </WhipCut>
          </WhipCut>
        )}

        {showS3 && (
          <WhipCut start={SCENE.T2.start} end={SCENE.T2.end - 1} role="incoming">
            <div style={{ position: 'absolute', inset: 0, opacity: s3FadeOpacity }}>
              <RoomScene
                kit={s3Kit}
                assets={assetsFor(ROOM_SCENES.S3.view)}
                paintingSrc={PAINTING_SRC}
                paintingNaturalSize={PAINTING_NATURAL_SIZE}
                startFrame={SCENE.S3.start}
                durationFrames={SCENE.S3.end - SCENE.S3.start}
                baseDistancePx={ROOM_SCENES.S3.baseDistancePx}
                zoomTo={ROOM_SCENES.S3.zoomTo}
              />
            </div>
          </WhipCut>
        )}
      </Grade>

      {showS4 && <EndCard backgroundSrc={layer('closeup_wall_2_led.png')} paintingSrc={PAINTING_SRC} startFrame={SCENE.S4.start} />}

      {!showS4 && (
        <>
          <BottomScrim strength={closeupActive ? 1.15 : 1} />
          <TextBands beat={beat} />
        </>
      )}

      <Audio src={AUDIO_SRC} />
    </AbsoluteFill>
  );
};
