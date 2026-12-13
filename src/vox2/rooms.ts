// VOX-02 room calibration (docs/VOX-02-BIGGER-NOT-BETTER.md §6).
// Source coordinates are in the original image's pixels; `s` and `offY` map them
// to the 1080x1920 frame: display = (x * s, y * s - offY).
// Painting rects were read off coordinate-grid views of each image (scripts/vox2/make_layers.py
// uses the same rects for the cutouts). Inches come from the project docs, never from pixels:
//   resort sizes  -> claude/reel-image-generation-prompts.md Part 3 (verified dimensional chain)
//   home (oat)    -> src/ToT/config.ts room R4 (ppi 15.94 at 2160 wide, sofa 84", back top 32")

export type Pt = [number, number];
export type Room = {
	src: string; // full photo
	srcW: number;
	srcH: number;
	s: number;
	offY: number;
	bg?: string; // wall plate (furniture + painting removed)
	art?: string; // painting crop
	fg?: string; // furniture cutout (RGBA)
	quad: [Pt, Pt, Pt, Pt]; // painting corners TL, TR, BR, BL (source px)
	artIn: { w: number; h: number }; // real painting size, inches
	furn: { label: string; w: number }; // furniture under it, inches
	centreIn?: number; // painting centre from floor, inches
	furnTopY?: number; // source px, top of the furniture (for the furniture dimension line)
	furnX?: [number, number]; // source px, furniture ends (if visible)
};

const rect = (x0: number, y0: number, x1: number, y1: number): [Pt, Pt, Pt, Pt] => [
	[x0, y0],
	[x1, y0],
	[x1, y1],
	[x0, y1],
];

export const ROOMS = {
	living: {
		src: 'reel/img/living.jpg',
		srcW: 1184,
		srcH: 2612,
		s: 1080 / 1184,
		offY: 240,
		bg: 'vox2/living-bg.jpg',
		art: 'vox2/living-art.png',
		fg: 'vox2/living-fg.png',
		quad: rect(175, 559, 1035, 1371),
		artIn: { w: 54, h: 54 },
		furn: { label: 'SOFA', w: 84 },
		centreIn: 67,
		furnTopY: 1590,
	},
	lobby: {
		src: 'reel/img/lobby.jpg',
		srcW: 1180,
		srcH: 2612,
		s: 1080 / 1180,
		offY: 233,
		bg: 'vox2/lobby-bg.jpg',
		art: 'vox2/lobby-art.png',
		fg: 'vox2/lobby-fg.png',
		quad: rect(226, 537, 1068, 1371),
		artIn: { w: 72, h: 72 },
		furn: { label: 'CHAIRS', w: 80 },
	},
	bedroom: {
		src: 'reel/img/bedroom.jpg',
		srcW: 1180,
		srcH: 2612,
		s: 1080 / 1180,
		offY: 260,
		quad: rect(74, 662, 1122, 1304),
		artIn: { w: 54, h: 32 },
		furn: { label: 'BED', w: 76 },
	},
	spa: {
		src: 'reel/img/spa.jpg',
		srcW: 1184,
		srcH: 2612,
		s: 1080 / 1184,
		offY: 137,
		quad: rect(196, 315, 992, 1390),
		artIn: { w: 40, h: 54 },
		furn: { label: 'CONSOLE', w: 66 },
	},
	penthouse: {
		src: 'reel/img/penthouse.jpg',
		srcW: 1196,
		srcH: 2612,
		s: 1080 / 1196,
		offY: 254,
		quad: [
			[124, 700],
			[1148, 644],
			[1148, 1310],
			[124, 1306],
		],
		artIn: { w: 66, h: 48 },
		furn: { label: 'SOFA', w: 96 },
	},
} satisfies Record<string, Room>;

// ---- home living room (ToT R4), shown at 0.5 scale: exactly 1080x1920 ----
export const OAT = {
	src: 'tot/img/R4.jpg',
	bg: 'vox2/oat-bg.jpg',
	fg: 'vox2/oat-fg.png',
	light: 'tot/img/R4_light.png',
	srcW: 2160,
	srcH: 3840,
	s: 0.5,
	offY: 0,
	ppi: 15.94 * 0.5, // display px per inch on the wall plane
	floorY: 2748 * 0.5,
	cx: 1058 * 0.5,
	sofa: { w: 84, top: 32, x0: 389 * 0.5, x1: 1728 * 0.5 },
};

/** A painting placed on the home wall, in display px, from inches. */
export const placeOnOat = (wIn: number, hIn: number, bottomIn: number) => {
	const w = wIn * OAT.ppi;
	const h = hIn * OAT.ppi;
	const y1 = OAT.floorY - bottomIn * OAT.ppi;
	return { x0: OAT.cx - w / 2, x1: OAT.cx + w / 2, y0: y1 - h, y1, w, h, wIn, hIn, bottomIn };
};
export const HOME_WRONG = placeOnOat(36, 24, 44); // 43% of the sofa, hung 12" above it
export const HOME_RIGHT = placeOnOat(60, 40, 40); // 71%, 8" above the sofa back

export const pct = (w: number, furn: number) => Math.round((w / furn) * 100);

export const disp = (r: { s: number; offY: number }, p: Pt): Pt => [p[0] * r.s, p[1] * r.s - r.offY];
