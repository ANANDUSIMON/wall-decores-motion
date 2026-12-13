import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { CaptionPill, HandArrow, TornLabel, captionChunks, twos } from './VoxKit';
import { loadFont } from '@remotion/fonts';
import { VOX_TIMELINE } from './timeline';

// "How We Pick Your Painting" — Vox-style explainer (spec: claude/vox-style-explainer-spec.md).
// Picture is timed to the narration: every trigger below reads VOX_TIMELINE, never a hard-coded frame.

// Self-hosted OFL fonts (public/fonts/vox) — no Google Fonts fetch at render time.
const SERIF = 'VoxFraunces';
const SERIF_I = 'VoxFrauncesItalic';
const SANS = 'VoxWorkSans';
const F = (file: string) => staticFile(`fonts/vox/${file}`);
loadFont({ family: SERIF, url: F('fraunces-latin-400-normal.woff2'), weight: '400' });
loadFont({ family: SERIF, url: F('fraunces-latin-600-normal.woff2'), weight: '600' });
loadFont({ family: SERIF_I, url: F('fraunces-latin-400-italic.woff2'), weight: '400', style: 'italic' });
loadFont({ family: SANS, url: F('work-sans-latin-500-normal.woff2'), weight: '500' });
loadFont({ family: SANS, url: F('work-sans-latin-600-normal.woff2'), weight: '600' });

export const VOX_FPS = 30;
export const VOX_W = 1080;
export const VOX_H = 1920;
export const VOX_DURATION = Math.ceil(VOX_TIMELINE.end * VOX_FPS);

const C = {
	paper: '#efe7da',
	ink: '#2a211a',
	inkSoft: 'rgba(42,33,26,0.62)',
	accent: '#d85a30', // the single reserved accent: "this is the match"
	rose: '#d4537e', // only for the one "doesn't belong" outline
	teak: '#5b3924',
	terracotta: '#a65a36',
	linen: '#d9ccb5',
	cream: '#f6efe3',
	gold: '#c8a870',
};
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

type Line = (typeof VOX_TIMELINE.lines)[number];
const L = (id: string): Line => {
	const l = VOX_TIMELINE.lines.find((x) => x.id === id);
	if (!l) throw new Error('missing line ' + id);
	return l;
};
const fr = (sec: number) => Math.round(sec * VOX_FPS);
/** frame at a fraction of the way through a spoken line (word-level cue estimate) */
const at = (id: string, frac = 0) => {
	const l = L(id);
	return fr(l.start + (l.end - l.start) * frac);
};
const CUT = {
	read: fr(VOX_TIMELINE.cuts.read),
	choose: fr(VOX_TIMELINE.cuts.choose),
	match: fr(VOX_TIMELINE.cuts.match),
	close: fr(VOX_TIMELINE.cuts.close),
};

/** Stepped (12fps-in-30fps feel) reveal: 0 → 1 in 3 held steps over ~6 frames. */
const stepped = (frame: number, start: number, dur = 6, steps = 3) => {
	if (frame < start) return 0;
	const p = Math.min(1, (frame - start) / dur);
	return Math.ceil(p * steps) / steps;
};
const on = (frame: number, start: number) => (frame >= start ? 1 : 0);

// ---------- room framing (room photos are 1536x1024, shown in a 1080x1120 band) ----------
const BAND_TOP = 410;
const BAND_H = 1090;
const S = BAND_H / 1024;
const OFFSET_X = -(785 * S - VOX_W / 2); // centre the painting horizontally
const P = (x: number, y: number) => ({ x: x * S + OFFSET_X, y: y * S });
const PAINT = { x0: P(460, 102).x, y0: P(460, 102).y, x1: P(1110, 522).x, y1: P(1110, 522).y };

const RoomBand: React.FC<{ src: string; scale?: number; filter?: string; children?: React.ReactNode }> = ({ src, scale = 1, filter, children }) => (
	<div style={{ position: 'absolute', left: 0, top: BAND_TOP, width: VOX_W, height: BAND_H, overflow: 'hidden' }}>
		<div
			style={{
				position: 'absolute',
				inset: 0,
				scale: String(scale),
				transformOrigin: `${VOX_W / 2}px ${(PAINT.y0 + PAINT.y1) / 2}px`,
				filter,
			}}
		>
			<Img src={staticFile(src)} style={{ position: 'absolute', left: OFFSET_X, top: 0, width: 1536 * S, height: BAND_H }} />
			{children}
		</div>
	</div>
);

// ---------- type ----------
const Eyebrow: React.FC<{ text: string; o: number }> = ({ text, o }) => (
	<div
		style={{
			position: 'absolute',
			left: 70,
			top: 214,
			fontFamily: SANS,
			fontWeight: 600,
			fontSize: 26,
			letterSpacing: 5,
			color: C.inkSoft,
			opacity: o,
		}}
	>
		{text}
	</div>
);
const Kicker: React.FC<{ children: React.ReactNode; o: number; top?: number; size?: number }> = ({ children, o, top = 250, size = 50 }) => (
	<div
		style={{
			position: 'absolute',
			left: 68,
			right: 60,
			top,
			fontFamily: SERIF,
			fontWeight: 400,
			fontSize: size,
			lineHeight: 1.12,
			color: C.ink,
			opacity: o,
			translate: `0px ${(1 - o) * 10}px`,
		}}
	>
		{children}
	</div>
);

const Tag: React.FC<{ x: number; y: number; text: string; o: number; side?: 'right' | 'left' | 'up' | 'down' }> = ({ x, y, text, o, side = 'right' }) => {
	const len = 54;
	const dx = side === 'right' ? len : side === 'left' ? -len : 0;
	const dy = side === 'up' ? -len : side === 'down' ? len : 0;
	return (
		<div style={{ position: 'absolute', left: 0, top: 0, opacity: o }}>
			<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
				<circle cx={x} cy={y} r={7} fill={C.paper} stroke={C.ink} strokeWidth={2} />
				<line x1={x} y1={y} x2={x + dx} y2={y + dy} stroke={C.paper} strokeWidth={2} />
			</svg>
			<div
				style={{
					position: 'absolute',
					left: x + dx,
					top: y + dy,
					translate: side === 'left' ? '-100% -50%' : side === 'up' ? '-50% -100%' : side === 'down' ? '-50% 0' : '0 -50%',
					background: C.paper,
					color: C.ink,
					fontFamily: SANS,
					fontWeight: 600,
					fontSize: 24,
					letterSpacing: 3,
					padding: '8px 14px',
					borderRadius: 4,
					whiteSpace: 'nowrap',
				}}
			>
				{text}
			</div>
		</div>
	);
};

// ---------- swatch strip (overlaid on the lower part of the room band) ----------
const SWATCHES = [
	{ key: 'teak', color: C.teak, room: P(800, 760), paint: P(1050, 190) },
	{ key: 'terracotta', color: C.terracotta, room: P(530, 615), paint: P(560, 230) },
	{ key: 'linen', color: C.linen, room: P(700, 575), paint: P(800, 330) },
];
const SW = { top: 850, w: 280, h: 118, gap: 30 };
const swX = (i: number) => (VOX_W - (3 * SW.w + 2 * SW.gap)) / 2 + i * (SW.w + SW.gap);

const SwatchStrip: React.FC<{ frame: number; fills: number[]; panelO: number; roomLines?: boolean; bracket?: number }> = ({
	frame,
	fills,
	panelO,
	roomLines = false,
	bracket = 0,
}) => (
	<div style={{ position: 'absolute', inset: 0, opacity: panelO }}>
		<div style={{ position: 'absolute', left: 0, right: 0, top: SW.top - 40, height: BAND_H - SW.top + 40, background: C.paper }} />
		<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
			{SWATCHES.map((s, i) => {
				const f = fills[i];
				const cx = swX(i) + SW.w / 2;
				return (
					<g key={s.key}>
						<rect x={swX(i)} y={SW.top} width={SW.w} height={SW.h} fill="none" stroke={C.inkSoft} strokeWidth={2} strokeDasharray="6 8" />
						{f > 0 && <rect x={swX(i)} y={SW.top} width={SW.w * f} height={SW.h} fill={s.color} />}
						{roomLines && f > 0 && (
							<>
								<line x1={s.room.x} y1={s.room.y} x2={cx} y2={SW.top - 40} stroke={C.paper} strokeWidth={2.5} opacity={f} />
								<circle cx={s.room.x} cy={s.room.y} r={9} fill={s.color} stroke={C.paper} strokeWidth={3} opacity={f} />
							</>
						)}
					</g>
				);
			})}
			{bracket > 0 && (
				<path
					d={`M ${swX(0)} ${SW.top + SW.h + 66} v 14 H ${swX(2) + SW.w} v -14`}
					fill="none"
					stroke={C.ink}
					strokeWidth={2.5}
					opacity={bracket}
				/>
			)}
		</svg>
		{SWATCHES.map((s, i) => (
			<div
				key={s.key}
				style={{
					position: 'absolute',
					left: swX(i),
					width: SW.w,
					top: SW.top + SW.h + 14,
					textAlign: 'center',
					fontFamily: SANS,
					fontWeight: 600,
					fontSize: 26,
					letterSpacing: 4,
					color: C.ink,
					opacity: fills[i],
				}}
			>
				{s.key.toUpperCase()}
			</div>
		))}
	</div>
);

// ---------- idle paper grain so held frames never look frozen ----------
const Grain: React.FC<{ frame: number }> = ({ frame }) => {
	const seed = Math.floor(frame / 3) % 7;
	return (
		<svg style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.07, pointerEvents: 'none' }} width={VOX_W} height={VOX_H}>
			<filter id={`g${seed}`}>
				<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} />
				<feColorMatrix type="saturate" values="0" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#g${seed})`} />
		</svg>
	);
};

// ---------- Vox shot furniture (docs/VOX-STYLE-REVERSE-ENGINEERING.md §4, §7) ----------
const INK_DARK = '#1b1511';
const EMERALD = '#1d9e75';
const ROSE = '#d4537e';

/** Hard-cut shot picker: index of the shot that `frame` falls in, given ascending cut frames. */
const pick = (frame: number, cuts: number[]) => {
	let i = 0;
	while (i < cuts.length && frame >= cuts[i]) i++;
	return i;
};
/** Picture cuts 1 frame after the caption switches (caption leads the cut, §2.1). */
const cutAt = (id: string, frac = 0) => at(id, frac) + 1;
/** Smooth camera push inside one shot (photography never steps). */
const push = (frame: number, a: number, b: number, amt = 0.04) =>
	interpolate(frame, [a, b], [0, amt], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) });
/** Overlay entrance on twos: held every 2nd frame, 3 steps. */
const pop = (frame: number, start: number, dur = 6) => stepped(twos(frame), start, dur, 3);

const GridPaper: React.FC = () => (
	<AbsoluteFill style={{ background: C.paper }}>
		<svg width={VOX_W} height={VOX_H} style={{ position: 'absolute', inset: 0 }}>
			<defs>
				<pattern id="gp-s" width={27} height={27} patternUnits="userSpaceOnUse">
					<path d="M 27 0 L 0 0 0 27" fill="none" stroke="rgba(42,33,26,0.06)" strokeWidth={1} />
				</pattern>
				<pattern id="gp-l" width={135} height={135} patternUnits="userSpaceOnUse">
					<rect width={135} height={135} fill="url(#gp-s)" />
					<path d="M 135 0 L 0 0 0 135" fill="none" stroke="rgba(42,33,26,0.11)" strokeWidth={1.5} />
				</pattern>
				<radialGradient id="gp-v" cx="50%" cy="45%" r="75%">
					<stop offset="60%" stopColor="rgba(0,0,0,0)" />
					<stop offset="100%" stopColor="rgba(60,40,20,0.16)" />
				</radialGradient>
			</defs>
			<rect width="100%" height="100%" fill="url(#gp-l)" />
			<rect width="100%" height="100%" fill="url(#gp-v)" />
		</svg>
	</AbsoluteFill>
);

/** Dark title slide with letter-spaced caps (Vox "CUTTING THE CURVE" panel). */
const DarkPanel: React.FC<{ frame: number; start: number; eyebrow?: string; title: React.ReactNode; top?: number; children?: React.ReactNode }> = ({
	frame,
	start,
	eyebrow,
	title,
	top = 760,
	children,
}) => {
	const rule = interpolate(frame, [start + 4, start + 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
	return (
		<AbsoluteFill style={{ background: INK_DARK }}>
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 42%, rgba(200,168,112,0.10), rgba(0,0,0,0) 62%)' }} />
			{eyebrow && (
				<div style={{ position: 'absolute', left: 0, right: 0, top: top - 90, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 26, letterSpacing: 10, color: C.gold, opacity: pop(frame, start) }}>
					{eyebrow}
				</div>
			)}
			<div
				style={{
					position: 'absolute',
					left: 60,
					right: 60,
					top,
					textAlign: 'center',
					fontFamily: SANS,
					fontWeight: 600,
					fontSize: 62,
					lineHeight: 1.25,
					letterSpacing: 12,
					color: C.cream,
					opacity: pop(frame, start + 2),
				}}
			>
				{title}
			</div>
			<div style={{ position: 'absolute', left: (VOX_W - 360 * rule) / 2, width: 360 * rule, top: top - 34, height: 3, background: C.gold }} />
			{children}
		</AbsoluteFill>
	);
};

/** Full-frame cover crop of a 1536x1024 room photo, centred on a source point. */
const photoMap = (fx: number, fy: number, zoom: number) => {
	const k = (VOX_H / 1024) * zoom;
	const left = Math.min(0, Math.max(VOX_W - 1536 * k, VOX_W / 2 - fx * k));
	const top = Math.min(0, Math.max(VOX_H - 1024 * k, VOX_H / 2 - fy * k));
	return { k, left, top, P: (x: number, y: number) => ({ x: left + x * k, y: top + y * k }) };
};
const Photo: React.FC<{ src: string; fx: number; fy: number; zoom?: number; filter?: string }> = ({ src, fx, fy, zoom = 1, filter }) => {
	const m = photoMap(fx, fy, zoom);
	return (
		<AbsoluteFill style={{ overflow: 'hidden', background: INK_DARK }}>
			<Img src={staticFile(src)} style={{ position: 'absolute', left: m.left, top: m.top, width: 1536 * m.k, height: 1024 * m.k, filter }} />
		</AbsoluteFill>
	);
};

/** A print laid on the graph paper (Vox photo-on-board), with a thin white border. */
const Print: React.FC<{ src: string; w: number; h: number; cy?: number; rot?: number; scale?: number; pos?: string }> = ({
	src,
	w,
	h,
	cy = 860,
	rot = -1.2,
	scale = 1,
	pos = '50% 50%',
}) => (
	<div
		style={{
			position: 'absolute',
			left: (VOX_W - w) / 2,
			top: cy - h / 2,
			width: w,
			height: h,
			rotate: `${rot}deg`,
			scale: String(scale),
			background: '#fbf8f2',
			padding: 14,
			boxSizing: 'border-box',
			boxShadow: '0 22px 50px rgba(40,25,10,0.28), 0 3px 8px rgba(40,25,10,0.18)',
		}}
	>
		<Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos }} />
	</div>
);

/** Emerald serif annotation (Vox's blue "foreground" words). */
const Annot: React.FC<{ x: number; y: number; o: number; children: React.ReactNode; size?: number; color?: string }> = ({
	x,
	y,
	o,
	children,
	size = 56,
	color = EMERALD,
}) => (
	<div style={{ position: 'absolute', left: x, top: y, fontFamily: SERIF, fontSize: size, color, opacity: o, whiteSpace: 'nowrap', textShadow: '0 1px 0 rgba(255,255,255,0.35)' }}>
		{children}
	</div>
);

/** Paper chip that a sampled colour fills into, sliding in on twos. */
const Chip: React.FC<{ color: string; label: string; p: number; y?: number }> = ({ color, label, p, y = 1150 }) => (
	<div style={{ position: 'absolute', left: 70 - (1 - p) * 120, top: y, opacity: p > 0 ? 1 : 0, rotate: '-1deg' }}>
		<div style={{ background: '#fbf8f2', padding: 14, boxShadow: '0 14px 30px rgba(0,0,0,0.3)' }}>
			<div style={{ width: 300, height: 170, background: color }} />
			<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 28, letterSpacing: 6, color: C.ink, marginTop: 12 }}>{label}</div>
		</div>
	</div>
);

// ---------- shot boundaries (shared with the punch-in pass) ----------
const HOOK_CUTS = [cutAt('l02'), cutAt('l02', 0.27), cutAt('l02', 0.55), cutAt('l03'), cutAt('l04'), cutAt('l04', 0.55), cutAt('l05'), cutAt('l06')];
const READ_CUTS = [cutAt('l08'), cutAt('l09'), cutAt('l10'), cutAt('l11')];
const CHOOSE_CUTS = [cutAt('l13'), cutAt('l14'), cutAt('l15'), cutAt('l16'), cutAt('l17')];
const MATCH_CUTS = [cutAt('l19'), cutAt('l20')];

/** Every hard cut in the film, in order. */
const ALL_CUTS = [0, ...HOOK_CUTS, CUT.read, ...READ_CUTS, CUT.choose, ...CHOOSE_CUTS, CUT.match, ...MATCH_CUTS, CUT.close];
/** Vox punch-in pass: a shot longer than ~1.6s is split by hard scale jumps (1.0 / 1.12),
 *  so the edit keeps a 1.3-1.6s average shot like the references. The parallax hold and the
 *  ending are left alone: they are the film's breathing room (§2.1 device 7). */
const punchScale = (frame: number) => {
	const i = pick(frame, ALL_CUTS) - 1;
	const a = ALL_CUTS[i];
	const b = ALL_CUTS[i + 1];
	if (b === undefined || a >= MATCH_CUTS[1]) return { scale: 1, origin: '50% 45%' };
	const n = Math.max(1, Math.round((b - a) / 46));
	const k = Math.min(n - 1, Math.floor(((frame - a) / (b - a)) * n));
	const origins = ['50% 42%', '50% 58%', '50% 48%'];
	return { scale: k % 2 === 1 ? 1.08 : 1, origin: origins[(i + k) % 3] };
};

// ---------- HOOK: "this room is wrong" ----------
const Hook: React.FC<{ frame: number }> = ({ frame }) => {
	const cuts = HOOK_CUTS;
	const s = pick(frame, cuts);
	const s0 = s === 0 ? 0 : cuts[s - 1];
	const s1 = cuts[s] ?? CUT.read;
	const pu = push(frame, s0, s1);

	if (s === 0) {
		// establishing shot on graph paper + rack focus + torn label (video B opening)
		const blur = interpolate(frame, [4, 20], [14, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
		return (
			<>
				<GridPaper />
				<Eyebrow text="HOW WE PICK YOUR PAINTING" o={pop(frame, 2)} />
				<RoomBand src="vox-explainer/room-wrong.jpg" scale={1 + pu * 0.6} filter={blur > 0.2 ? `blur(${blur}px)` : undefined} />
				<TornLabel x={70} y={276} w={390} h={104} p={pop(frame, at('l01', 0.15))} bg={C.accent} rot={-2.5}>
					<span style={{ fontFamily: SERIF, fontSize: 52, color: C.cream }}>
						Look at <span style={{ fontFamily: SERIF_I, fontStyle: 'italic' }}>this</span>
					</span>
				</TornLabel>
				<HandArrow from={{ x: 470, y: 340 }} to={{ x: 560, y: BAND_TOP + 60 }} bend={-0.45} p={Math.max(0, (twos(frame) - at('l01', 0.45)) / 10)} color={C.accent} />
			</>
		);
	}
	if (s <= 3) {
		// three detail punch-ins, cut on each colour word
		const d = [
			{ fx: 820, fy: 800, zoom: 1.25, tag: 'TEAK', tx: 820, ty: 790, note: 'warm teak' },
			{ fx: 720, fy: 640, zoom: 1.3, tag: 'LINEN', tx: 760, ty: 660, note: 'soft linen' },
			{ fx: 540, fy: 620, zoom: 1.45, tag: 'TERRACOTTA', tx: 532, ty: 625, note: 'terracotta' },
		][s - 1];
		const m = photoMap(d.fx, d.fy, d.zoom * (1 + pu));
		const p = m.P(d.tx, d.ty);
		return (
			<>
				<Photo src="vox-explainer/room-wrong.jpg" fx={d.fx} fy={d.fy} zoom={d.zoom * (1 + pu)} />
				<Tag x={p.x} y={p.y} text={d.tag} side="up" o={pop(frame, s0 + 3)} />
			</>
		);
	}
	if (s === 4) {
		// back wide; the painting is circled
		const outline = pop(frame, at('l03', 0.45));
		return (
			<>
				<GridPaper />
				<RoomBand src="vox-explainer/room-wrong.jpg" scale={1.1 + pu * 0.5}>
					<div
						style={{
							position: 'absolute',
							left: PAINT.x0 - 16,
							top: PAINT.y0 - 16,
							width: PAINT.x1 - PAINT.x0 + 32,
							height: PAINT.y1 - PAINT.y0 + 32,
							border: `7px solid ${ROSE}`,
							borderRadius: 10,
							opacity: outline,
							scale: String(0.94 + 0.06 * outline),
						}}
					/>
				</RoomBand>
				<Annot x={70} y={262} o={pop(frame, at('l03', 0.5))} color={ROSE}>
					except <span style={{ fontFamily: SERIF_I, fontStyle: 'italic' }}>the painting</span>
				</Annot>
				<HandArrow from={{ x: 420, y: 345 }} to={{ x: 470, y: BAND_TOP + 90 }} bend={0.4} p={Math.max(0, (twos(frame) - at('l03', 0.55)) / 10)} color={ROSE} />
			</>
		);
	}
	if (s === 5 || s === 6) {
		// "this is bad": the drained, flat version (video B)
		const close = s === 6;
		return (
			<>
				{close ? (
					<Photo src="vox-explainer/room-wrong.jpg" fx={785} fy={312} zoom={1.05 * (1 + pu)} filter="grayscale(1) brightness(0.7)" />
				) : (
					<>
						<GridPaper />
						<RoomBand src="vox-explainer/room-wrong.jpg" scale={1.32 + pu * 0.5} filter="grayscale(1) brightness(0.72)" />
					</>
				)}
				<div style={{ position: 'absolute', left: 68, top: close ? 300 : 262 }}>
					<span
						style={{
							fontFamily: SERIF,
							fontSize: 60,
							color: C.ink,
							background: `linear-gradient(${C.cream} 0%, ${C.cream} 50%, ${C.gold} 50%, ${C.gold} 92%, ${C.cream} 92%)`,
							padding: '2px 14px 6px',
							boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
							opacity: close ? 1 : pop(frame, at('l04', 0.1)),
						}}
					>
						{close ? 'belongs to nothing' : 'cold. loud.'}
					</span>
				</div>
			</>
		);
	}
	if (s === 7) {
		return (
			<DarkPanel
				frame={frame}
				start={s0}
				title={
					<>
						MOST WALLS
						<br />
						DON'T NEED
						<br />
						<span style={{ color: frame < s0 + 14 ? 'transparent' : C.cream, WebkitTextStroke: `2px ${C.cream}` }}>MORE ART</span>
					</>
				}
			/>
		);
	}
	// s === 8: the empty wall, "the right art"
	return (
		<>
			<GridPaper />
			<RoomBand src="vox-explainer/room-empty.jpg" scale={1 + pu * 0.6} />
			<Kicker o={pop(frame, s0 + 2)} top={256} size={60}>
				They need the{' '}
				<span style={{ fontFamily: SERIF_I, fontStyle: 'italic', color: C.accent, background: `linear-gradient(transparent 62%, rgba(200,168,112,0.55) 62%)` }}>
					right
				</span>{' '}
				art.
			</Kicker>
		</>
	);
};

// ---------- READ: the room tells you ----------
const READ_D = [
	{ id: 'l08', fx: 820, fy: 800, zoom: 1.3, color: C.teak, label: 'TEAK', note: 'deep, warm brown', tx: 820, ty: 790 },
	{ id: 'l09', fx: 540, fy: 620, zoom: 1.5, color: C.terracotta, label: 'TERRACOTTA', note: 'soft, sun-baked', tx: 532, ty: 625 },
	{ id: 'l10', fx: 720, fy: 640, zoom: 1.35, color: C.linen, label: 'LINEN', note: 'pale, quiet, calm', tx: 760, ty: 660 },
];
const Read: React.FC<{ frame: number }> = ({ frame }) => {
	const cuts = READ_CUTS;
	const s = pick(frame, cuts);
	const s0 = s === 0 ? CUT.read : cuts[s - 1];
	const s1 = cuts[s] ?? CUT.choose;
	const pu = push(frame, s0, s1);
	if (s === 0) return <DarkPanel frame={frame} start={s0} eyebrow="STEP 1" title="READ THE ROOM" />;
	if (s <= 3) {
		const d = READ_D[s - 1];
		const m = photoMap(d.fx, d.fy, d.zoom * (1 + pu));
		const p = m.P(d.tx, d.ty);
		const ann = pop(frame, at(d.id, 0.35));
		return (
			<>
				<Photo src="vox-explainer/room-empty.jpg" fx={d.fx} fy={d.fy} zoom={d.zoom * (1 + pu)} />
				<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
					<circle cx={p.x} cy={p.y} r={16} fill={d.color} stroke={C.cream} strokeWidth={5} opacity={pop(frame, s0 + 2)} />
				</svg>
				<Chip color={d.color} label={d.label} p={pop(frame, s0 + 4, 8)} />
				<div style={{ position: 'absolute', left: 96, top: 230, background: 'rgba(246,239,227,0.92)', padding: '8px 22px 14px', opacity: ann, rotate: '-1deg' }}>
					<Annot x={22} y={6} o={1}>
						<span style={{ position: 'relative' }}>{d.note}</span>
					</Annot>
					<div style={{ fontFamily: SERIF, fontSize: 56, visibility: 'hidden' }}>{d.note}</div>
				</div>
				<HandArrow from={{ x: 300, y: 340 }} to={{ x: p.x - 10, y: p.y - 28 }} bend={-0.3} p={Math.max(0, (twos(frame) - at(d.id, 0.45)) / 10)} color={C.cream} width={7} />
			</>
		);
	}
	// s === 4: the palette, assembled
	return (
		<>
			<GridPaper />
			<Kicker o={1} top={252} size={54}>
				The room's <span style={{ fontFamily: SERIF_I, fontStyle: 'italic', color: EMERALD }}>own palette</span>
			</Kicker>
			<RoomBand src="vox-explainer/room-empty.jpg">
				<SwatchStrip frame={frame} fills={[pop(frame, s0), pop(frame, s0 + 4), pop(frame, s0 + 8)]} panelO={1} roomLines bracket={pop(frame, at('l11', 0.5))} />
			</RoomBand>
		</>
	);
};

// ---------- CHOOSE: three directions, one answer ----------
const CHOICES = [
	{ id: 'l13', src: 'vox-explainer/card-abstract.jpg', w: 940, h: 604, label: 'geometric abstract', rot: -1.4 },
	{ id: 'l14', src: 'vox-explainer/card-landscape.jpg', w: 940, h: 627, label: 'riverside landscape', rot: 1.1 },
	{ id: 'l15', src: 'vox-explainer/card-lotus.jpg', w: 800, h: 800, label: 'botanical lotus', rot: -0.8 },
];
const MatchCurve: React.FC<{ frame: number; start: number }> = ({ frame, start }) => {
	const decide = at('l17', 0.45);
	const decided = frame >= decide;
	const draw = interpolate(frame, [start + 6, start + 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
	const base = 1300;
	const peak = 700;
	const gx = (x: number) => base - (base - peak) * Math.exp(-(((x - 540) / 210) ** 2));
	const pts = Array.from({ length: 91 }, (_, i) => 90 + i * 10);
	const d = 'M ' + pts.map((x) => `${x} ${gx(x).toFixed(1)}`).join(' L ');
	const thumbs = [
		{ src: CHOICES[1].src, x: 215, w: 230, h: 154, chosen: false },
		{ src: CHOICES[0].src, x: 540, w: 270, h: 174, chosen: true },
		{ src: CHOICES[2].src, x: 865, w: 180, h: 180, chosen: false },
	];
	return (
		<DarkPanel frame={frame} start={start} title="THE MATCH CURVE" top={360}>
			<svg style={{ position: 'absolute', left: 0, top: 0 }} width={VOX_W} height={VOX_H}>
				<path d={d} fill="none" stroke={C.gold} strokeWidth={6} strokeLinecap="round" strokeDasharray={1800} strokeDashoffset={1800 * (1 - draw)} />
				<line x1={540} y1={peak - 40} x2={540} y2={base + 20} stroke={ROSE} strokeWidth={3} strokeDasharray="10 12" opacity={pop(frame, start + 10)} />
			</svg>
			{thumbs.map((t, i) => {
				const o = t.chosen ? 1 : pop(frame, start + 4 + i * 2);
				const dim = decided && !t.chosen;
				const y = gx(t.x) - t.h - 26;
				return (
					<div key={t.src} style={{ position: 'absolute', left: t.x - t.w / 2, top: y, width: t.w, height: t.h, opacity: o * (dim ? 0.35 : 1), scale: String(dim ? 0.9 : 1) }}>
						<Img src={staticFile(t.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: dim ? 'grayscale(1)' : 'none', border: '6px solid #fbf8f2', boxSizing: 'border-box' }} />
						{t.chosen && decided && <div style={{ position: 'absolute', inset: -12, border: `7px solid ${C.accent}`, opacity: pop(frame, decide) }} />}
					</div>
				);
			})}
			{/* CLIP 1 / CLIP 2 bars, re-cast as ROOM / PAINTING meeting at the peak */}
			{[
				{ t: 'ROOM', x: 150, y: base + 70 },
				{ t: 'PAINTING', x: 540, y: base + 130 },
			].map((b, i) => (
				<div
					key={b.t}
					style={{
						position: 'absolute',
						left: b.x,
						top: b.y,
						width: 390,
						height: 46,
						background: 'rgba(232,223,208,0.82)',
						color: INK_DARK,
						fontFamily: SANS,
						fontWeight: 600,
						fontSize: 22,
						letterSpacing: 8,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						opacity: pop(frame, start + 8 + i * 2),
					}}
				>
					{b.t}
				</div>
			))}
		</DarkPanel>
	);
};
const Choose: React.FC<{ frame: number }> = ({ frame }) => {
	const cuts = CHOOSE_CUTS;
	const s = pick(frame, cuts);
	const s0 = s === 0 ? CUT.choose : cuts[s - 1];
	const s1 = cuts[s] ?? CUT.match;
	const pu = push(frame, s0, s1, 0.05);
	if (s === 0) return <DarkPanel frame={frame} start={s0} eyebrow="STEP 2" title={<>CHOOSE A<br />DIRECTION</>} />;
	if (s <= 3) {
		const c = CHOICES[s - 1];
		return (
			<>
				<GridPaper />
				<Print src={c.src} w={c.w} h={c.h} rot={c.rot} scale={1 + pu} cy={900} />
				<TornLabel x={80} y={c.h > 700 ? 300 : 380} w={500} h={96} p={pop(frame, s0 + 3)} bg={C.accent} rot={-2}>
					<span style={{ fontFamily: SERIF, fontSize: 46, color: C.cream }}>{c.label}</span>
				</TornLabel>
				{c.id === 'l14' && (
					<Annot x={560} y={1250} o={pop(frame, at('l14', 0.55))} size={52}>
						<span style={{ fontFamily: SERIF_I, fontStyle: 'italic' }}>golden light</span>
					</Annot>
				)}
			</>
		);
	}
	if (s === 4) {
		return (
			<>
				<GridPaper />
				<Kicker o={1} top={250} size={56}>
					Each one is <span style={{ fontFamily: SERIF_I, fontStyle: 'italic' }}>beautiful.</span>
				</Kicker>
				{CHOICES.map((c, i) => (
					<div key={c.src} style={{ position: 'absolute', left: 90, top: 410 + i * 370, width: 900, height: 330, opacity: i === 0 ? 1 : pop(frame, s0 + (i - 1) * 2), rotate: `${[-1, 0.8, -0.5][i]}deg`, boxShadow: '0 16px 34px rgba(40,25,10,0.25)', border: '10px solid #fbf8f2', boxSizing: 'border-box' }}>
						<Img src={staticFile(c.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
					</div>
				))}
			</>
		);
	}
	return <MatchCurve frame={frame} start={s0} />;
};

// ---------- MATCH: payoff, then 2.5D parallax ----------
const ParallaxRoom: React.FC<{ frame: number; start: number; end: number }> = ({ frame, start, end }) => {
	const d = interpolate(frame, [start, end], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
	const origin = `${VOX_W / 2}px ${(PAINT.y0 + PAINT.y1) / 2}px`;
	const layer = (scale: number, dy: number): React.CSSProperties => ({ position: 'absolute', inset: 0, scale: String(scale), translate: `0px ${dy}px`, transformOrigin: origin });
	const img: React.CSSProperties = { position: 'absolute', left: OFFSET_X, top: 0, width: 1536 * S, height: BAND_H };
	return (
		<div style={{ position: 'absolute', left: 0, top: BAND_TOP, width: VOX_W, height: BAND_H, overflow: 'hidden' }}>
			{/* background plate: wall, window (moves least) */}
			<div style={layer(1.02 + 0.03 * d, -6 * d)}>
				<Img src={staticFile('vox-explainer/layer-bg.jpg')} style={img} />
			</div>
			{/* midground: the painting */}
			<div style={layer(1.02 + 0.048 * d, -10 * d)}>
				<Img
					src={staticFile('vox-explainer/card-abstract.jpg')}
					style={{ position: 'absolute', left: P(463, 105).x, top: P(463, 105).y, width: 644 * S, height: 414 * S, boxShadow: `0 ${14 * d}px ${34 * d}px rgba(0,0,0,${0.25 * d})` }}
				/>
			</div>
			{/* foreground: sofa, table, chair, rug (moves most) */}
			<div style={layer(1.02 + 0.085 * d, 22 * d)}>
				<Img src={staticFile('vox-explainer/layer-fg.png')} style={img} />
			</div>
		</div>
	);
};
const Match: React.FC<{ frame: number }> = ({ frame }) => {
	const cuts = MATCH_CUTS;
	const s = pick(frame, cuts);
	const s0 = s === 0 ? CUT.match : cuts[s - 1];
	if (s === 0) {
		return (
			<>
				<GridPaper />
				<RoomBand src="vox-explainer/room-right.jpg" scale={1 + push(frame, s0, cuts[0], 0.02)} />
				<TornLabel x={70} y={276} w={400} h={104} p={pop(frame, s0 + 3)} bg={C.accent} rot={-2.5}>
					<span style={{ fontFamily: SERIF, fontSize: 50, color: C.cream }}>
						here <span style={{ fontFamily: SERIF_I, fontStyle: 'italic' }}>it is</span>
					</span>
				</TornLabel>
			</>
		);
	}
	if (s === 1) {
		const draw = interpolate(frame, [at('l19', 0.05), at('l19', 0.75)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
		return (
			<>
				<GridPaper />
				<Kicker o={1} top={252} size={54}>
					The room's colours, <span style={{ fontFamily: SERIF_I, fontStyle: 'italic', color: EMERALD }}>on the wall</span>
				</Kicker>
				<RoomBand src="vox-explainer/room-right.jpg">
					<SwatchStrip frame={frame} fills={[1, 1, 1]} panelO={1} />
					<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
						{SWATCHES.map((sw, i) => {
							const x0 = swX(i) + SW.w / 2;
							const y0 = SW.top;
							return (
								<g key={sw.key}>
									<path
										d={`M ${x0} ${y0} C ${x0} ${y0 - 160}, ${sw.paint.x} ${sw.paint.y + 160}, ${sw.paint.x} ${sw.paint.y}`}
										fill="none"
										stroke={C.paper}
										strokeWidth={4}
										strokeDasharray="14 10"
										opacity={Math.ceil(draw * 3) / 3}
									/>
									{draw > 0.98 && <circle cx={sw.paint.x} cy={sw.paint.y} r={11} fill={sw.color} stroke={C.paper} strokeWidth={3} />}
								</g>
							);
						})}
					</svg>
					<div
						style={{
							position: 'absolute',
							left: PAINT.x1 - 236,
							top: PAINT.y0 - 64,
							background: C.accent,
							color: C.cream,
							fontFamily: SANS,
							fontWeight: 600,
							fontSize: 26,
							letterSpacing: 4,
							padding: '10px 18px',
							rotate: '-2deg',
							opacity: pop(frame, at('l19', 0.85)),
						}}
					>
						✓ MATCHED
					</div>
				</RoomBand>
			</>
		);
	}
	// s === 2: the long hold, 3-layer parallax dolly (video B's "immerse in the photo")
	return (
		<>
			<GridPaper />
			<Kicker o={pop(frame, s0 + 2)} top={250} size={56}>
				It doesn't compete.
			</Kicker>
			<Kicker o={pop(frame, at('l21'))} top={318} size={56}>
				It <span style={{ fontFamily: SERIF_I, fontStyle: 'italic', color: C.accent }}>finishes</span> it.
			</Kicker>
			<ParallaxRoom frame={frame} start={s0} end={CUT.close} />
		</>
	);
};

// ---------- CLOSE ----------
const Close: React.FC<{ frame: number }> = ({ frame }) => {
	const s0 = CUT.close;
	const mark = pop(frame, fr(VOX_TIMELINE.lastWordEnd + 0.5), 8);
	const fill = frame >= at('l23') + 10;
	return (
		<DarkPanel frame={frame} start={s0} title="" top={600}>
			<div style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontFamily: SERIF, fontSize: 96, color: C.cream, opacity: pop(frame, at('l22')) }}>
				Not decoration.
			</div>
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: 770,
					textAlign: 'center',
					fontFamily: SERIF_I,
					fontStyle: 'italic',
					fontSize: 124,
					color: fill ? C.accent : 'transparent',
					WebkitTextStroke: `2px ${C.accent}`,
					opacity: pop(frame, at('l23')),
				}}
			>
				Completion.
			</div>
			{/* wordmark sticker with a dashed rose line (Vox logo sticker) */}
			<div style={{ position: 'absolute', left: 0, right: 0, top: 1100, display: 'flex', justifyContent: 'center', opacity: mark > 0 ? 1 : 0 }}>
				<div style={{ rotate: '-3deg', scale: String(0.9 + 0.1 * mark), background: C.gold, padding: '26px 44px 22px', boxShadow: '0 16px 30px rgba(0,0,0,0.4)', borderRadius: 6, textAlign: 'center' }}>
					<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 46, letterSpacing: 14, color: INK_DARK }}>WALL DECORES</div>
					<div style={{ height: 0, borderTop: `3px dashed ${ROSE}`, margin: '12px 0 10px' }} />
					<div style={{ fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 32, color: INK_DARK }}>Artisan · Collectives</div>
				</div>
			</div>
			<div style={{ position: 'absolute', left: 0, right: 0, top: 1330, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: 2, color: 'rgba(232,223,208,0.78)', opacity: mark }}>
				walldecores.com · @wall_decores_artisan · 9037790012
			</div>
		</DarkPanel>
	);
};

const CHUNKS = captionChunks(VOX_TIMELINE.lines);

export const VoxStyleExplainer: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
	const frame = useCurrentFrame();
	const dark = frame >= CUT.close;
	const punch = punchScale(frame);
	return (
		<AbsoluteFill style={{ background: C.paper }}>
			<AbsoluteFill style={{ scale: String(punch.scale), transformOrigin: punch.origin }}>
				{frame < CUT.read && <Hook frame={frame} />}
				{frame >= CUT.read && frame < CUT.choose && <Read frame={frame} />}
				{frame >= CUT.choose && frame < CUT.match && <Choose frame={frame} />}
				{frame >= CUT.match && frame < CUT.close && <Match frame={frame} />}
				{dark && <Close frame={frame} />}
			</AbsoluteFill>
			<Grain frame={frame} />
			<CaptionPill t={frame / VOX_FPS} chunks={CHUNKS} font={SANS} bg={C.accent} fg={C.cream} />
			{withAudio && VOX_TIMELINE.audio ? <Audio src={staticFile(VOX_TIMELINE.audio)} /> : null}
		</AbsoluteFill>
	);
};
