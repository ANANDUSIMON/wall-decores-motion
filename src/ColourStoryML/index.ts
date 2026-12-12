// Stand-alone entry for ColourStoryML (renders without bundling every other film).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { ColourStoryML } from "./ColourStoryML";
import { DURATION, FPS, H, W } from "./config";

const Root: React.FC = () =>
  React.createElement(Composition, {
    id: "ColourStoryML", component: ColourStoryML as React.FC<any>, durationInFrames: DURATION, fps: FPS, width: W, height: H,
    defaultProps: { withAudio: true },
  });
registerRoot(Root);
