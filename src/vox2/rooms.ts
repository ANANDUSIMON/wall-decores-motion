// Room calibration for VOX-02 "Bigger, Not Better".
// All rects/positions are in FINAL output pixels (1080x1920), after each
// source photo is scaled to 1080 wide and cropped to 1920 tall with the
// painting centred near y=640 (spec §6.2/§6.1).
//
// Measured by eye against a 100px debug grid overlaid on each photo at
// 540-wide (half output scale), then doubled to 1080-scale and corrected
// for the crop offsetY below. Painting rects hug the real photographed
// frame edges (spec §6.2 point 3 fallback): furniture inches come from the
// doc and are converted to pixels via the painting's own measured ppi.

export type Rect = { x0: number; y0: number; x1: number; y1: number };

export const rectW = (r: Rect) => r.x1 - r.x0;
export const rectH = (r: Rect) => r.y1 - r.y0;
export const rectCx = (r: Rect) => (r.x0 + r.x1) / 2;
export const rectCy = (r: Rect) => (r.y0 + r.y1) / 2;

/** Percent a painting width is of the furniture width beneath it. */
export const pct = (paintingIn: number, furnitureIn: number) => Math.round((paintingIn / furnitureIn) * 100);

export type ResortRoom = {
  img: string;
  /** vertical pixel offset applied before the 1080x1920 crop (from the 1080-wide scaled source). */
  offsetY: number;
  painting: Rect;
  paintingWidthIn: number;
  paintingHeightIn: number;
  furnitureWidthIn: number;
  furnitureLabel: string;
  /** y of the furniture's top edge in final-crop pixels, used to anchor dimension lines. */
  furnitureTopY: number;
};

export const LIVING: ResortRoom = {
  img: 'reel/img/living.jpg',
  offsetY: 226,
  painting: { x0: 156, y0: 270, x1: 956, y1: 1010 },
  paintingWidthIn: 54,
  paintingHeightIn: 54,
  furnitureWidthIn: 84,
  furnitureLabel: 'SOFA',
  furnitureTopY: 1070,
};

export const BEDROOM: ResortRoom = {
  img: 'reel/img/bedroom.jpg',
  offsetY: 166,
  painting: { x0: 84, y0: 450, x1: 1024, y1: 830 },
  paintingWidthIn: 54,
  paintingHeightIn: 32,
  furnitureWidthIn: 76,
  furnitureLabel: 'BED',
  furnitureTopY: 900,
};

export const SPA: ResortRoom = {
  img: 'reel/img/spa.jpg',
  offsetY: 106,
  painting: { x0: 136, y0: 130, x1: 920, y1: 1150 },
  paintingWidthIn: 40,
  paintingHeightIn: 54,
  furnitureWidthIn: 66,
  furnitureLabel: 'CONSOLE',
  furnitureTopY: 1200,
};

export const PENTHOUSE: ResortRoom = {
  img: 'reel/img/penthouse.jpg',
  offsetY: 242,
  painting: { x0: 112, y0: 350, x1: 1044, y1: 930 },
  paintingWidthIn: 66,
  paintingHeightIn: 48,
  furnitureWidthIn: 96,
  furnitureLabel: 'SOFA',
  furnitureTopY: 990,
};

export const LOBBY: ResortRoom = {
  img: 'reel/img/lobby.jpg',
  offsetY: 234,
  painting: { x0: 160, y0: 250, x1: 916, y1: 1030 },
  paintingWidthIn: 72,
  paintingHeightIn: 74,
  furnitureWidthIn: 96,
  furnitureLabel: 'CHAIRS',
  furnitureTopY: 1090,
};

export const RESORT = { LIVING, BEDROOM, SPA, PENTHOUSE };

// HOME_OAT — from src/ToT/config.ts room R4, halved to 1080x1920 output scale.
export const HOME_OAT = {
  img: 'tot/img/R4.jpg',
  ppi: 7.97,
  floorY: 1374,
  cx: 529,
  sofaTopY: 1119,
  sofaX0: 194.5,
  sofaX1: 864,
  /** 36x24in painting, hung too high (spec §6.2) */
  wrong: { x0: 385.5, y0: 832, x1: 672.5, y1: 1023 } as Rect,
  /** 60x40in painting, correctly sized (spec §6.2) */
  right: { x0: 290, y0: 736, x1: 768, y1: 1055 } as Rect,
  wrongWidthIn: 36,
  rightWidthIn: 60,
  furnitureWidthIn: 84,
};

export const HELICONIA_TEX = 'tot/img/N2.jpg';
export const BANANA_TEX = 'tot/img/N8.jpg';
export const GOLD_TEX = 'tot/img/P5.jpg';
export const TEAL_TEX = 'tot/img/P1.jpg';
export const SEASCAPE_TEX = 'art/c4-seascape-silver.jpg';
export const LINEN = 'tot/img/linen.jpg';
export const WEAVE_NOISE = 'weave-noise.png';
