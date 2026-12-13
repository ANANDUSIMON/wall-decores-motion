import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { CaptionPill, HandArrow, TornLabel, captionChunks, twos } from '../vox/VoxKit';
import { VOX2_TIMELINE } from './timeline';
import { HOME_RIGHT, HOME_WRONG, OAT, Pt, ROOMS, Room, disp, pct } from './rooms';
import {
	BLACK,
	Brackets,
	C,
	CanvasBG,
	Crosshair,
	DashedRect,
	DimLine,
	FPS,
	FramedCanvas,
	Grain,
	H,
	LabelPill,
	Laser,
	Macro,
	PaintWord,
	Person,
	Ratio,
	Room3D,
	SANS,
	SERIF,
	Serif,
	EASE,
	SMOOTH_TEXT,
	PAINT,
	brushClip,
	BRAND,
	CORM,
	SUBPX,
	SpotMask,
	Tape,
	W,
	WallWord,
	prog,
	smooth,
} from './kit';

// VOX-02 "Bigger, Not Better" — spec: docs/VOX-02-BIGGER-NOT-BETTER.md.
// Every cut and cue reads the measured voice timeline (VOX2_TIMELINE); nothing is a fixed second.

export const VOX2_FPS = FPS;
export const VOX2_W = W;
export const VOX2_H = H;
export const VOX2_DURATION = Math.ceil(VOX2_TIMELINE.end * FPS);

type Line = (typeof VOX2_TIMELINE.lines)[number];
const L = (id: string): Line => {
	const l = VOX2_TIMELINE.lines.find((x) => x.id === id);
	if (!l) throw new Error('missing line ' + id);
	return l;
};
const fr = (sec: number) => Math.round(sec * FPS);
const at = (id: string, frac = 0) => {
	const l = L(id);
	return fr(l.start + (l.end - l.start) * frac);
};
/** estimated start frame of word n inside a line (character share) */
const wordAt = (id: string, n: number) => {
	const l = L(id);
	const words = l.text.split(/\s+/);
	const total = words.join(' ').length;
	const before = words.slice(0, n).join(' ').length + (n ? 1 : 0);
	return fr(l.start + (before / total) * (l.end - l.start));
};
const gapMid = (a: string, b: string) => fr((L(a).end + L(b).start) / 2);

// ---------------------------------------------------------------- shot table (hard cuts)
const S = {
	s01: 0,
	s02: wordAt('l01', 6) + 1,
	s03: at('l02') + 1,
	s04: gapMid('l02', 'l03'),
	s05: at('l04'),
	s06: at('l05'),
	s07: gapMid('l05', 'l06'),
	s08: gapMid('l06', 'l07'),
	s09: gapMid('l07', 'l08'),
	s10a: gapMid('l08', 'l09'),
	s10b: wordAt('l09', 1),
	s10c: wordAt('l09', 2),
	s11: gapMid('l09', 'l10'),
	s12: gapMid('l10', 'l11'),
	s13: gapMid('l11', 'l12'),
	s14: gapMid('l12', 'l13'),
	s15: at('l14') - 3,
	s17: gapMid('l14', 'l16'),
	s18: fr(L('l16').end) + 3,
	end: VOX2_DURATION,
};
const ORDER = Object.keys(S) as (keyof typeof S)[];
const shotAt = (f: number) => {
	let k: keyof typeof S = 's01';
	for (const key of ORDER) if (key !== 'end' && f >= S[key]) k = key;
	return k;
};
const len = (k: keyof typeof S) => S[ORDER[ORDER.indexOf(k) + 1]] - S[k];

/** hard punch-ins inside a shot: [localFrame, scale, origin] — last one that has started wins */
const punch = (lf: number, list: [number, number, string][]) => {
	let s = 1;
	let o = '50% 50%';
	for (const [f, sc, org] of list) if (lf >= f) [s, o] = [sc, org];
	return { scale: String(s), transformOrigin: o } as React.CSSProperties;
};
const Punch: React.FC<{ lf: number; list: [number, number, string][]; children: React.ReactNode }> = ({ lf, list, children }) => (
	<AbsoluteFill style={punch(lf, list)}>{children}</AbsoluteFill>
);

// ---------------------------------------------------------------- room helpers
const qd = (r: Room) => r.quad.map((p) => disp(r, p)) as Pt[];
const centre = (q: Pt[]): Pt => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
const cam = (lf: number, d: number, focal: Pt, grow = 0.05, vx = 9, vy = 6) => ({ t: lf / FPS, dur: d / FPS, vx, vy, grow, focal });

const HELICONIA = 'tot/img/N2.jpg';

/** our 3:2 heliconia on the home wall */
const HomeCanvas: React.FC<{ r: typeof HOME_RIGHT; reveal?: number }> = ({ r, reveal = 1 }) => (
	<FramedCanvas x0={r.x0} y0={r.y0} w={r.w} h={r.h} src={HELICONIA} reveal={reveal} light={OAT.light} />
);

const OAT_ROOM: Room & { bg: string; fg: string } = {
	src: OAT.src,
	srcW: OAT.srcW,
	srcH: OAT.srcH,
	s: OAT.s,
	offY: 0,
	bg: OAT.bg,
	fg: OAT.fg,
	quad: [
		[0, 0],
		[0, 0],
		[0, 0],
		[0, 0],
	],
	artIn: { w: 60, h: 40 },
	furn: { label: 'SOFA', w: 84 },
};
const rq = (r: { x0: number; y0: number; x1: number; y1: number }): Pt[] => [
	[r.x0, r.y0],
	[r.x1, r.y0],
	[r.x1, r.y1],
	[r.x0, r.y1],
];
const sofaY = OAT.floorY - OAT.sofa.top * OAT.ppi; // 1119

// ---------------------------------------------------------------- small drawn glyphs
const Tick: React.FC<{ ok: boolean; size: number; color: string }> = ({ ok, size, color }) => (
	<svg width={size} height={size} viewBox="0 0 10 10" style={{ marginRight: size * 0.3, overflow: 'visible' }}>
		{ok ? (
			<path d="M1.5 5.4 L4 7.9 L8.8 2.4" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
		) : (
			<path d="M2 2 L8 8 M8 2 L2 8" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
		)}
	</svg>
);
const Verdict: React.FC<{ x: number; y: number; p: number; ok: boolean; text: string }> = ({ x, y, p, ok, text }) => (
	<TornLabel x={x} y={y} w={360} h={84} p={p} bg={ok ? C.emerald : C.orange} rot={ok ? -2 : 2}>
		<div style={{ display: 'flex', alignItems: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 36, letterSpacing: 2, color: C.wallCream }}>
			<Tick ok={ok} size={30} color={C.wallCream} />
			{text}
		</div>
	</TornLabel>
);
/** fraction drawn with paint-filled numerals: big numerator up-left, diagonal bar, denominator down-right */
const Frac: React.FC<{ n: string; d: string; size: number; fill: string; p: number }> = ({ n, d, size, fill, p }) => (
	<div style={{ position: 'relative', width: size * 0.95, height: size * 1.1 }}>
		<PaintWord text={n} size={size * 0.66} fill={fill} p={p} outline={C.gold} style={{ left: 0, top: 0 }} />
		<div
			style={{
				position: 'absolute',
				left: size * 0.06,
				top: size * 0.5,
				width: size * 0.86,
				height: size * 0.05,
				background: C.gold,
				rotate: '-58deg',
				opacity: p > 0.25 ? 1 : 0,
			}}
		/>
		<PaintWord text={d} size={size * 0.66} fill={fill} p={p} outline={C.gold} style={{ left: size * 0.46, top: size * 0.46 }} />
	</div>
);

// ================================================================= SHOTS
const BEIGE_WORD = '#f3ece0';

// S01 · resort living, HOTELS behind the sofa (frame 0 = thumbnail: word already there)
const S01: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const r = ROOMS.living;
	const q = qd(r);
	return (
		<Punch lf={lf} list={[[Math.round(d * 0.6), 1.08, '50% 36%']]}>
			<Room3D room={r} cam={cam(lf, d, centre(q), 0.05)} wall={<WallWord text="HOTELS" size={192} x={540} baseline={1186} color={BEIGE_WORD} />} />
		</Punch>
	);
};

// S02 · home room, small painting, YOU behind it
const S02: React.FC<{ lf: number; d: number }> = ({ lf, d }) => (
	<Room3D
		room={OAT_ROOM}
		cam={cam(lf + 30, d + 30, [540, 900], 0.04)}
		wall={<WallWord text="YOU" size={400} x={540} baseline={880} color={C.rose} opacity={0.9} />}
		art={<HomeCanvas r={HOME_WRONG} />}
	/>
);

// S03 · canvas card, BIGGER. with a dimension line that stretches
const S03: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const big = wordAt('l02', 3) - S.s03; // "bigger"
	const p = smooth(lf, 0, Math.max(10, big + 4));
	const sc = interpolate(lf, [0, 10], [0.92, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
	const lineStart = Math.min(d - 14, Math.max(8, big + 2));
	const stretch = prog(lf, lineStart + 10, 8);
	const half = 430 * (1 + 0.2 * stretch);
	const val = Math.round(54 + 6 * stretch);
	return (
		<>
			<CanvasBG f={lf} />
			<div style={{ position: 'absolute', left: 0, right: 0, top: 720, display: 'flex', justifyContent: 'center', scale: String(sc), transform: SUBPX }}>
				<PaintWord text="BIGGER." size={212} fill={PAINT.home} p={p} outline={C.orange} style={{ position: 'relative' }} />
			</div>
			<DimLine a={[540 - half, 1010]} b={[540 + half, 1010]} label={`${val} IN`} f={lf} start={lineStart} labelOffset={[0, 46]} />
		</>
	);
};

// S04 · resort living, measure the painting
const S04: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const r = ROOMS.living;
	const q = qd(r);
	const c = centre(q);
	const n54 = wordAt('l03', 4) - S.s04;
	const nIn = wordAt('l03', 5) - S.s04;
	const spot = prog(lf, 0, 8);
	return (
		<Punch lf={lf} list={[[Math.round(n54 * 0.62), 1.08, `50% ${(c[1] / H) * 100}%`], [nIn, 1, '50% 50%']]}>
			<Room3D
				room={r}
				cam={cam(lf, d, c, 0.06, 4, 3)}
				onArt={
					<>
						<Laser a={[0, q[3][1] + 4]} b={[W, q[3][1] + 4]} f={lf} start={5} hold={30} />
						<Brackets q={q} f={lf} start={14} />
						<Crosshair c={c} f={lf} start={26} value={r.centreIn ?? 0} />
						<DimLine a={[q[3][0], q[3][1] + 34]} b={[q[2][0], q[2][1] + 34]} label={`${r.artIn.w} IN`} f={lf} start={Math.max(30, n54)} labelOffset={[0, 40]} labelSize={44} />
					</>
				}
			/>
			<SpotMask x0={q[0][0]} y0={q[0][1]} x1={q[2][0]} y1={q[2][1]} a={spot} id="s04" />
		</Punch>
	);
};

// S05 · resort living, measure the sofa (wider framing, same push direction)
const S05: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const r = ROOMS.living;
	const q = qd(r);
	const n84 = wordAt('l04', 4) - S.s05;
	const sy = (r.furnTopY ?? 1590) * r.s - r.offY;
	const spot = prog(lf, 0, 6);
	return (
		<Punch lf={lf} list={[[Math.min(d - 12, n84 + 12), 1.08, '50% 62%']]}>
			<Room3D
				room={r}
				cam={cam(lf + 20, d + 20, [540, 1100], 0.05, 4, 3)}
				onArt={
					<>
						<DimLine a={[q[3][0], q[3][1] + 34]} b={[q[2][0], q[2][1] + 34]} label={`${r.artIn.w} IN`} f={lf + 40} start={0} labelOffset={[0, 40]} labelSize={44} />
						<DimLine a={[-10, sy]} b={[W + 10, sy]} label={`${r.furn.w} IN`} f={lf} start={Math.max(4, n84 - 14)} mode="ltr" dur={14} open labelOffset={[0, -46]} labelSize={44} />
						{[q[0][0], q[1][0]].map((x, i) => (
							<DimLine key={i} a={[x, q[3][1] + 6]} b={[x, sy - 6]} label="" f={lf} start={Math.max(10, n84 + 2)} dur={6} />
						))}
					</>
				}
			/>
			<SpotMask x0={-40} y0={sy - 30} x1={W + 40} y1={sy + 230} a={spot} id="s05" />
		</Punch>
	);
};

// S06 · canvas card, 64% with bar diagram
const S06: React.FC<{ lf: number; d: number }> = ({ lf }) => {
	const bars = prog(lf, 2, 10);
	return (
		<>
			<CanvasBG f={lf} />
			<Ratio f={lf} start={2} to={pct(54, 84)} size={340} fill={PAINT.living} x={540} y={720} dur={12} panel={false} />
			<Serif size={70} color={C.emerald} italic style={{ left: 0, right: 0, top: 940, textAlign: 'center', opacity: prog(lf, 16, 4) }}>
				of the sofa
			</Serif>
			<div style={{ position: 'absolute', left: 540 - 420 * bars, top: 1140, width: 840 * bars, height: 30, background: C.ink, opacity: 0.82, borderRadius: 4 }} />
			<div style={{ position: 'absolute', left: 540 - 270 * bars, top: 1092, width: 540 * bars, height: 30, background: C.gold, borderRadius: 4, boxShadow: '0 3px 0 rgba(0,0,0,0.2)' }} />
			{bars >= 1 && (
				<>
					<div style={{ position: 'absolute', left: 120, top: 1186, fontFamily: SANS, fontWeight: 500, fontSize: 34, color: C.ink, letterSpacing: 2 }}>SOFA 84</div>
					<div style={{ position: 'absolute', left: 270, top: 1040, fontFamily: SANS, fontWeight: 600, fontSize: 34, color: '#8a6a32', letterSpacing: 2 }}>ART 54</div>
				</>
			)}
		</>
	);
};

// S07 · home room, the small painting measured: too small
const S07: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const q = rq(HOME_WRONG);
	const nForty = wordAt('l06', 8) - S.s07;
	const bad = Math.min(d - 22, nForty + 2);
	return (
		<Punch lf={lf} list={[[Math.max(30, bad - 4), 1.08, `50% ${(HOME_WRONG.y1 / H) * 100}%`]]}>
			<Room3D
				room={OAT_ROOM}
				cam={cam(lf, d, centre(q), 0.05, 4, 3)}
				art={<HomeCanvas r={HOME_WRONG} />}
				onArt={
					<>
						<Brackets q={q} f={lf} start={4} arm={30} />
						<DimLine a={[q[0][0], q[0][1] - 34]} b={[q[1][0], q[1][1] - 34]} label={`${HOME_WRONG.wIn} IN`} f={lf} start={12} labelOffset={[0, -38]} />
						<DimLine a={[OAT.sofa.x0, sofaY - 10]} b={[OAT.sofa.x1, sofaY - 10]} label={`${OAT.sofa.w} IN`} f={lf} start={20} mode="ltr" dur={10} labelOffset={[0, 150]} />
					</>
				}
			/>
			<SpotMask x0={q[0][0]} y0={q[0][1]} x1={q[2][0]} y1={q[2][1]} a={prog(lf, bad, 4)} id="s07" />
			<Ratio f={lf} start={30} to={pct(HOME_WRONG.wIn, OAT.sofa.w)} size={170} fill={PAINT.home} x={858} y={700} dur={12} />
			{lf >= bad && (
				<>
					<div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', gap: 26, alignItems: 'baseline', opacity: prog(lf, bad, 4) }}>
						<span style={{ fontFamily: SERIF, fontSize: 104, color: '#fff' }}>too</span>
						<span style={{ fontFamily: SERIF, fontSize: 104, color: '#fff', background: C.orange, padding: '0 18px 8px', lineHeight: 1.1 }}>small</span>
					</div>
					<HandArrow from={{ x: 700, y: 560 }} to={{ x: 600, y: 810 }} p={prog(lf, bad + 2, 8)} color="#fff" />
					<Verdict x={560} y={1052} p={prog(lf, bad + 6, 6)} ok={false} text="TOO SMALL" />
				</>
			)}
		</Punch>
	);
};

// S08 · dark canvas, THE DESIGNER'S RULE + 2/3 – 3/4
const S08: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const p = smooth(lf, 6, 14);
	return (
		<Punch lf={lf} list={[[Math.round(d * 0.62), 1.08, '50% 50%']]}>
			<CanvasBG variant="ink" f={lf} />
			<TornLabel x={190} y={500} w={700} h={100} p={prog(lf, 2, 6)} bg={C.orange}>
				<div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 48, color: C.wallCream, letterSpacing: 4 }}>THE DESIGNER’S RULE</div>
			</TornLabel>
			<div style={{ position: 'absolute', left: 0, right: 0, top: 720, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 40 }}>
				<Frac n="2" d="3" size={340} fill={PAINT.home} p={p} />
				<div style={{ width: 90, height: 16, background: C.gold, opacity: p > 0.3 ? 1 : 0, marginTop: 40 }} />
				<Frac n="3" d="4" size={340} fill={PAINT.home} p={p} />
			</div>
			<Serif size={62} color={C.gold} italic style={{ left: 0, right: 0, top: 1170, textAlign: 'center', opacity: prog(lf, 22, 4) }}>
				of what sits beneath it
			</Serif>
		</Punch>
	);
};

// S09 · canvas card, the rule diagram: band + painting growing into it
const S09: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const PX = 10; // px per inch
	const draw = prog(lf, 2, 16);
	const band = prog(lf, 18, 10);
	const grow0 = 34;
	const grow1 = Math.min(d - 30, grow0 + 46);
	const wIn = interpolate(lf, [grow0, grow1], [36, 60], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	const inBand = wIn >= 56;
	const flash = inBand && wIn < 57.2;
	const wPx = wIn * PX;
	const hPx = (wPx * 2) / 3;
	const sofaTop = 1120;
	const artBottom = sofaTop - 60;
	const sofaPath = 'M 120 1300 L 120 1180 Q 120 1150 150 1150 L 200 1150 L 200 1120 Q 200 1100 225 1100 L 855 1100 Q 880 1100 880 1120 L 880 1150 L 930 1150 Q 960 1150 960 1180 L 960 1300 M 160 1300 L 160 1336 M 920 1300 L 920 1336 M 200 1240 L 880 1240';
	return (
		<Punch lf={lf} list={[[grow1 + 2, 1.08, '50% 48%'], [Math.min(d - 6, grow1 + 26), 1, '50% 50%']]}>
			<CanvasBG f={lf} />
			<div style={{ position: 'absolute', left: 540 - 280 * band, top: 360, width: 560 * band, height: 960, background: 'rgba(200,168,112,0.30)' }} />
			<div style={{ position: 'absolute', left: 540 - 315 * band, top: 360, width: 630 * band, height: 960, background: 'rgba(200,168,112,0.16)', outline: flash ? '6px solid rgba(200,168,112,0.9)' : 'none' }} />
			{band >= 1 && (
				<>
					<LabelPill x={540 - 280} y={330} text="2/3 = 56 IN" size={30} />
					<LabelPill x={540 + 280} y={330} text="3/4 = 63 IN" size={30} />
				</>
			)}
			<svg style={{ position: 'absolute', inset: 0 }} width={W} height={H}>
				<path d={sofaPath} fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={3200} strokeDashoffset={3200 * (1 - draw)} />
			</svg>
			{lf >= grow0 - 6 && (
				<div style={{ position: 'absolute', left: 540 - wPx / 2, top: artBottom - hPx, width: wPx, height: hPx, outline: `6px solid ${inBand ? C.emerald : C.orange}`, boxShadow: '0 8px 20px rgba(0,0,0,0.25)' }}>
					<Img src={staticFile(HELICONIA)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
			)}
			{lf >= grow0 - 6 && (
				<LabelPill x={540} y={artBottom - hPx - 44} text={`${Math.round(wIn)} IN · ${pct(Math.round(wIn), 84)}%`} size={36} dark={!inBand} />
			)}
			{draw >= 1 && <div style={{ position: 'absolute', left: 120, top: 1360, fontFamily: SANS, fontWeight: 600, fontSize: 32, color: C.ink, letterSpacing: 2 }}>SOFA 84 IN</div>}
		</Punch>
	);
};

// S10 · resort montage: bedroom / spa / penthouse, counter rolls across the cuts
const MONT = [
	{ key: 's10a' as const, room: ROOMS.bedroom, prev: 64, color: PAINT.bedroom },
	{ key: 's10b' as const, room: ROOMS.spa, prev: 71, color: PAINT.spa },
	{ key: 's10c' as const, room: ROOMS.penthouse, prev: 61, color: PAINT.penthouse },
];
const S10: React.FC<{ lf: number; d: number; i: number }> = ({ lf, d, i }) => {
	const m = MONT[i];
	const r = m.room;
	const q = qd(r);
	const v = pct(r.artIn.w, r.furn.w);
	const same = i === 2 ? wordAt('l09', 3) - S.s10c : 999;
	return (
		<>
			<Room3D room={r} cam={cam(lf + 15, d + 15, centre(q), 0.06, 5, 3)} onArt={<Brackets q={q} f={lf} start={0} />} />
			<div style={{ position: "absolute", left: 0, right: 0, top: 1300, display: "flex", justifyContent: "center" }}>
				<LabelPill x={540} y={0} text={`${r.artIn.w} × ${r.artIn.h} IN · OVER ${r.furn.w} IN ${r.furn.label}`} dark size={32} />
			</div>
			<Ratio f={lf} start={0} from={m.prev} to={v} size={190} fill={m.color} x={770} y={1110} dur={10} outline={C.wallCream} panel />
			{lf >= same && (
				<TornLabel x={290} y={700} w={500} h={120} p={prog(lf, same, 4)} bg={C.orange} rot={-3}>
					<div style={{ fontFamily: BLACK, fontWeight: 900, fontSize: 70, color: C.wallCream, letterSpacing: 2 }}>SAME RULE.</div>
				</TornLabel>
			)}
		</>
	);
};

// S11 · home room, empty wall, laser layout + dashed planned canvas + 5'4" person
const S11: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const R = HOME_RIGHT;
	const k = d / 82; // fit the spec's 86-frame plan into this shot
	const T = (x: number) => Math.round(x * k);
	return (
		<Punch lf={lf} list={[[T(48), 1.08, '50% 45%']]}>
			<Room3D
				room={OAT_ROOM}
				cam={cam(lf, d, [540, 900], 0.03, 3, 2)}
				art={<></>}
				onArt={
					<>
						<Laser a={[0, R.y1]} b={[W, R.y1]} f={lf} start={T(2)} hold={T(60)} />
						<Laser a={[OAT.cx, 120]} b={[OAT.cx, sofaY]} f={lf} start={T(12)} hold={T(50)} />
						<DashedRect x0={R.x0} y0={R.y0} x1={R.x1} y1={R.y1} p={prog(lf, T(22), T(18))} id="s11" />
						<DimLine a={[R.x0, R.y0 - 36]} b={[R.x1, R.y0 - 36]} label={`${R.wIn} IN`} f={lf} start={T(40)} labelOffset={[0, -38]} labelSize={40} />
						<DimLine a={[R.x1 + 36, R.y0]} b={[R.x1 + 36, R.y1]} label={`${R.hIn} IN`} f={lf} start={T(44)} labelOffset={[64, 0]} />
						<DimLine a={[R.x0 + 60, R.y1 + 4]} b={[R.x0 + 60, sofaY - 2]} label={`${R.bottomIn - OAT.sofa.top} IN`} f={lf} start={T(56)} dur={4} labelOffset={[-70, 0]} labelSize={28} />
						<Person x={112} y={OAT.floorY} hPx={64 * OAT.ppi} p={prog(lf, T(62), T(14))} label={`5'4"`} />
					</>
				}
			/>
		</Punch>
	);
};

// S12 · the painting arrives (brush reveal) — 60 in, 71%
const S12: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const R = HOME_RIGHT;
	const q = rq(R);
	const reveal = smooth(lf, 0, 20);
	const n71 = wordAt('l11', 2) - S.s12;
	const cStart = Math.max(24, n71 - 6);
	return (
		<Punch lf={lf} list={[[Math.min(d - 14, cStart + 26), 1.08, `50% ${(centre(q)[1] / H) * 100}%`]]}>
			<Room3D
				room={OAT_ROOM}
				cam={cam(lf + 25, d + 25, [540, 900], 0.03, 3, 2)}
				art={<HomeCanvas r={R} reveal={reveal} />}
				onArt={
					<>
						<DashedRect x0={R.x0} y0={R.y0} x1={R.x1} y1={R.y1} p={1} fade={1 - prog(lf, 4, 16)} id="s12" />
						<DimLine a={[R.x0, R.y0 - 36]} b={[R.x1, R.y0 - 36]} label={`${R.wIn} IN`} f={lf + 20} start={0} labelOffset={[0, -38]} labelSize={40} />
						<DimLine a={[R.x1 + 36, R.y0]} b={[R.x1 + 36, R.y1]} label={`${R.hIn} IN`} f={lf + 20} start={0} labelOffset={[64, 0]} />
						<Brackets q={q} f={lf} start={20} />
						<Person x={112} y={OAT.floorY} hPx={64 * OAT.ppi} p={1} label={`5'4"`} opacity={0.6} />
					</>
				}
			/>
			<Ratio f={lf} start={cStart} from={43} to={pct(R.wIn, OAT.sofa.w)} size={220} fill={PAINT.home} x={540} y={360} dur={12} outline={C.ink} />
			<Verdict x={360} y={470} p={prog(lf, cStart + 16, 6)} ok text="RIGHT SIZE" />
		</Punch>
	);
};

// S13 · 3D layer spread (Vox "space them out in 3D")
const S13: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const spreadEnd = 24;
	const holdEnd = Math.min(d - 22, 46);
	const back = Math.min(d - 6, holdEnd + 14);
	const sp = smooth(lf, 0, spreadEnd) * (1 - smooth(lf, holdEnd, back - holdEnd));
	const orbit = interpolate(lf, [spreadEnd, holdEnd], [0, 6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	const rotY = -32 * sp + orbit * sp;
	const rotX = 8 * sp;
	const zs = [-520 * sp, 0, 430 * sp];
	const lab = (i: number) => prog(lf, 12 + i * 6, 4) * (1 - prog(lf, holdEnd, 6));
	const sceneScale = 1 - 0.28 * sp;
	const R = HOME_RIGHT;
	const layer = (z: number, child: React.ReactNode) => (
		<div style={{ position: 'absolute', inset: 0, transform: `translateZ(${z}px)`, transformStyle: 'preserve-3d' }}>{child}</div>
	);
	return (
		<>
			<CanvasBG variant="ink" f={lf} />
			<div style={{ position: 'absolute', inset: 0, perspective: 1800, perspectiveOrigin: '50% 45%' }}>
				<div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `scale(${sceneScale}) rotateY(${rotY}deg) rotateX(${rotX}deg)` }}>
					{layer(
						zs[0],
						<Img src={staticFile(OAT.bg)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, boxShadow: sp > 0.05 ? '0 30px 80px rgba(0,0,0,0.6)' : 'none' }} />,
					)}
					{layer(zs[1], <HomeCanvas r={R} />)}
					{layer(zs[2], <Img src={staticFile(OAT.fg)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.45))' }} />)}
				</div>
			</div>
			{lab(0) > 0 && <Serif size={74} color={C.gold} style={{ left: 700, top: 230, opacity: lab(0), background: 'rgba(27,21,17,0.82)', padding: '4px 18px 12px', borderRadius: 10 }}>the wall</Serif>}
			{lab(1) > 0 && <Serif size={74} color={C.gold} style={{ left: 90, top: 560, opacity: lab(1), background: 'rgba(27,21,17,0.82)', padding: '4px 18px 12px', borderRadius: 10 }}>the painting</Serif>}
			{lab(2) > 0 && <Serif size={74} color={C.gold} style={{ left: 560, top: 1530, opacity: lab(2), background: 'rgba(27,21,17,0.82)', padding: '4px 18px 12px', borderRadius: 10 }}>your sofa</Serif>}
			<HandArrow from={{ x: 860, y: 330 }} to={{ x: 930, y: 470 }} p={lab(0)} color={C.gold} />
			<HandArrow from={{ x: 300, y: 660 }} to={{ x: 420, y: 800 }} p={lab(1)} color={C.gold} bend={-0.3} />
			<HandArrow from={{ x: 700, y: 1520 }} to={{ x: 620, y: 1350 }} p={lab(2)} color={C.gold} />
		</>
	);
};

// S14 · 3D hold: parallax dolly, rack focus, PART OF IT. revealed only by parallax
const S14: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const blur = interpolate(lf, [0, 8], [10, 0], { extrapolateRight: 'clamp' });
	return (
		<Room3D
			room={OAT_ROOM}
			cam={{ t: lf / FPS, dur: d / FPS, vx: -8, vy: 16, grow: 0.045, focal: [540, 900] }}
			art={<HomeCanvas r={HOME_RIGHT} />}
			wall={<WallWord text="PART OF IT." size={124} x={540} baseline={sofaY + 52} color={C.wallCream} opacity={0.95} />}
			filter={blur > 0.1 ? `blur(${blur}px)` : undefined}
		/>
	);
};

// S15 · macro on the knife ridges, raking light, 4 mm callout
const S15: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const sweep = interpolate(lf, [6, d - 6], [-500, 1500], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	const cal = Math.round(d * 0.42);
	return (
		<Punch lf={lf} list={[[Math.round(d * 0.55), 1.08, '62% 46%']]}>
			<AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
				<Img
					src={staticFile(HELICONIA)}
					style={{ position: 'absolute', width: 1536 * 3.4, height: 1024 * 3.4, left: -2150 - lf * 0.7, top: -1350, filter: 'contrast(1.12) saturate(1.1)' }}
				/>
				<div
					style={{
						position: 'absolute',
						left: sweep - 200,
						top: -400,
						width: 420,
						height: H + 800,
						rotate: '22deg',
						background: 'linear-gradient(90deg, rgba(255,240,220,0), rgba(255,240,220,0.22), rgba(255,240,220,0))',
						mixBlendMode: 'screen',
					}}
				/>
				<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 55% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.35) 100%)' }} />
			</AbsoluteFill>
			<Macro from={[640, 880]} to={[560, 600]} p={prog(lf, cal, 8)} text="≈ 4 MM OF PAINT" />
		</Punch>
	);
};

// S17 · canvas card, tape measure CTA
const S17: React.FC<{ lf: number; d: number }> = ({ lf, d }) => {
	const pull = smooth(lf, 2, 18);
	const nTell = wordAt('l16', 5) - S.s17;
	const read = prog(lf, Math.max(30, nTell), 8);
	return (
		<Punch lf={lf} list={[[Math.max(34, nTell - 2), 1.06, '50% 50%']]}>
			<CanvasBG f={lf} />
			<div style={{ position: 'absolute', left: 0, right: 0, top: 440, textAlign: 'center', fontFamily: BLACK, fontWeight: 900, fontSize: 170, lineHeight: 0.95, color: C.ink, opacity: prog(lf, 22, 4) }}>
				YOUR
				<br />
				WALL
			</div>
			<Tape y={850} p={pull} />
			<TornLabel x={330} y={940} w={420} h={100} p={prog(lf, 26, 6)} bg={C.orange}>
				<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 52, color: C.wallCream, letterSpacing: 4 }}>WIDTH</div>
			</TornLabel>
			{read > 0 && <LabelPill x={540} y={1150} text={`WE SEND THE SIZE · ${HOME_RIGHT.wIn} × ${HOME_RIGHT.hIn} IN`} s={0.6 + 0.4 * read} size={42} />}
			<div style={{ position: 'absolute', left: 0, right: 0, top: 1236, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 52, color: C.ink, opacity: prog(lf, Math.max(40, nTell + 12), 4) }}>
				WhatsApp 90377 90012
			</div>
		</Punch>
	);
};

// S18 · end card in the Wall Decores cover style: cream paper, olive serif name, coral impasto stroke
const S18: React.FC<{ lf: number }> = ({ lf }) => {
	const name1 = smooth(lf, 0, 14);
	const name2 = smooth(lf, 4, 14);
	const stroke = smooth(lf, 14, 20);
	const sub = smooth(lf, 30, 10);
	const rule = smooth(lf, 36, 10);
	const contact = smooth(lf, 42, 10);
	const marks = smooth(lf, 0, 26);
	const push = 1 + 0.02 * smooth(lf, 0, 100);
	const nameStyle: React.CSSProperties = {
		fontFamily: CORM,
		fontWeight: 600,
		fontSize: 206,
		lineHeight: 0.9,
		letterSpacing: '0.01em',
		color: BRAND.olive,
		textAlign: 'center',
		whiteSpace: 'pre',
		...SMOOTH_TEXT,
	};
	const line = (pp: number): React.CSSProperties => ({
		opacity: pp,
		translate: `0 ${(1 - pp) * 34}px`,
		clipPath: `inset(${(1 - pp) * 55}% 0 0 0)`,
	});
	return (
		<>
			<div style={{ position: 'absolute', inset: 0, background: BRAND.cream, overflow: 'hidden' }}>
				<Img src={staticFile('weave-noise.png')} style={{ position: 'absolute', inset: -60, width: W + 120, height: H + 120, objectFit: 'cover', filter: 'blur(30px)', mixBlendMode: 'multiply', opacity: 0.1 }} />
				<div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 46%, rgba(246,229,209,0) 50%, ${BRAND.creamEdge} 100%)` }} />
			</div>
			<svg style={{ position: 'absolute', inset: 0, opacity: 0.55 }} width={W} height={H} fill="none" stroke={BRAND.olive} strokeWidth={2.5}>
				<path d="M 150 90 L 150 330" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - marks} />
				<path d="M 60 190 L 300 190" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - marks} />
				<path d="M 930 1830 L 930 1600" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - marks} />
				<path d="M 1020 1730 L 730 1730 M 930 1600 A 190 190 0 0 0 740 1790" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - marks} />
			</svg>
			<div style={{ position: 'absolute', inset: 0, transform: SUBPX, scale: String(push), transformOrigin: '540px 900px' }}>
				<div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
					<div style={{ ...nameStyle, ...line(name1) }}>WALL</div>
					<div style={{ ...nameStyle, ...line(name2) }}>DECORES</div>
				</div>
				<Img
					src={staticFile('vox2/stroke-coral.png')}
					style={{
						position: 'absolute',
						left: 90,
						top: 930,
						width: 900,
						clipPath: brushClip(stroke),
						translate: `0 ${(1 - stroke) * 10}px`,
						filter: 'drop-shadow(0 6px 5px rgba(150,60,20,0.18))',
					}}
				/>
				<div style={{ position: 'absolute', left: 0, right: 0, top: 1115, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 40, letterSpacing: '0.42em', paddingLeft: '0.42em', color: BRAND.olive2, opacity: sub, ...SMOOTH_TEXT }}>
					ARTISAN COLLECTIVES
				</div>
				<div style={{ position: 'absolute', left: 540 - 130 * rule, width: 260 * rule, top: 1205, height: 3, background: BRAND.olive, opacity: 0.75 }} />
				<div style={{ position: 'absolute', left: 0, right: 0, top: 1265, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 36, color: BRAND.olive2, letterSpacing: 1, opacity: contact, ...SMOOTH_TEXT }}>
					walldecores.com · @wall_decores_artisan
				</div>
				<div style={{ position: 'absolute', left: 0, right: 0, top: 1329, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 42, color: BRAND.olive, letterSpacing: 1, opacity: contact, ...SMOOTH_TEXT }}>
					WhatsApp 90377 90012
				</div>
			</div>
		</>
	);
};

// ================================================================= SFX (placed on the same cues as the picture)
type Sfx = [number, string, number];
const sfxList = (): Sfx[] => {
	const s: Sfx[] = [];
	const add = (f: number, n: string, v = 0.5) => s.push([Math.max(0, Math.round(f)), n, v]);
	add(0, 'whoomp', 0.45);
	add(S.s03 + wordAt('l02', 3) - S.s03, 'thump', 0.55);
	add(S.s04 + 5, 'laser', 0.25);
	for (let i = 0; i < 4; i++) add(S.s04 + 14 + i * 2 + 4, 'snap', 0.35);
	add(S.s04 + 26, 'tick', 0.3);
	add(wordAt('l03', 4) + 8, 'tick', 0.4);
	add(S.s05 + Math.max(4, wordAt('l04', 4) - S.s05 - 14), 'zip', 0.35);
	add(S.s06 + 2, 'zip', 0.25);
	add(S.s06 + 15, 'chime', 0.35);
	add(S.s07 + 4, 'snap', 0.3);
	add(S.s07 + 20, 'zip', 0.25);
	add(Math.min(S.s08 - 22, wordAt('l06', 8) + 2), 'thud', 0.5);
	add(S.s08 + 6, 'thump', 0.4);
	add(S.s09 + 2, 'swish', 0.25);
	add(S.s09 + 54, 'tick', 0.4);
	add(S.s10a, 'clack', 0.35);
	add(S.s10b, 'clack', 0.35);
	add(S.s10c, 'clack', 0.35);
	add(S.s10c + wordAt('l09', 3) - S.s10c, 'thump', 0.45);
	add(S.s11 + 2, 'laser', 0.22);
	add(S.s11 + 14, 'laser', 0.18);
	add(S.s11 + 24, 'swish', 0.15);
	add(S.s12, 'swish', 0.45);
	add(S.s12 + 20, 'snap', 0.3);
	add(S.s12 + Math.max(24, wordAt('l11', 2) - S.s12 - 6) + 13, 'chime', 0.38);
	add(S.s13, 'whoosh', 0.4);
	add(S.s13 + Math.min(len('s13') - 22, 46), 'whoosh-rev', 0.32);
	add(S.s15 + 6, 'scrape', 0.3);
	add(S.s17 + 2, 'pull', 0.45);
	add(S.s17 + Math.max(30, wordAt('l16', 5) - S.s17), 'tick', 0.35);
	return s;
};
const SFX = sfxList();

// ================================================================= root
const chunks = captionChunks(VOX2_TIMELINE.lines.map((l) => ({ id: l.id, text: l.text, start: l.start, end: l.end })));
chunks[0] = { ...chunks[0], start: 0 }; // the hook frame carries its caption

export const VoxScaleRule: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
	const f = useCurrentFrame();
	const k = shotAt(f);
	const lf = f - S[k];
	const d = len(k);
	let shot: React.ReactNode = null;
	switch (k) {
		case 's01': shot = <S01 lf={lf} d={d} />; break;
		case 's02': shot = <S02 lf={lf} d={d} />; break;
		case 's03': shot = <S03 lf={lf} d={d} />; break;
		case 's04': shot = <S04 lf={lf} d={d} />; break;
		case 's05': shot = <S05 lf={lf} d={d} />; break;
		case 's06': shot = <S06 lf={lf} d={d} />; break;
		case 's07': shot = <S07 lf={lf} d={d} />; break;
		case 's08': shot = <S08 lf={lf} d={d} />; break;
		case 's09': shot = <S09 lf={lf} d={d} />; break;
		case 's10a': shot = <S10 lf={lf} d={d} i={0} />; break;
		case 's10b': shot = <S10 lf={lf} d={d} i={1} />; break;
		case 's10c': shot = <S10 lf={lf} d={d} i={2} />; break;
		case 's11': shot = <S11 lf={lf} d={d} />; break;
		case 's12': shot = <S12 lf={lf} d={d} />; break;
		case 's13': shot = <S13 lf={lf} d={d} />; break;
		case 's14': shot = <S14 lf={lf} d={d} />; break;
		case 's15': shot = <S15 lf={lf} d={d} />; break;
		case 's17': shot = <S17 lf={lf} d={d} />; break;
		case 's18': shot = <S18 lf={lf} />; break;
	}
	const t = f / FPS;
	const breath = f >= S.s14 && f < S.s15 && t > L('l13').end + 0.2;
	const showPill = k !== 's18' && !breath;
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			{shot}
			<Grain f={f} />
			{showPill && <CaptionPill t={t} chunks={chunks} font={SANS} bg={C.orange} fg={C.wallCream} top={1385} size={58} />}
			{withAudio && VOX2_TIMELINE.audio && <Audio src={staticFile(VOX2_TIMELINE.audio)} />}
			{withAudio &&
				SFX.map(([sf, n, v], i) => (
					<Sequence key={i} from={sf} layout="none">
						<Audio src={staticFile(`audio/vox-scale/sfx/${n}.wav`)} volume={v} />
					</Sequence>
				))}
		</AbsoluteFill>
	);
};
