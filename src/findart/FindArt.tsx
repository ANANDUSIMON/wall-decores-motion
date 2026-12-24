// FIND THE PAINTING - modern motion-graphics reel, 1080x1920, 30 fps.
// 22 real paintings fly in CSS 3D, the room's colours are sampled, every painting is measured (data.ts is
// generated from the files), and the one that matches the room lands on the wall at 2/3 of the sofa.
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, random, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { SANS, SERIF_I } from '../vox2/fonts';
import { ART } from './data';
import { TL } from './timeline';

export const FA_W = 1080;
export const FA_H = 1920;
export const FA_FPS = 30;
export const FA_FRAMES = Math.round(TL.total * FA_FPS);

const C = { ink: '#17201e', cream: '#f3ede2', wall: '#c5a282', stone: '#cbb09a', teal: '#23423f', coral: '#d0745a' };
const E = Easing.bezier(0.22, 1, 0.36, 1);
const IO = Easing.bezier(0.65, 0, 0.18, 1);
const seg = (f: number, a: number, b: number, e: (t: number) => number = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const at = (id: string) => Math.round(TL.lines[id].at * FA_FPS);
const end = (id: string) => Math.round(TL.lines[id].end * FA_FPS);
const A = (p: string) => staticFile(`findart/${p}`);
const card = (i: number) => A(`p${String(i).padStart(2, '0')}.jpg`);
const LEAD = 3; // text leads the voice by 0.1 s

// ---- layout bands: every text group owns one, two groups never share a band at the same moment
const BAND = { headTop: 205, labelTop: 1330 };

// ---- room calibration. Sofa 84 in = 863 px -> 10.27 px/in. Ceiling check: 973 px = 95 in (8 ft room).
const PPI = 863 / 84;
const FLOOR_Y = 1335;
const ART_PX = Math.round((863 * 2) / 3);
const ART_CX = 521;
const ART_CY = Math.round(FLOOR_Y - 57 * PPI);
const ART_X = ART_CX - ART_PX / 2;
const ART_Y = ART_CY - ART_PX / 2;

// ---- scene cuts, all from the measured voice
const S = {
	room: at('l00') + Math.round((end('l00') - at('l00')) * 0.52),
	read: at('l02') - 4,
	grid: at('l04') - 8,
	quiet: at('l06') - LEAD,
	loud: at('l07') - LEAD,
	pick: at('l08') - 6,
	macro: at('l10') - 6,
	hang: at('l11') - 14,
	done: at('l13') - LEAD,
	end: at('l14') - 8,
};
const HERO = ART.findIndex((a) => a.kind === 'pick');

// headline: each word rises out of its own mask, then holds still
const Head: React.FC<{ f: number; from: number; to: number; lines: string[]; color?: string; size?: number; top?: number; left?: number }> = ({ f, from, to, lines, color = C.ink, size = 96, top = BAND.headTop, left = 76 }) => {
	if (f < from || f >= to + 8) return null;
	const out = seg(f, to, to + 8, Easing.in(Easing.cubic));
	let n = 0;
	return (
		<div style={{ position: 'absolute', left, top, color, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.045em', fontFamily: SANS, fontWeight: 600, opacity: 1 - out }}>
			{lines.map((l, i) => (
				<div key={i} style={{ whiteSpace: 'nowrap' }}>
					{l.split(' ').map((w, j) => {
						const it = w.startsWith('*');
						const p = seg(f, from + n++ * 3, from + n * 3 + 14);
						return (
							<span key={j} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', padding: '0.06em 0.05em 0.16em 0', marginBottom: '-0.2em', marginRight: '0.2em' }}>
								<span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 118}%)`, ...(it ? { fontFamily: SERIF_I, fontStyle: 'italic', fontWeight: 400, letterSpacing: '-0.03em' } : {}) }}>{it ? w.slice(1) : w}</span>
							</span>
						);
					})}
				</div>
			))}
		</div>
	);
};

const Pill: React.FC<{ f: number; from: number; to: number; children: React.ReactNode; y?: number; bg?: string; fg?: string }> = ({ f, from, to, children, y = BAND.labelTop, bg = C.cream, fg = C.ink }) => {
	if (f < from || f >= to + 8) return null;
	const p = seg(f, from, from + 16);
	const o = seg(f, to, to + 8);
	return (
		<div style={{ position: 'absolute', left: 76, top: y, clipPath: `inset(0 ${(1 - p) * 100}% 0 0 round 60px)`, opacity: 1 - o, background: bg, color: fg, borderRadius: 60, padding: '22px 42px 24px', fontFamily: SANS, fontWeight: 600, fontSize: 50, letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>{children}</div>
	);
};

// ---- the signature transition: a flat colour field that grows out of a real sampled point
const Field: React.FC<{ f: number; from: number; x: number; y: number; color: string; dur?: number }> = ({ f, from, x, y, color, dur = 18 }) => {
	if (f < from) return null;
	return <AbsoluteFill style={{ background: color, clipPath: `circle(${seg(f, from, from + dur, IO) * 2100}px at ${x}px ${y}px)` }} />;
};

// ---- 1. the flying wall of paintings
const COLS = 7;
const Wall3D: React.FC<{ f: number }> = ({ f }) => {
	const T = 344;
	const leave = S.room - 6;
	const g = f * 2.1;
	return (
		<AbsoluteFill style={{ perspective: 1500, perspectiveOrigin: '50% 42%', overflow: 'hidden' }}>
			<div style={{ position: 'absolute', left: 540, top: 960, transformStyle: 'preserve-3d', transform: 'rotateX(38deg) rotateZ(-24deg)' }}>
				{Array.from({ length: 77 }).map((_, k) => {
					const c = k % COLS, r = Math.floor(k / COLS);
					const id = (k * 7 + 3 * r) % ART.length;
					const x = (c - 3) * T, y = (r - 6) * T + (c % 2 ? -g : g) * 1.5 + (c % 2 ? 90 : -90);
					const lift = 46 + 46 * Math.sin(f * 0.075 + c * 1.1 + r * 0.7);
					const d = random('d' + k) * 9 + (Math.abs(c - 3) + Math.abs(r - 6)) * 0.4;
					const q = interpolate(f, [leave + d, leave + d + 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
					if (q >= 1) return null;
					const dir = c < 3 || (c === 3 && r % 2) ? -1 : 1;
					return (
						<div key={k} style={{ position: 'absolute', left: -156, top: -156, width: 312, height: 312, transformStyle: 'preserve-3d', transform: `translate3d(${x + dir * q * 1500}px, ${y + (r - 6) * q * 260}px, ${lift + q * 900}px) rotateY(${dir * q * 50}deg)` }}>
							<div style={{ position: 'absolute', inset: 0, background: 'rgba(50,32,18,0.42)', filter: 'blur(16px)', transform: `translate3d(${lift * 0.45}px, ${lift * 0.55}px, ${-lift}px)`, opacity: 1 - q }} />
							<Img src={card(id)} style={{ position: 'absolute', width: 312, height: 312 }} />
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

// ---- the painting on the wall, in room pixels
const Hung: React.FC<{ shade?: number }> = ({ shade = 1 }) => (
	<>
		<div style={{ position: 'absolute', left: ART_X + 10, top: ART_Y + 14, width: ART_PX, height: ART_PX, background: 'rgba(52,30,12,0.55)', filter: 'blur(16px)', opacity: shade }} />
		<div style={{ position: 'absolute', left: ART_X + 3, top: ART_Y + 4, width: ART_PX + 2, height: ART_PX + 3, background: 'rgba(40,24,10,0.6)', filter: 'blur(3px)', opacity: shade }} />
		<Img src={A('hero.jpg')} style={{ position: 'absolute', left: ART_X, top: ART_Y, width: ART_PX, height: ART_PX, filter: 'brightness(0.98) sepia(0.05)' }} />
		<div style={{ position: 'absolute', left: ART_X, top: ART_Y, width: ART_PX, height: ART_PX, boxShadow: 'inset 2px 2px 0 rgba(255,236,205,0.28), inset -3px -3px 2px rgba(0,0,0,0.35)' }} />
	</>
);

const Room: React.FC<{ s?: number; ox?: number; oy?: number; grey?: number; children?: React.ReactNode }> = ({ s = 1, ox = 540, oy = 760, grey = 0, children }) => (
	<AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: `${ox}px ${oy}px` }}>
		<Img src={A('room.jpg')} style={{ position: 'absolute', width: FA_W, height: FA_H, filter: grey > 0 ? `saturate(${1 - grey}) brightness(${1 + grey * 0.06})` : undefined }} />
		{children}
	</AbsoluteFill>
);

// ---- 2 + 3. the empty wall, then sampling the room
const SAMPLES = [
	{ id: 'l03a', x: 830, y: 640, hex: C.wall, name: 'Oat' },
	{ id: 'l03b', x: 372, y: 1362, hex: C.stone, name: 'Stone' },
	{ id: 'l03c', x: 548, y: 1308, hex: C.teal, name: 'Teal' },
];
const ReadRoom: React.FC<{ f: number }> = ({ f }) => {
	const ask = at('l01') - 2;
	const oIn = seg(f, ask, ask + 26, IO), oOut = seg(f, S.read - 2, S.read + 8);
	const cues = TL.lines.l03.beats.map((b) => Math.round(b * FA_FPS) - LEAD);
	const grey = seg(f, cues[2] - 2, cues[2] + 12);
	const per = ART_PX * 4;
	const TW = 270, GAP = 24, X0 = (FA_W - TW * 3 - GAP * 2) / 2, TY = 610;
	return (
		<Room s={mix(1.07, 1, seg(f, S.room - 6, S.read, Easing.out(Easing.quad)))} grey={grey * 0.95}>
			{grey > 0 && <Img src={A('vase.png')} style={{ position: 'absolute', left: 470, top: 1230, opacity: grey, filter: `saturate(${1 + grey * 0.55})` }} />}
			<svg width={FA_W} height={FA_H} style={{ position: 'absolute', opacity: 1 - oOut }}>
				<rect x={ART_X} y={ART_Y} width={ART_PX} height={ART_PX} fill={`rgba(255,250,240,${0.16 * oIn})`} stroke={C.cream} strokeWidth={5} strokeDasharray={per} strokeDashoffset={per * (1 - oIn)} />
			</svg>
			<svg width={FA_W} height={FA_H} style={{ position: 'absolute' }}>
				{SAMPLES.map((p, i) => {
					const t = f - cues[i];
					if (t < 0) return null;
					const pop = seg(t, 0, 10), ln = seg(t, 4, 18, IO);
					const tx = X0 + i * (TW + GAP) + TW / 2, ty = TY + 330;
					return (
						<g key={i}>
							<path d={i === 0 ? `M${p.x} ${p.y}` : `M${p.x} ${p.y - 26} L${tx} ${ty}`} stroke={C.cream} strokeWidth={4} fill="none" strokeDasharray={900} strokeDashoffset={900 * (1 - ln)} />
							{i > 0 && <circle cx={p.x} cy={p.y} r={26 * pop} fill={p.hex} stroke={C.cream} strokeWidth={6} />}
						</g>
					);
				})}
			</svg>
			{SAMPLES.map((p, i) => {
				const k = seg(f, cues[i] + (i ? 10 : 0), cues[i] + (i ? 28 : 18));
				if (k <= 0) return null;
				return (
					<div key={i} style={{ position: 'absolute', left: X0 + i * (TW + GAP), top: TY, width: TW, height: 330, background: p.hex, border: `6px solid ${C.cream}`, boxSizing: 'border-box', clipPath: `inset(${(1 - k) * 100}% 0 0 0)` }}>
						<div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: C.cream, color: C.ink, fontFamily: SANS, fontWeight: 600, fontSize: 44, letterSpacing: '-0.03em', padding: '12px 20px 14px' }}>{p.name}</div>
					</div>
				);
			})}
		</Room>
	);
};

// ---- 4, 5, 6. every painting measured, sorted, and one chosen
const ROWS = [5, 4, 4, 4, 5];
const SLOT = (() => {
	const o: { x: number; y: number; r: number; c: number }[] = [];
	ROWS.forEach((n, r) => { for (let c = 0; c < n; c++) o.push({ x: 540 + (c - (n - 1) / 2) * 194, y: 610 + r * 194, r, c }); });
	return o;
})();
const CS = 178;
// quiet and loud paintings are spread across the grid, the pick sits in the middle row
const ORDER = (() => {
	const mid = 11, rest = ART.map((_, i) => i).filter((i) => i !== HERO).sort((a, b) => random('o' + a) - random('o' + b));
	const o: number[] = [];
	for (let s = 0; s < ART.length; s++) o.push(s === mid ? HERO : (rest.shift() as number));
	return o;
})();
const Measure: React.FC<{ f: number }> = ({ f }) => {
	const bars = at('l05') - 6, back = S.quiet - 12;
	const toWall = seg(f, S.quiet - 4, S.quiet + 14, IO);
	const pk = seg(f, S.pick, S.pick + 26, IO);
	const chips = [at('l08') + 14, at('l09') - LEAD];
	const spin = seg(f, S.pick, S.pick + 40, IO);
	const drift = Math.sin((f - S.pick) * 0.045) * 5 * pk;
	return (
		<AbsoluteFill style={{ background: C.teal, overflow: 'hidden' }}>
			<AbsoluteFill style={{ background: C.wall, opacity: toWall }} />
			<AbsoluteFill style={{ perspective: 1700, perspectiveOrigin: '540px 960px' }}>
				{ORDER.map((id, s) => {
					const a = ART[id], p = SLOT[s];
					if (id === HERO) return null;
					const inn = seg(f, S.grid + 6 + (p.r + p.c) * 2, S.grid + 26 + (p.r + p.c) * 2);
					const fl = seg(f, bars + (p.r + p.c) * 2.2, bars + 16 + (p.r + p.c) * 2.2, IO) - seg(f, back + (p.r + p.c) * 0.8, back + 13 + (p.r + p.c) * 0.8, IO);
					const showBar = fl > 0.5;
					const qt = a.kind === 'quiet' ? seg(f, S.quiet + 6, S.quiet + 30, IO) : 0;
					const ld = a.kind === 'loud' ? seg(f, S.loud + s * 0.4, S.loud + 16 + s * 0.4) : 0;
					const drop = a.kind === 'loud' ? seg(f, S.pick - 16 + s * 0.5, S.pick + 4 + s * 0.5, Easing.in(Easing.cubic)) : 0;
					const gone = a.kind === 'rest' ? seg(f, S.pick - 4 + random('g' + s) * 6, S.pick + 16 + random('g' + s) * 6, Easing.in(Easing.cubic)) : 0;
					const vx = p.x - 540, vy = p.y - 998;
					if (gone >= 1 || drop >= 1) return null;
					return (
						<div key={s} style={{ position: 'absolute', left: p.x - CS / 2, top: p.y - CS / 2, width: CS, height: CS, zIndex: ld > 0 ? 5 : 1, opacity: (1 - qt * 0.93) * inn * (a.kind === 'quiet' ? 1 - seg(f, S.pick - 8, S.pick + 4) : 1), transform: `translate3d(${vx * gone * 3.4}px, ${(1 - inn) * 160 + vy * gone * 3.4 + drop * 1700}px, ${ld * 210 + gone * 300}px) rotateX(${(1 - inn) * -50}deg) rotateY(${(showBar ? fl - 1 : fl) * 180}deg)`, boxShadow: qt > 0.05 ? undefined : `0 ${10 + ld * 26}px ${22 + ld * 34}px rgba(20,12,6,${0.28 + ld * 0.14})` }}>
							{showBar ? <Bars i={id} /> : <Img src={card(id)} style={{ width: CS, height: CS, display: 'block' }} />}
						</div>
					);
				})}
				{(() => {
					const s = ORDER.indexOf(HERO), p = SLOT[s];
					const inn = seg(f, S.grid + 6 + (p.r + p.c) * 2, S.grid + 26 + (p.r + p.c) * 2);
					const fl = seg(f, bars + (p.r + p.c) * 2.2, bars + 16 + (p.r + p.c) * 2.2, IO) - seg(f, back + (p.r + p.c) * 0.8, back + 13 + (p.r + p.c) * 0.8, IO);
					const showBar = fl > 0.5;
					const sz = mix(CS, 770, pk), cx = mix(p.x, 540, pk), cy = mix(p.y, 850, pk);
					return (
						<div style={{ position: 'absolute', zIndex: 9, left: cx - sz / 2, top: cy - sz / 2, width: sz, height: sz, opacity: inn, transformStyle: 'preserve-3d', transform: `translateY(${(1 - inn) * 160}px) rotateX(${(1 - inn) * -50 + pk * 4}deg) rotateY(${(showBar ? fl - 1 : fl) * 180 + Math.sin(spin * Math.PI) * 34 + drift}deg)`, boxShadow: `0 ${mix(10, 50, pk)}px ${mix(22, 80, pk)}px rgba(40,20,8,${mix(0.28, 0.5, pk)})` }}>
							{showBar ? <Bars i={HERO} /> : <Img src={pk > 0 ? A('hero.jpg') : card(HERO)} style={{ width: '100%', height: '100%', display: 'block' }} />}
						</div>
					);
				})()}
			</AbsoluteFill>
			{[
				{ from: chips[0], hex: C.teal, big: `${Math.round(ART[HERO].teal * 100)}%`, t: 'teal, like the vase' },
				{ from: chips[1], hex: C.coral, big: `${Math.round(ART[HERO].coral * 100)}%`, t: 'coral, something new' },
			].map((c, i) => {
				const k = seg(f, c.from, c.from + 18);
				if (k <= 0) return null;
				return (
					<div key={i} style={{ position: 'absolute', left: 155, top: 1290 + i * 108, width: 770, height: 96, background: C.cream, clipPath: `inset(0 ${(1 - k) * 100}% 0 0)`, display: 'flex', alignItems: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 46, letterSpacing: '-0.03em', color: C.ink }}>
						<div style={{ width: 96, height: 96, background: c.hex, marginRight: 28 }} />
						<span style={{ width: 128 }}>{c.big}</span>
						<span style={{ fontWeight: 500 }}>{c.t}</span>
					</div>
				);
			})}
		</AbsoluteFill>
	);
};
const Bars: React.FC<{ i: number }> = ({ i }) => (
	<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
		{ART[i].pal.map((h, k) => <div key={k} style={{ background: h, flexGrow: ART[i].w[k], flexBasis: 0 }} />)}
	</div>
);

// ---- 7 + 8. macro texture under moving light, then one unbroken pull-back on to the wall
const MacroToWall: React.FC<{ f: number }> = ({ f }) => {
	const k = seg(f, S.hang, S.hang + 46, Easing.bezier(0.6, 0, 0.1, 1));
	const m = f - S.macro;
	// painting point (u,v) that sits at screen centre during the macro
	const u = mix(0.44, 0.40, seg(f, S.macro, S.hang, Easing.linear)), v = mix(0.575, 0.53, seg(f, S.macro, S.hang, Easing.linear));
	const px = mix(2350, ART_PX, k) ;
	const x = mix(540 - u * 2350, ART_X, k), y = mix(960 - v * 2350, ART_Y, k);
	const sweep = interpolate(m, [0, S.hang - S.macro + 10], [-25, 125]);
	const light = 1 - seg(f, S.hang + 4, S.hang + 30);
	const mask = `linear-gradient(100deg, transparent ${sweep - 34}%, #000 ${sweep - 8}%, #000 ${sweep + 8}%, transparent ${sweep + 34}%)`;
	const landed = seg(f, S.hang + 34, S.hang + 52);
	const push = 1 + 0.045 * seg(f, S.done - 4, S.end + 20, Easing.inOut(Easing.quad));
	const dimOut = 1 - seg(f, S.done - 8, S.done + 2);
	const d1 = seg(f, at('l11') + 30, at('l11') + 48, IO), d2 = seg(f, at('l12') - LEAD, at('l12') + 16, IO);
	const dy = ART_Y + ART_PX + 40;
	const ex = ART_X + ART_PX + 58;
	const glow = seg(f, S.done, S.done + 34, Easing.inOut(Easing.quad));
	return (
		<Room s={push} ox={ART_CX} oy={ART_CY + 120}>
			{landed >= 1 ? <Hung /> : (
				<>
					<div style={{ position: 'absolute', left: x + mix(60, 10, k), top: y + mix(90, 14, k), width: px, height: px, background: 'rgba(52,30,12,0.55)', filter: `blur(${mix(60, 16, k)}px)` }} />
					<div style={{ position: 'absolute', left: x, top: y, width: px, height: px }}>
						<Img src={A('hero.jpg')} style={{ position: 'absolute', width: px, height: px }} />
						{light > 0 && (
							<AbsoluteFill style={{ opacity: light }}>
								<AbsoluteFill style={{ background: 'rgba(8,10,14,0.42)' }} />
							</AbsoluteFill>
						)}
					</div>
				</>
			)}
			{light > 0 && landed < 1 && (
				<AbsoluteFill style={{ opacity: light, WebkitMaskImage: mask, maskImage: mask, overflow: 'hidden' }}>
					<Img src={A('hero.jpg')} style={{ position: 'absolute', left: x, top: y, width: px, height: px, filter: 'brightness(1.12)' }} />
					<Img src={A(sweep < 50 ? 'hl.png' : 'hr.png')} style={{ position: 'absolute', left: x, top: y, width: px, height: px, opacity: 0.2 * Math.min(1, Math.abs(sweep - 50) / 14) }} />
				</AbsoluteFill>
			)}
			<svg width={FA_W} height={FA_H} style={{ position: 'absolute', opacity: dimOut }}>
				<g stroke={C.ink} strokeWidth={4} fill="none">
					<path d={`M${ART_CX - (ART_PX / 2) * d1} ${dy} H${ART_CX + (ART_PX / 2) * d1}`} />
					{d1 > 0.95 && <path d={`M${ART_X} ${dy - 13} v26 M${ART_X + ART_PX} ${dy - 13} v26`} />}
					<path d={`M${ex} ${FLOOR_Y} V${mix(FLOOR_Y, ART_CY, d2)}`} />
					{d2 > 0.95 && <path d={`M${ex - 13} ${ART_CY} h26 M${ex - 13} ${FLOOR_Y} h26`} />}
				</g>
			</svg>
			{glow > 0 && <AbsoluteFill style={{ opacity: glow * 0.34, mixBlendMode: 'soft-light', background: 'radial-gradient(900px 900px at 180px 620px, #ffd9a0, rgba(255,217,160,0))' }} />}
		</Room>
	);
};

// ---- 9. end card
const End: React.FC<{ f: number }> = ({ f }) => {
	const p = seg(f, S.end + 6, S.end + 34);
	const t2 = at('l15') - LEAD;
	const br = seg(f, t2 + 16, t2 + 34);
	const sway = Math.sin((f - S.end) * 0.04) * 4;
	return (
		<AbsoluteFill>
			<Field f={f} from={S.end} x={430} y={690} color={C.teal} dur={20} />
			{f >= S.end + 6 && (
				<AbsoluteFill style={{ perspective: 1600 }}>
					<div style={{ position: 'absolute', left: 260, top: 490, width: 560, height: 740, overflow: 'hidden', opacity: Math.min(1, p * 3), transform: `translateY(${(1 - p) * 260}px) rotateY(${mix(-46, -12, p) + sway}deg) rotateX(5deg)`, boxShadow: '0 50px 90px rgba(0,0,0,0.45)' }}>
						<div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: 'scale(0.6) translate(-55px, -330px)', width: FA_W, height: FA_H }}>
							<Img src={A('room.jpg')} style={{ position: 'absolute', width: FA_W, height: FA_H }} />
							<Hung />
						</div>
					</div>
				</AbsoluteFill>
			)}
			<div style={{ position: 'absolute', left: 76, right: 76, top: 1300, color: C.cream, opacity: br, transform: `translateY(${(1 - br) * 24}px)`, fontFamily: SANS }}>
				<div style={{ fontWeight: 600, fontSize: 62, letterSpacing: '-0.035em' }}>Wall Decores</div>
				<div style={{ fontWeight: 500, fontSize: 38, letterSpacing: '-0.015em', marginTop: 8, lineHeight: 1.4 }}>@wall_decores_artisan<br />90377 90012</div>
			</div>
		</AbsoluteFill>
	);
};

const SFX: React.FC<{ from: number; file: string; vol: number }> = ({ from, file, vol }) => (
	<Sequence from={Math.max(0, from)} durationInFrames={60}><Audio src={staticFile(`voxlight/sfx/${file}.ogg`)} volume={vol} /></Sequence>
);

export const FindArt: React.FC = () => {
	const f = useCurrentFrame();
	const cues = TL.lines.l03.beats.map((b) => Math.round(b * FA_FPS) - LEAD);
	const wipe = S.grid - 4;
	const inMeasure = f >= wipe && f < S.macro;
	return (
		<AbsoluteFill style={{ background: C.wall }}>
			{f < S.room + 24 && <AbsoluteFill style={{ background: C.cream }} />}
			{f >= S.room - 4 && f < wipe + 20 && <AbsoluteFill style={{ clipPath: f < S.room + 22 ? `circle(${seg(f, S.room - 4, S.room + 20, IO) * 2100}px at 521px 750px)` : undefined }}><ReadRoom f={f} /></AbsoluteFill>}
			{f < S.room + 32 && <Wall3D f={f} />}
			{inMeasure && <AbsoluteFill style={{ clipPath: `circle(${seg(f, wipe, wipe + 20, IO) * 2100}px at 548px 1308px)` }}><Measure f={f} /></AbsoluteFill>}
			{f >= S.macro && f < S.end + 22 && <MacroToWall f={f} />}
			{f >= S.end && <End f={f} />}

			<Pill f={f} from={at('l00') - 2} to={S.room - 8}>22 paintings</Pill>
			<Head f={f} from={S.room + 15} to={at('l01') - 10} lines={['One empty', 'wall.']} />
			<Head f={f} from={at('l01') - LEAD} to={S.read - 6} lines={['Which one', '*belongs here?']} />
			<Head f={f} from={at('l02') - LEAD} to={wipe - 4} lines={['Read the', '*room.']} />
			<Head f={f} from={at('l04') + 4} to={at('l05') - 10} lines={['Read the', '*paintings.']} color={C.cream} />
			<Head f={f} from={at('l05') - LEAD} to={S.quiet - 10} lines={['Every colour,', '*measured.']} color={C.cream} />
			<Head f={f} from={S.quiet + 4} to={S.loud - 9} lines={['Too quiet', '*here.']} />
			<Head f={f} from={S.loud} to={S.pick - 9} lines={['Too loud', '*here.']} />
			<Head f={f} from={at('l08') + 2} to={S.macro - 8} lines={['This one.']} />
			<Pill f={f} from={at('l10') + 4} to={S.hang - 4}>Look closer</Pill>
			<Head f={f} from={at('l11') + 20} to={at('l12') - 11} lines={['Two thirds', '*of *the *sofa.']} />
			<Head f={f} from={at('l12') - LEAD} to={S.done - 9} lines={['Eye level.', '57 inches.']} />
			<Head f={f} from={S.done + 2} to={S.end - 8} lines={['*Finished.']} />
			<Head f={f} from={S.end + 14} to={at('l15') - 11} lines={['Send us your', 'room.']} color={C.cream} />
			<Head f={f} from={at('l15') - LEAD} to={FA_FRAMES + 99} lines={["We'll find the", '*painting.']} color={C.cream} />

			<Audio src={A('mix.wav')} />
			<SFX from={cues[0]} file="tick" vol={0.25} />
			<SFX from={cues[1]} file="tick" vol={0.25} />
			<SFX from={cues[2]} file="pop" vol={0.28} />
			<SFX from={S.hang + 42} file="click" vol={0.3} />
		</AbsoluteFill>
	);
};
