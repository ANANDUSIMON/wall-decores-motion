// Stand-alone entry for RoomStoryML (preview stills without bundling every other film).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { RoomStoryML } from "./RoomStoryML";
import { DURATION, FPS, H, W } from "./config";

const Root: React.FC = () =>
  React.createElement(Composition, {
    id: "RoomStoryML", component: RoomStoryML as React.FC<any>, durationInFrames: DURATION, fps: FPS, width: W, height: H,
    defaultProps: { withAudio: true },
  });
registerRoot(Root);
