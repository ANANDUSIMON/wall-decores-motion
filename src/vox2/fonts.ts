import { staticFile } from 'remotion';
import { loadFont } from '@remotion/fonts';

// Self-hosted OFL fonts (public/fonts/vox) — no Google Fonts fetch at render time.
// Fraunces 900 isn't among the self-hosted weights; 600 is the heaviest available,
// so "wall word"/"paint word" display sizes render at weight 600 (CSS requests 700-900,
// which the browser may synthesize-bold on top of the real 600 outlines).
export const SERIF = 'VoxFraunces';
export const SERIF_I = 'VoxFrauncesItalic';
export const SANS = 'VoxWorkSans';
const F = (file: string) => staticFile(`fonts/vox/${file}`);

loadFont({ family: SERIF, url: F('fraunces-latin-400-normal.woff2'), weight: '400' });
loadFont({ family: SERIF, url: F('fraunces-latin-600-normal.woff2'), weight: '600' });
loadFont({ family: SERIF, url: F('fraunces-latin-600-normal.woff2'), weight: '700' });
loadFont({ family: SERIF, url: F('fraunces-latin-600-normal.woff2'), weight: '900' });
loadFont({ family: SERIF_I, url: F('fraunces-latin-400-italic.woff2'), weight: '400', style: 'italic' });
loadFont({ family: SANS, url: F('work-sans-latin-500-normal.woff2'), weight: '500' });
loadFont({ family: SANS, url: F('work-sans-latin-600-normal.woff2'), weight: '600' });
