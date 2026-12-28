import React from "react";
import { Composition, registerRoot } from "remotion";
import { Meet3D, M_FPS, M_FRAMES } from "./Meet3D";
registerRoot(() => <Composition id="Meet3D" component={Meet3D} durationInFrames={M_FRAMES} fps={M_FPS} width={1080} height={1920} />);
