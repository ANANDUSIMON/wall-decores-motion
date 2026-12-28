import React from "react";
import { Composition, registerRoot } from "remotion";
import { LaterReel, LR_FPS, LR_FRAMES, LR_H, LR_W } from "./LaterReel";
registerRoot(() => <Composition id="LaterReel" component={LaterReel} durationInFrames={LR_FRAMES} fps={LR_FPS} width={LR_W} height={LR_H} />);
