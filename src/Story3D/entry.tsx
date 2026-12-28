import React from "react";
import { Composition, registerRoot } from "remotion";
import { Story3D, S3_FPS, S3_FRAMES, S3_H, S3_W } from "./Story3D";
registerRoot(() => <Composition id="Story3D" component={Story3D} durationInFrames={S3_FRAMES} fps={S3_FPS} width={S3_W} height={S3_H} />);
