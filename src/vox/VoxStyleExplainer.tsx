import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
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

const RoomBand: React.FC<{ src: string; scale?: number; children?: React.ReactNode }> = ({ src, scale = 1, children }) => (
	<div style={{ position: 'absolute', left: 0, top: BAND_TOP, width: VOX_W, height: BAND_H, overflow: 'hidden' }}>
		<div
			style={{
				position: 'absolute',
				inset: 0,
				scale: String(scale),
				transformOrigin: `${VOX_W / 2}px ${(PAINT.y0 + PAINT.y1) / 2}px`,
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

// ---------- beats ----------
const Hook: React.FC<{ frame: number }> = ({ frame }) => {
	const push = interpolate(frame, [0, CUT.read], [1, 1.02], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	const outline = stepped(frame, at('l03', 0.55), 6);
	return (
		<>
			<Eyebrow text="HOW WE PICK YOUR PAINTING" o={stepped(frame, at('l01'))} />
			<RoomBand src="vox-explainer/room-wrong.jpg" scale={push}>
				<Tag x={P(820, 800).x} y={P(820, 800).y} text="TEAK" side="down" o={stepped(frame, at('l02', 0.0))} />
				<Tag x={P(1000, 662).x} y={P(1000, 662).y} text="LINEN" side="down" o={stepped(frame, at('l02', 0.36))} />
				<Tag x={P(530, 625).x} y={P(530, 625).y} text="TERRACOTTA" side="down" o={stepped(frame, at('l02', 0.66))} />
				{outline > 0 && (
					<div
						style={{
							position: 'absolute',
							left: PAINT.x0 - 14,
							top: PAINT.y0 - 14,
							width: PAINT.x1 - PAINT.x0 + 28,
							height: PAINT.y1 - PAINT.y0 + 28,
							border: `6px solid ${C.rose}`,
							opacity: outline,
						}}
					/>
				)}
			</RoomBand>
			<Kicker o={stepped(frame, at('l05'))}>Most walls don't need more art.</Kicker>
			{frame >= at('l06') && (
				<Kicker o={stepped(frame, at('l06'))} top={250 + 60}>
					They need the <span style={{ fontFamily: SERIF_I, fontStyle: 'italic', color: C.accent }}>right</span> art.
				</Kicker>
			)}
		</>
	);
};

const Read: React.FC<{ frame: number }> = ({ frame }) => {
	const fills = ['l08', 'l09', 'l10'].map((id) => stepped(frame, at(id), 6));
	return (
		<>
			<Eyebrow text="STEP 1" o={1} />
			<Kicker o={stepped(frame, at('l07'))}>Read the room.</Kicker>
			<RoomBand src="vox-explainer/room-empty.jpg">
				<SwatchStrip frame={frame} fills={fills} panelO={stepped(frame, at('l07'))} roomLines bracket={stepped(frame, at('l11', 0.2))} />
			</RoomBand>
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: BAND_TOP + SW.top + SW.h + 96,
					textAlign: 'center',
					fontFamily: SERIF_I,
					fontStyle: 'italic',
					fontSize: 34,
					color: C.ink,
					opacity: stepped(frame, at('l11', 0.35)),
				}}
			>
				the room's own palette
			</div>
		</>
	);
};

const CARDS = [
	{ src: 'vox-explainer/card-abstract.jpg', label: 'GEOMETRIC ABSTRACT', line: 'l13', pos: '50% 50%' },
	{ src: 'vox-explainer/card-landscape.jpg', label: 'RIVERSIDE LANDSCAPE', line: 'l14', pos: '50% 55%' },
	{ src: 'vox-explainer/card-lotus.jpg', label: 'BOTANICAL LOTUS', line: 'l15', pos: '50% 45%' },
];
const Choose: React.FC<{ frame: number }> = ({ frame }) => {
	const decide = at('l17', 0.3);
	const decided = frame >= decide;
	return (
		<>
			<Eyebrow text="STEP 2" o={1} />
			<Kicker o={stepped(frame, at('l12'))}>Choose a direction.</Kicker>
			{CARDS.map((c, i) => {
				const top = 430 + i * 365;
				const o = stepped(frame, at(c.line));
				const chosen = i === 0;
				const dim = decided && !chosen;
				return (
					<div key={c.src} style={{ position: 'absolute', left: 60, top, width: 960, height: 320 }}>
						<div
							style={{
								position: 'absolute',
								inset: 0,
								border: `2px dashed ${C.inkSoft}`,
								opacity: on(frame, at('l12')) * (1 - o),
							}}
						/>
						<div style={{ position: 'absolute', inset: 0, opacity: o * (dim ? 0.42 : 1) }}>
							<Img
								src={staticFile(c.src)}
								style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: c.pos, filter: dim ? 'grayscale(1)' : 'none' }}
							/>
							<div
								style={{
									position: 'absolute',
									left: 0,
									bottom: 0,
									background: C.paper,
									padding: '10px 18px',
									fontFamily: SANS,
									fontWeight: 600,
									fontSize: 24,
									letterSpacing: 4,
									color: C.ink,
								}}
							>
								{c.label}
							</div>
						</div>
						{chosen && decided && (
							<div style={{ position: 'absolute', inset: -12, border: `7px solid ${C.accent}`, opacity: stepped(frame, decide) }} />
						)}
					</div>
				);
			})}
		</>
	);
};

const Match: React.FC<{ frame: number }> = ({ frame }) => {
	const show = frame >= at('l19') && frame < at('l20');
	const draw = interpolate(frame, [at('l19', 0.05), at('l19', 0.75)], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: EASE,
	});
	const tag = stepped(frame, at('l19', 0.85));
	return (
		<>
			<Eyebrow text="THE MATCH" o={1} />
			<RoomBand src="vox-explainer/room-right.jpg">
				{show && (
					<>
						<SwatchStrip frame={frame} fills={[1, 1, 1]} panelO={1} />
						<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
							{SWATCHES.map((s, i) => {
								const x0 = swX(i) + SW.w / 2;
								const y0 = SW.top;
								const len = Math.hypot(s.paint.x - x0, s.paint.y - y0) * 1.15;
								return (
									<g key={s.key}>
										<path
											d={`M ${x0} ${y0} C ${x0} ${y0 - 160}, ${s.paint.x} ${s.paint.y + 160}, ${s.paint.x} ${s.paint.y}`}
											fill="none"
											stroke={C.paper}
											strokeWidth={3}
											strokeDasharray={len}
											strokeDashoffset={len * (1 - draw)}
										/>
										{draw > 0.98 && <circle cx={s.paint.x} cy={s.paint.y} r={10} fill={s.color} stroke={C.paper} strokeWidth={3} />}
									</g>
								);
							})}
						</svg>
						<div
							style={{
								position: 'absolute',
								left: PAINT.x1 - 230,
								top: PAINT.y0 - 62,
								background: C.accent,
								color: '#fff',
								fontFamily: SANS,
								fontWeight: 600,
								fontSize: 26,
								letterSpacing: 4,
								padding: '10px 18px',
								opacity: tag,
							}}
						>
							✓ MATCHED
						</div>
					</>
				)}
			</RoomBand>
		</>
	);
};

const Close: React.FC<{ frame: number }> = ({ frame }) => {
	const mark = interpolate(frame, [fr(VOX_TIMELINE.lastWordEnd + 0.6), fr(VOX_TIMELINE.lastWordEnd + 1.6)], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: EASE,
	});
	return (
		<>
			<div style={{ position: 'absolute', left: 0, right: 0, top: 720, textAlign: 'center', fontFamily: SERIF, fontSize: 92, color: C.ink, opacity: stepped(frame, at('l22')) }}>
				Not decoration.
			</div>
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: 840,
					textAlign: 'center',
					fontFamily: SERIF_I,
					fontStyle: 'italic',
					fontSize: 112,
					color: C.accent,
					opacity: stepped(frame, at('l23')),
				}}
			>
				Completion.
			</div>
			<div style={{ position: 'absolute', left: 0, right: 0, top: 1180, textAlign: 'center', opacity: mark }}>
				<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 44, letterSpacing: 14, color: C.ink }}>WALL DECORES</div>
				<div style={{ fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 30, color: C.inkSoft, marginTop: 10 }}>Artisan · Collectives</div>
				<div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 26, letterSpacing: 2, color: C.inkSoft, marginTop: 34 }}>
					walldecores.com · @wall_decores_artisan
				</div>
			</div>
		</>
	);
};

/** Preview only: shows the narration line being spoken, since the real VO is generated on GitHub Actions. */
const NarrationPreview: React.FC<{ frame: number }> = ({ frame }) => {
	const t = frame / VOX_FPS;
	const line = VOX_TIMELINE.lines.find((l) => t >= l.start && t <= l.end);
	return (
		<div style={{ position: 'absolute', left: 60, right: 60, top: 1560, textAlign: 'center' }}>
			<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 20, letterSpacing: 4, color: C.inkSoft, marginBottom: 12 }}>
				PREVIEW · NARRATION (VO NOT YET RECORDED)
			</div>
			{line && (
				<span style={{ background: C.ink, color: C.paper, fontFamily: SANS, fontWeight: 500, fontSize: 34, lineHeight: 1.5, padding: '6px 14px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>
					{line.text}
				</span>
			)}
		</div>
	);
};

export const VoxStyleExplainer: React.FC<{ previewNarration?: boolean }> = ({ previewNarration = false }) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{ background: C.paper }}>
			{frame < CUT.read && <Hook frame={frame} />}
			{frame >= CUT.read && frame < CUT.choose && <Read frame={frame} />}
			{frame >= CUT.choose && frame < CUT.match && <Choose frame={frame} />}
			{frame >= CUT.match && frame < CUT.close && <Match frame={frame} />}
			{frame >= CUT.close && <Close frame={frame} />}
			<Grain frame={frame} />
			{previewNarration && <NarrationPreview frame={frame} />}
		</AbsoluteFill>
	);
};
