// Stand-alone entry for HookStoryML (renders without bundling every other film).
import React from "react";
import { Composition, registerRoot } from "remotion";
import { HookStoryML } from "./HookStoryML";
import { DURATION, FPS, H, W } from "./config";

const Root: React.FC = () =>
  React.createElement(Composition, {
    id: "HookStoryML", component: HookStoryML as React.FC<any>, durationInFrames: DURATION, fps: FPS, width: W, height: H,
    defaultProps: { withAudio: true },
  });
registerRoot(Root);
