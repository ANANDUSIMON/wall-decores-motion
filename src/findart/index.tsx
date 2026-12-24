// Stand-alone entry: only this film, so it never depends on other compositions or on network fonts.
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { FindArt, FA_FPS, FA_FRAMES, FA_H, FA_W } from './FindArt';
registerRoot(() => <Composition id="FindArt" component={FindArt} durationInFrames={FA_FRAMES} fps={FA_FPS} width={FA_W} height={FA_H} />);
