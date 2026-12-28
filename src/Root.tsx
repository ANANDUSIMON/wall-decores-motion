import React from 'react';
import { Composition } from 'remotion';
import { LaterReel, LR_FPS, LR_FRAMES, LR_H, LR_W } from './LaterReel/LaterReel';
import { Story3D, S3_FPS, S3_FRAMES, S3_H, S3_W } from './Story3D/Story3D';
import { FindArt, FA_FPS, FA_FRAMES, FA_H, FA_W } from './findart/FindArt';
import { RadialPaint, RP_FPS, RP_FRAMES, RP_H, RP_W } from './radial/RadialPaint';
import { VoxTalk, VT_FPS, VT_FRAMES, VT_H, VT_W } from './voxtalk/VoxTalk';
import { VoxResort, VR_FPS, VR_FRAMES, VR_H, VR_W } from './voxresort/VoxResort';
import { VoxLight2, VL2_FPS, VL2_FRAMES, VL2_H, VL2_W } from './voxlight/VoxLight2';
import { VoxLight, VL_FPS, VL_FRAMES, VL_H, VL_W } from './voxlight/VoxLight';
import { PigmentPaint, PP_FPS, PP_FRAMES, PP_H, PP_W } from './pigment/PigmentPaint';
import { HighlandPaint, HP_FPS, HP_FRAMES, HP_H, HP_W } from './highland/HighlandPaint';
import { VoxBrush, VB_FPS, VB_FRAMES, VB_H, VB_W } from './voxbrush/VoxBrush';
import { ArtPaint, AP_FPS, AP_FRAMES, AP_H, AP_W } from './artpaint/ArtPaint';
import { MountainPaint, MT_FPS, MT_FRAMES, MT_H, MT_W } from './mountain/MountainPaint';
import { FPS, WIDTH, HEIGHT } from './theme';
import { GalleryFilm, SHOTS, TOTAL_FRAMES } from './GalleryFilm';
import { PostFX } from './components/PostFX';
import { VibrantFilm, SCENES as VIBRANT_SCENES, TOTAL as VIBRANT_TOTAL } from './brand/Film';
import { FPS as VFPS, W as VW, H as VH } from './brand/theme';
import { BrandReel } from './editorial/BrandReel';
import { FPS as EFPS, W as EW, H as EH, TOTAL as ETOTAL } from './editorial/theme';
import { VectorFilm } from './vectorfilm/VectorFilm';
import { FPS as VFFPS, W as VFW, H as VFH, TOTAL as VFTOTAL } from './vectorfilm/theme';
import { ShowcaseFilm } from './showcase/ShowcaseFilm';
import { FPS as SFPS, W as SW, H as SH, TOTAL as STOTAL } from './showcase/theme';
import { VectorShowcase } from './vectorshowcase/VectorShowcase';
import { FPS as VSFPS, W as VSW, H as VSH, TOTAL as VSTOTAL } from './vectorshowcase/theme';
import { RoomShowcase, ROOM_SHOWCASE_FPS, ROOM_SHOWCASE_DURATION } from './compositions/RoomShowcase';
import { TestRoom3D } from './TestRoom3D';
import { TestRoomCinematic30, ROOM_FPS, ROOM_DURATION } from './TestRoomCinematic30';
import { LastPiece } from './LastPiece/LastPiece';
import { DURATION as LP_DURATION, FPS as LP_FPS } from './LastPiece/config';
import './Reel/fonts';
import { Reel } from './Reel/Reel';
import { DURATION as WR_DURATION, FPS as WR_FPS, W as WR_W, H as WR_H } from './Reel/config';
import { ThisOrThis } from './ToT/ToT';
import { DURATION as TOT_DURATION, FPS as TOT_FPS, W as TOT_W, H as TOT_H } from './ToT/config';
import { ParallaxRoom } from './ParallaxRoom';
import { RoomStoryML } from './RoomStoryML/RoomStoryML';
import { ColourStoryML } from './ColourStoryML/ColourStoryML';
import { DURATION as CS_DURATION, FPS as CS_FPS, W as CS_W, H as CS_H } from './ColourStoryML/config';
import { HookStoryML } from './HookStoryML/HookStoryML';
import { DURATION as HS_DURATION, FPS as HS_FPS, W as HS_W, H as HS_H } from './HookStoryML/config';
import { DURATION as RS_DURATION, FPS as RS_FPS, W as RS_W, H as RS_H } from './RoomStoryML/config';
import { DURATION_FRAMES as PR_DURATION, FPS as PR_FPS, WIDTH as PR_W, HEIGHT as PR_H } from './ParallaxRoom/timeline';
import { VoxStyleExplainer, VOX_FPS, VOX_W, VOX_H, VOX_DURATION } from './vox/VoxStyleExplainer';
import { VoxScaleRule, VOX2_FPS, VOX2_W, VOX2_H, VOX2_DURATION } from './vox2/VoxScaleRule';
import { CarMountainDrive, FPS as CMD_FPS, WIDTH as CMD_W, HEIGHT as CMD_H, DURATION as CMD_DURATION } from './CarMountainDrive';

/**
 * Each shot is registered as its own composition as well as part of the
 * whole film. That is what lets the GitHub Actions matrix put one shot on
 * each machine and render all six at once — six shots in the wall-clock time
 * of the longest one, rather than the sum of all six.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Story3D" component={Story3D} durationInFrames={S3_FRAMES} fps={S3_FPS} width={S3_W} height={S3_H} />

    <Composition id="LaterReel" component={LaterReel} durationInFrames={LR_FRAMES} fps={LR_FPS} width={LR_W} height={LR_H} />

    <Composition
      id="GalleryFilm"
      component={GalleryFilm}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />

    {SHOTS.map(({ id, Comp, durationInFrames, localCuts, fx }) => {
      const Wrapped: React.FC = () => (
        <PostFX {...fx} cutFrames={localCuts}>
          <Comp />
        </PostFX>
      );
      return (
        <Composition
          key={id}
          id={id}
          component={Wrapped}
          durationInFrames={durationInFrames}
          fps={FPS}
          width={WIDTH}
          height={HEIGHT}
        />
      );
    })}

    {/* 50s vertical brand film — Wall Decores Vibrant, S1-S5 matrix render */}
    <Composition
      id="VibrantFilm"
      component={VibrantFilm}
      durationInFrames={VIBRANT_TOTAL}
      fps={VFPS}
      width={VW}
      height={VH}
    />
    {VIBRANT_SCENES.map(({ id, C, dur }) => (
      <Composition key={id} id={id} component={C} durationInFrames={dur} fps={VFPS} width={VW} height={VH} />
    ))}

    {/* 50s vertical editorial motion-graphics film — Wall Decores Brand Reel */}
    <Composition
      id="BrandReel"
      component={BrandReel}
      durationInFrames={ETOTAL}
      fps={EFPS}
      width={EW}
      height={EH}
    />

    {/* 60s vertical vector film — room built in vector, painting laid down by brush */}
    <Composition
      id="VectorFilm"
      component={VectorFilm}
      durationInFrames={VFTOTAL}
      fps={VFFPS}
      width={VFW}
      height={VFH}
    />

    {/* 60s 1080p showcase film — 5 rooms × 5 paintings with colour palettes */}
    <Composition
      id="ShowcaseFilm"
      component={ShowcaseFilm}
      durationInFrames={STOTAL}
      fps={SFPS}
      width={SW}
      height={SH}
    />

    {/* 60s 1080p landscape vector showcase — 5 rooms re-dressed, 5 paintings painted to match */}
    <Composition
      id="VectorShowcase"
      component={VectorShowcase}
      durationInFrames={VSTOTAL}
      fps={VSFPS}
      width={VSW}
      height={VSH}
    />

    {/* 3D room visualization pipeline — Three.js canvas via @remotion/three, Lambda-safe */}
    <Composition
      id="RoomShowcase"
      component={RoomShowcase}
      durationInFrames={ROOM_SHOWCASE_DURATION}
      fps={ROOM_SHOWCASE_FPS}
      width={WIDTH}
      height={HEIGHT}
    />

    {/* Test 3D room — Lambda render pipeline smoke test */}
    <Composition
      id="TestRoom3D"
      component={TestRoom3D}
      durationInFrames={240}
      fps={30}
      width={1920}
      height={1080}
    />

    {/* 30s cinematic 3D room — heavier Lambda smoke test with full lighting + post-FX */}
    <Composition id="TestRoomCinematic30" component={TestRoomCinematic30}
      durationInFrames={ROOM_DURATION} fps={ROOM_FPS} width={1920} height={1080}
      defaultProps={{ quality: "full" }} />

    {/* "The Last Piece" — 60s brand film, landscape + vertical */}
    <Composition
      id="LastPiece"
      component={LastPiece}
      durationInFrames={LP_DURATION}
      fps={LP_FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="LastPieceVertical"
      component={LastPiece}
      durationInFrames={LP_DURATION}
      fps={LP_FPS}
      width={1080}
      height={1920}
    />
    {/* 40s vertical brand reel — 2160x3840 60fps, beat-cut, dimension graphics, ElevenLabs audio */}
    <Composition
      id="WallDecoresReel"
      component={Reel}
      durationInFrames={WR_DURATION}
      fps={WR_FPS}
      width={WR_W}
      height={WR_H}
    />
    {/* 90s vertical reel — "This… or This?" v2, 2160x3840 60fps, room montage + colour-chip A/B */}
    <Composition
      id="ThisOrThis"
      component={ThisOrThis}
      durationInFrames={TOT_DURATION}
      fps={TOT_FPS}
      width={TOT_W}
      height={TOT_H}
      defaultProps={{ withAudio: true }}
    />
    {/* 18s vertical reel — "Parallax Room", 2160x3840 30fps, 2.5D depth-layer camera illusion */}
    <Composition
      id="ParallaxRoom"
      component={ParallaxRoom}
      durationInFrames={PR_DURATION}
      fps={PR_FPS}
      width={PR_W}
      height={PR_H}
    />
    {/* 40s vertical reel — "Room Story", Malayalam Gemini VO (Kore), 1080x1920 30fps */}
    <Composition
      id="RoomStoryML"
      component={RoomStoryML}
      durationInFrames={RS_DURATION}
      fps={RS_FPS}
      width={RS_W}
      height={RS_H}
      defaultProps={{ withAudio: true }}
    />
    {/* 20s stylized toon-shaded car drive through low-poly mountain terrain,
        5 cinematic camera angles — not photorealistic, renders fine on CPU */}
    <Composition
      id="CarMountainDrive"
      component={CarMountainDrive}
      durationInFrames={CMD_DURATION}
      fps={CMD_FPS}
      width={CMD_W}
      height={CMD_H}
    />
    {/* 40s vertical reel — "Colour Story", exciting Malayalam Gemini VO (Fenrir), Revoy brush mattes, 1080x1920 30fps */}
    <Composition
      id="ColourStoryML"
      component={ColourStoryML}
      durationInFrames={CS_DURATION}
      fps={CS_FPS}
      width={CS_W}
      height={CS_H}
      defaultProps={{ withAudio: true }}
    />
    {/* "How We Pick Your Painting" — Vox-style vertical explainer, timed to the
        narration in src/vox/timeline.ts (spec: claude/vox-style-explainer-spec.md) */}
    <Composition
      id="VoxStyleExplainer"
      component={VoxStyleExplainer}
      durationInFrames={VOX_DURATION}
      fps={VOX_FPS}
      width={VOX_W}
      height={VOX_H}
      defaultProps={{ withAudio: true }}
    />
    {/* "Bigger, Not Better" — VOX-02, timed to src/vox2/timeline.ts
        (spec: claude/vox-02-bigger-not-better-script.md) */}
    <Composition
      id="VoxScaleRule"
      component={VoxScaleRule}
      durationInFrames={VOX2_DURATION}
      fps={VOX2_FPS}
      width={VOX2_W}
      height={VOX2_H}
    />
    {/* 40s vertical reel — "Hook Story", bold-showcase Malayalam Gemini VO, 4 premium
        rooms with their own already-framed art (bedroom/living/penthouse/dining),
        measured swatch alignment + colour-synced brush strokes, 1080x1920 30fps */}
    <Composition
      id="HookStoryML"
      component={HookStoryML}
      durationInFrames={HS_DURATION}
      fps={HS_FPS}
      width={HS_W}
      height={HS_H}
      defaultProps={{ withAudio: true }}
    />
      <Composition id="MountainPaint" component={MountainPaint} durationInFrames={MT_FRAMES} fps={MT_FPS} width={MT_W} height={MT_H} />
      <Composition id="ArtPaint" component={ArtPaint} durationInFrames={AP_FRAMES} fps={AP_FPS} width={AP_W} height={AP_H} />
      <Composition id="VoxBrush" component={VoxBrush} durationInFrames={VB_FRAMES} fps={VB_FPS} width={VB_W} height={VB_H} />
      <Composition id="HighlandPaint" component={HighlandPaint} durationInFrames={HP_FRAMES} fps={HP_FPS} width={HP_W} height={HP_H} />
      <Composition id="RadialPaint" component={RadialPaint} durationInFrames={RP_FRAMES} fps={RP_FPS} width={RP_W} height={RP_H} />
      <Composition id="PigmentPaint" component={PigmentPaint} durationInFrames={PP_FRAMES} fps={PP_FPS} width={PP_W} height={PP_H} />
      <Composition id="VoxLight" component={VoxLight} durationInFrames={VL_FRAMES} fps={VL_FPS} width={VL_W} height={VL_H} defaultProps={{ music: false }} />
      <Composition id="VoxLight2" component={VoxLight2} durationInFrames={VL2_FRAMES} fps={VL2_FPS} width={VL2_W} height={VL2_H} defaultProps={{ music: false }} />
      <Composition id="FindArt" component={FindArt} durationInFrames={FA_FRAMES} fps={FA_FPS} width={FA_W} height={FA_H} />
      <Composition id="VoxResort" component={VoxResort} durationInFrames={VR_FRAMES} fps={VR_FPS} width={VR_W} height={VR_H} defaultProps={{ music: false }} />
      <Composition id="VoxTalk" component={VoxTalk} durationInFrames={VT_FRAMES} fps={VT_FPS} width={VT_W} height={VT_H} />
    </>
);
