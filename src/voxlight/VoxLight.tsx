// VOX-07 "How to light a painting" — 1080x1920, Vox kinetic style.
// One room (ToT R2 sage living room), one painting (P3 "Ember Bloom"), lit by a real point light over a height map.
// Three rules, all sourced: 30° from vertical, aimed at the centre (too far = glare, too close = frame shadow);
// warm white 2700–3000K (above ~4000K looks washed out); CRI 90 or more.
// Timeline comes from the measured voice (timeline.ts, written by scripts/voxlight/assemble.py).
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from 'remotion';
import { Relief, Torch } from '../Relief';
import { HandArrow, TornLabel } from '../vox/VoxKit';
import { SANS, SERIF } from '../vox2/fonts';
import { TL } from './timeline';

export const VL_W = 1080;
export const VL_H = 1920;
export const VL_FPS = 30;
export const VL_FRAMES = Math.round(TL.total * VL_FPS);

const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d' };
const E = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (f: number, a: number, b: number, ease: (t: number) => number = E) =>
	interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const s2f = (s: number) => Math.round(s * VL_FPS);
const L = (id: string) => TL.lines[id];
const B = (id: string, i: number) => s2f(L(id).beats[Math.min(i, L(id).beats.length - 1)]);
const A = (id: string) => s2f(L(id).at);
const LEAD = 3; // text leads the voice by ~0.1 s
const SUBPX = ' perspective(4000px) rotateY(0.001deg)';

// ---------- painting: native size and its place on the R2 wall (ppi 9.32 at 1080 wide, from the ToT calibration)
const AW = 1456, AH = 1080;
const PPI = 9.32, FLOOR_Y = 1563, CX = 548.5;
const ART_W = 60 * PPI, ART_H = (ART_W * AH) / AW;
const ART = { x: CX - ART_W / 2, y: FLOOR_Y - 36 * PPI - ART_H, w: ART_W, h: ART_H }; // centre ≈ 58 in from the floor
// layout bands (never shared at the same moment)
const BAND = { label: 104, head: 170, headH: 330, diagram: { y: 470, h: 470 }, plate: { y: 990, h: 520 } };

// ---------- light model
const PX_PER_IN = AW / 60;
const torchFor = (theta: number, dx = 0): Torch => {
	const D = 1650, t = (theta * Math.PI) / 180; // theta measured from vertical, beam aimed at the centre
	return { x: AW / 2 + dx, y: AH / 2 - D * Math.cos(t), z: D * Math.sin(t) };
};
// colour temperature as a white-balance against 4000K (Tanner Helland's blackbody fit)
const kRGB = (K: number) => {
	const t = K / 100;
	const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
	const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
	const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
	return [r, g, b].map((v) => clamp(v, 0, 255));
};
const tint = (K: number, k = 1) => {
	const a = kRGB(K), r = kRGB(4000);
	const c = a.map((v, i) => v / r[i]);
	const m = Math.max(...c);
	const out = c.map((v) => Math.round(255 * (1 - k + (k * v) / m)));
	return `rgb(${out[0]},${out[1]},${out[2]})`;
};
type Light = { theta: number; K: number; cri: number; on: number; dx?: number };
const GOOD: Light = { theta: 30, K: 2850, cri: 1, on: 1 };
const BAD: Light = { theta: 80, K: 6500, cri: 0, on: 0.55 };
const mixL = (a: Light, b: Light, k: number): Light => ({
	theta: a.theta + (b.theta - a.theta) * k, K: a.K + (b.K - a.K) * k, cri: a.cri + (b.cri - a.cri) * k, on: a.on + (b.on - a.on) * k, dx: (a.dx ?? 0) + ((b.dx ?? 0) - (a.dx ?? 0)) * k,
});

// The lit painting. view = where its native plate goes on screen (scale + offset); clip = visible window.
const LitArt: React.FC<{ id: string; light: Light; scale: number; ox: number; oy: number; frame?: boolean }> = ({ id, light, scale, ox, oy, frame = true }) => {
	const { theta, K, cri, on } = light;
	const glare = clamp((theta - 40) / 22);
	const shadowPx = (2 * PX_PER_IN) / Math.tan((Math.max(4, theta) * Math.PI) / 180);
	const cold = clamp((K - 4000) / 2500);
	const sat = (0.55 + 0.6 * cri) * (1 - 0.4 * cold);
	const filt = `saturate(${sat.toFixed(3)}) sepia(${(0.22 * (1 - cri)).toFixed(3)}) hue-rotate(${(-7 * (1 - cri)).toFixed(2)}deg) brightness(${(0.55 + 0.5 * on + 0.35 * clamp((25 - theta) / 15)).toFixed(3)})`;
	return (
		<div style={{ position: 'absolute', left: ox, top: oy, width: AW, height: AH, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
			<div style={{ position: 'absolute', inset: 0, filter: filt }}>
				<Relief id={id} color="voxlight/art.jpg" height="voxlight/art-h.png" w={AW} h={AH} torch={torchFor(theta, light.dx ?? 0)} relief={2.4} ambient={0.3} gain={1.62} spec={0.22 + 0.5 * glare} warm="#ffffff" />
				{/* colour temperature of the bulb */}
				<div style={{ position: "absolute", inset: 0, background: tint(K, 0.9), mixBlendMode: "multiply" }} />
				{cold > 0.01 && <div style={{ position: "absolute", inset: 0, background: "#9fb8e8", mixBlendMode: "soft-light", opacity: 0.75 * cold }} />}
			</div>
			{/* glare hotspot: the bulb's own reflection bouncing back at the viewer */}
			{glare > 0.01 && <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 34% 30% at 52% 46%, rgba(255,255,255,${0.92 * glare}) 0%, rgba(255,255,255,${0.45 * glare}) 38%, rgba(255,255,255,0) 72%)`, mixBlendMode: 'screen' }} />}
			{/* the frame's cast shadow along the top edge */}
			{frame && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: shadowPx * 1.35, background: `linear-gradient(rgba(8,5,3,${0.9 * on}) 0%, rgba(8,5,3,${0.8 * on}) ${(100 / 1.35).toFixed(0)}%, rgba(8,5,3,0) 100%)` }} />}
			{frame && <div style={{ position: 'absolute', inset: -18, border: '18px solid #3a2416', boxShadow: 'inset 0 0 0 3px #5a3a22' }} />}
		</div>
	);
};

// Room view: the R2 room in evening light, the painting on its wall, a ceiling spot pool around it.
const Room: React.FC<{ id: string; light: Light; push?: number }> = ({ id, light, push = 0 }) => {
	const s = 1 + push;
	const pool = tint(light.K, 1);
	const py = ART.y + ART.h * (0.5 - 0.35 * clamp((light.theta - 30) / 40)) - 40;
	return (
		<div style={{ position: 'absolute', inset: 0, transform: `scale(${s})`, transformOrigin: `${CX}px ${ART.y + ART.h / 2}px` }}>
			<Img src={staticFile('voxlight/room.jpg')} style={{ position: 'absolute', inset: 0, width: VL_W, height: VL_H, filter: 'brightness(0.6) saturate(0.85)' }} />
			<div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 470px 560px at ${CX}px ${py}px, ${pool} 0%, rgba(0,0,0,0) 70%)`, mixBlendMode: 'soft-light', opacity: 0.9 * light.on }} />
			<div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 380px 420px at ${CX}px ${py}px, ${pool} 0%, rgba(0,0,0,0) 72%)`, mixBlendMode: 'screen', opacity: 0.16 * light.on }} />
			{/* the painting casts a soft drop shadow on the wall */}
			<div style={{ position: 'absolute', left: ART.x, top: ART.y + 10, width: ART.w, height: ART.h, boxShadow: '0 26px 34px rgba(0,0,0,0.5)' }} />
			<div style={{ position: 'absolute', left: ART.x, top: ART.y, width: ART.w, height: ART.h }}>
				<LitArt id={id} light={light} scale={ART.w / AW} ox={0} oy={0} />
			</div>
		</div>
	);
};

// Macro: the painting filling the frame, so the ridges read.
const Macro: React.FC<{ id: string; light: Light; zoom?: number; fx?: number; fy?: number }> = ({ id, light, zoom = 3.4, fx = 0.62, fy = 0.4 }) => {
	const sc = (VL_H / AH) * (zoom / 1.78);
	const ox = VL_W / 2 - fx * AW * sc, oy = VL_H / 2 - fy * AH * sc;
	return <LitArt id={id} light={light} scale={sc} ox={ox} oy={oy} frame={false} />;
};

// ---------- kinetic type: spring slam, then dead still
const Slam: React.FC<{ text: string; at: number; f: number; size: number; color: string; y: number; x?: number; font?: string; weight?: number; ls?: string; out?: number; italic?: boolean }> = ({ text, at, f, size, color, y, x = 540, font = SERIF, weight = 800, ls = '-0.01em', out, italic }) => {
	const t = f - at;
	if (t < 0 || (out !== undefined && f >= out)) return null;
	const sp = spring({ frame: t, fps: VL_FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
	return (
		<div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * sp})${SUBPX}`, opacity: clamp(t / 2), fontFamily: font, fontWeight: weight, fontStyle: italic ? 'italic' : 'normal', fontSize: size, lineHeight: 1, color, whiteSpace: 'nowrap', letterSpacing: ls, textShadow: '0 6px 28px rgba(0,0,0,0.45)' }}>
			{text}
		</div>
	);
};
const Rule: React.FC<{ n: number; at: number; f: number; out: number; bg: string }> = ({ n, at, f, out, bg }) => {
	if (f < at || f >= out) return null;
	const p = f - at < 2 ? 0.3 : f - at < 4 ? 0.7 : 1;
	return (
		<TornLabel x={540 - 150} y={BAND.label} w={300} h={70} p={p} bg={bg} rot={-3}>
			<span style={{ fontFamily: SANS, fontWeight: 700, fontSize: 34, letterSpacing: '0.24em', color: C.ink }}>RULE {n}</span>
		</TornLabel>
	);
};
const Tag: React.FC<{ text: string; x: number; y: number; at: number; f: number; out: number; bg: string; w?: number; rot?: number }> = ({ text, x, y, at, f, out, bg, w = 260, rot = 2 }) => {
	if (f < at || f >= out) return null;
	const p = f - at < 2 ? 0.3 : f - at < 4 ? 0.7 : 1;
	return (
		<TornLabel x={x} y={y} w={w} h={64} p={p} bg={bg} rot={rot}>
			<span style={{ fontFamily: SANS, fontWeight: 700, fontSize: 30, letterSpacing: '0.18em', color: C.ink }}>{text}</span>
		</TornLabel>
	);
};

// ---------- side-section diagram: ceiling, wall, painting, the fixture and its beam
const Diagram: React.FC<{ theta: number; draw: number; f: number; warn: 'glare' | 'shadow' | null }> = ({ theta, draw, f, warn }) => {
	const { y: Y, h: H } = BAND.diagram;
	const wallX = 820, ceilY = Y + 70, artTop = Y + 230, artBot = Y + 400, artC = (artTop + artBot) / 2;
	const t = (theta * Math.PI) / 180;
	const fx = wallX - (artC - ceilY) * Math.tan(t);
	const beamLen = Math.hypot(wallX - fx, artC - ceilY);
	const ang = Math.atan2(artC - ceilY, wallX - fx);
	const r = 92;
	const arc = `M ${fx} ${ceilY + r} A ${r} ${r} 0 0 0 ${fx + r * Math.sin(t)} ${ceilY + r * Math.cos(t)}`;
	const dl = (len: number, p: number) => ({ strokeDasharray: len, strokeDashoffset: len * (1 - clamp(p)) });
	const col = warn === 'glare' ? C.orange : warn === 'shadow' ? C.rose : C.gold;
	// reflection off the painting (angle of incidence = angle of reflection, about the wall normal)
	const rx = wallX - 520, ry = artC + (artC - ceilY) * (520 / (wallX - fx + 1e-3));
	const eye = { x: 150, y: artC + 40 };
	return (
		<svg width={VL_W} height={VL_H} style={{ position: 'absolute', left: 0, top: 0 }}>
			<rect x={60} y={Y} width={960} height={H} rx={14} fill="#efe6d4" />
			<g opacity={0.12}>{Array.from({ length: 24 }).map((_, i) => <line key={i} x1={60 + i * 40} y1={Y} x2={60 + i * 40} y2={Y + H} stroke={C.ink} strokeWidth={1} />)}</g>
			<line x1={80} y1={ceilY} x2={wallX} y2={ceilY} stroke={C.ink} strokeWidth={6} {...dl(760, draw * 2)} />
			<line x1={wallX} y1={ceilY} x2={wallX} y2={Y + H - 20} stroke={C.ink} strokeWidth={6} {...dl(400, draw * 2 - 0.4)} />
			<text x={100} y={ceilY - 18} fontFamily={SANS} fontWeight={600} fontSize={22} letterSpacing="0.2em" fill={C.ink} opacity={clamp(draw * 3 - 1)}>CEILING</text>
			<text x={wallX + 22} y={Y + H - 30} fontFamily={SANS} fontWeight={600} fontSize={22} letterSpacing="0.2em" fill={C.ink} opacity={clamp(draw * 3 - 1)} transform={`rotate(-90 ${wallX + 40} ${Y + H - 30})`}>WALL</text>
			{/* painting, side on, with its frame depth */}
			<rect x={wallX - 22} y={artTop} width={22} height={artBot - artTop} fill="#3a2416" opacity={clamp(draw * 3 - 1.2)} />
			<rect x={wallX - 26} y={artTop} width={26} height={8} fill={C.orange} opacity={clamp(draw * 3 - 1.2)} />
			{/* vertical reference + beam + arc */}
			<line x1={fx} y1={ceilY} x2={fx} y2={ceilY + 210} stroke={C.ink} strokeWidth={3} strokeDasharray="10 9" opacity={clamp(draw * 3 - 1.5) * 0.6} />
			<line x1={fx} y1={ceilY} x2={wallX - 24} y2={artC} stroke={col} strokeWidth={9} strokeLinecap="round" {...dl(beamLen, draw * 2 - 0.8)} />
			<path d={arc} fill="none" stroke={C.ink} strokeWidth={4} opacity={clamp(draw * 3 - 2)} />
			<text x={theta < 20 ? fx - 150 : fx + 26} y={ceilY + 160} fontFamily={SERIF} fontWeight={800} fontSize={58} fill={C.ink} opacity={clamp(draw * 3 - 2)}>{Math.round(theta)}°</text>
			{/* the fixture */}
			<g transform={`translate(${fx} ${ceilY}) rotate(${(ang * 180) / Math.PI - 90})`} opacity={clamp(draw * 4 - 0.5)}>
				<rect x={-20} y={-6} width={40} height={14} rx={4} fill={C.ink} />
				<path d="M -26 6 L 26 6 L 18 52 L -18 52 Z" fill={C.ink} />
				<ellipse cx={0} cy={52} rx={18} ry={6} fill="#ffe2a8" />
			</g>
			{/* viewer's eye on the left */}
			<g opacity={clamp(draw * 3 - 2)} transform={`translate(${eye.x} ${eye.y})`}>
				<path d="M -46 0 Q 0 -32 46 0 Q 0 32 -46 0 Z" fill="none" stroke={C.ink} strokeWidth={4} />
				<circle r={13} fill={C.ink} />
				<text x={-40} y={66} fontFamily={SANS} fontWeight={600} fontSize={20} letterSpacing="0.2em" fill={C.ink}>YOU</text>
			</g>
			{warn === 'glare' && <line x1={wallX - 24} y1={artC} x2={rx} y2={Math.min(ry, eye.y + 10)} stroke={C.orange} strokeWidth={6} strokeDasharray="16 10" strokeLinecap="round" opacity={0.9} />}
			{warn === 'shadow' && <polygon points={`${wallX - 22},${artTop + 8} ${wallX},${artTop + 8} ${wallX},${artTop + 8 + 30 / Math.tan(Math.max(0.08, t))}`} fill={C.rose} opacity={0.65} />}
			{void f}
		</svg>
	);
};

// ---------- colour-temperature bar
const KBar: React.FC<{ K: number; p: number; y: number }> = ({ K, p, y }) => {
	if (p <= 0) return null;
	const x0 = 120, x1 = 960, k0 = 2000, k1 = 7000;
	const xk = (k: number) => x0 + ((k - k0) / (k1 - k0)) * (x1 - x0);
	const stops = [2000, 2700, 3500, 4500, 5500, 7000].map((k) => `${tint(k, 1)} ${(((k - k0) / (k1 - k0)) * 100).toFixed(0)}%`).join(',');
	return (
		<div style={{ position: 'absolute', left: 0, top: y, width: VL_W, height: 200, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
			<div style={{ position: 'absolute', left: 80, right: 80, top: 0, height: 190, borderRadius: 18, background: 'rgba(23,18,13,0.82)' }} />
			<div style={{ position: 'absolute', left: x0, width: x1 - x0, top: 96, height: 34, borderRadius: 17, background: `linear-gradient(90deg, ${stops})` }} />
			<div style={{ position: 'absolute', left: xk(2700), width: xk(3000) - xk(2700), top: 88, height: 50, borderRadius: 8, border: `4px solid ${C.emerald}` }} />
			<div style={{ position: 'absolute', left: xk(K) - 4, top: 72, width: 8, height: 82, background: '#fff', borderRadius: 4, boxShadow: '0 0 12px rgba(0,0,0,0.6)' }} />
			<div style={{ position: 'absolute', left: xk(K) - 120, width: 240, top: 22, textAlign: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: 44, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{Math.round(K / 50) * 50}K</div>
			<div style={{ position: 'absolute', left: x0, top: 146, fontFamily: SANS, fontWeight: 600, fontSize: 20, letterSpacing: '0.2em', color: C.cream }}>WARM</div>
			<div style={{ position: 'absolute', right: VL_W - x1, top: 146, fontFamily: SANS, fontWeight: 600, fontSize: 20, letterSpacing: '0.2em', color: C.cream }}>COLD</div>
		</div>
	);
};

const Chip: React.FC<{ text: string; at: number; f: number; y: number; bg: string }> = ({ text, at, f, y, bg }) => {
	const t = f - at;
	if (t < 0) return null;
	const sp = spring({ frame: t, fps: VL_FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
	return (
		<div style={{ position: 'absolute', left: 540, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * sp})${SUBPX}`, opacity: clamp(t / 2), padding: '14px 40px', borderRadius: 999, background: bg, fontFamily: SERIF, fontWeight: 800, fontSize: 66, color: C.ink, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>
			{text}
		</div>
	);
};

const SFX: { at: number; s: string; v: number }[] = [
	{ at: B('v01', 2), s: 'pop', v: 0.14 },
	{ at: A('v02') - 2, s: 'whoosh', v: 0.1 },
	{ at: A('v03'), s: 'pop', v: 0.14 },
	{ at: B('v04', 1), s: 'tick', v: 0.16 },
	{ at: B('v05', 1), s: 'tick', v: 0.16 },
	{ at: B('v06', 1) - 2, s: 'whoosh', v: 0.1 },
	{ at: A('v07'), s: 'pop', v: 0.14 },
	{ at: A('v09'), s: 'pop', v: 0.14 },
	{ at: A('v11') - 34, s: 'riser', v: 0.1 },
	{ at: A('v12'), s: 'click', v: 0.16 },
];

export const VoxLight: React.FC<{ music?: boolean }> = ({ music = false }) => {
	const f = useCurrentFrame();
	const end12 = s2f(L('v12').end);
	const card0 = end12 + 8;
	// ---------- which scene
	const sc =
		f < A('v02') - 1 ? 'hook' : f < A('v03') - 1 ? 'secret' : f < B('v06', 1) - 1 ? 'lab' : f < A('v07') - 1 ? 'ridge' : f < A('v09') - 1 ? 'kelvin' : f < A('v11') - 1 ? 'cri' : 'recap';

	// ---------- light state through the lab section
	let theta = 30;
	const th04 = seg(f, B('v04', 0), B('v04', 1) + 6, Easing.bezier(0.45, 0, 0.2, 1));
	const th05 = seg(f, B('v05', 0), B('v05', 1) + 6, Easing.bezier(0.45, 0, 0.2, 1));
	const th06 = seg(f, A('v06'), A('v06') + 14, Easing.bezier(0.45, 0, 0.2, 1));
	if (f >= A('v06')) theta = 10 + 20 * th06;
	else if (f >= B('v05', 0)) theta = 58 - 48 * th05;
	else if (f >= B('v04', 0)) theta = 30 + 28 * th04;

	let body: React.ReactNode = null;
	let over: React.ReactNode = null;
	if (sc === 'hook') {
		// frame 0: one painting, split down the middle — bad light on the left, good on the right
		const split = 540 + 30 * Math.sin(f * 0.11) * (1 - seg(f, B('v01', 2), B('v01', 2) + 10));
		const push = 0.06 * seg(f, 0, A('v02'), Easing.linear);
		body = (
			<>
				<Room id="hg" light={GOOD} push={push} />
				<div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${VL_W - split}px 0 0)` }}>
					<Room id="hb" light={BAD} push={push} />
				</div>
				<div style={{ position: 'absolute', left: split - 3, top: ART.y - 70, width: 6, height: ART.h + 140, background: '#fff', boxShadow: '0 0 16px rgba(0,0,0,0.6)' }} />
			</>
		);
		over = (
			<>
				<Slam text="SAME PAINTING." at={0} f={f} size={104} color="#fff" y={BAND.head + 20} />
				<Slam text="SAME WALL." at={B('v01', 1) - LEAD} f={f} size={104} color="#fff" y={BAND.head + 140} />
				<Slam text="TOTALLY" at={B('v01', 2) - LEAD} f={f} size={150} color={C.gold} y={BAND.head + 290} italic />
				<Slam text="DIFFERENT!" at={B('v01', 2) - LEAD + 4} f={f} size={150} color={C.gold} y={BAND.head + 430} italic />
				<Tag text="BAD LIGHT" x={ART.x - 30} y={ART.y + ART.h + 34} at={8} f={f} out={9999} bg={C.orange} w={250} rot={-3} />
				<Tag text="GOOD LIGHT" x={ART.x + ART.w - 240} y={ART.y + ART.h + 34} at={14} f={f} out={9999} bg={C.emerald} w={270} rot={3} />
			</>
		);
	} else if (sc === 'secret') {
		// hard cut into the paint: dark first, then the light swings on and the ridges appear
		const on = seg(f, B('v02', 1) - 6, B('v02', 1) + 10);
		const lt: Light = { theta: 85 - 60 * on, K: 2850, cri: 1, on: 0.35 + 0.65 * on, dx: -500 + 700 * seg(f, A('v02'), A('v03'), Easing.linear) };
		body = <Macro id="ms" light={lt} zoom={3.0 + 0.4 * seg(f, A('v02'), A('v03'), Easing.linear)} />;
		over = (
			<>
				<Slam text="THE SECRET?" at={A('v02') - LEAD} f={f} size={96} color="#fff" y={BAND.head + 40} />
				<Slam text="LIGHT." at={B('v02', 1) - LEAD} f={f} size={300} color={C.gold} y={BAND.head + 300} />
			</>
		);
	} else if (sc === 'lab') {
		const draw = seg(f, A('v03'), A('v03') + 26, Easing.linear);
		const warn = f >= B('v04', 1) - LEAD && f < A('v05') ? 'glare' : f >= B('v05', 1) - LEAD && f < A('v06') ? 'shadow' : null;
		const pw = 700, ps = pw / AW, ph = AH * ps, px0 = (VL_W - pw) / 2, py0 = BAND.plate.y + (BAND.plate.h - ph) / 2;
		const lt: Light = { theta, K: 2850, cri: 1, on: 1 };
		body = (
			<>
				<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 60%, #2a2018 0%, ${C.ink} 75%)` }} />
				<Diagram theta={theta} draw={draw} f={f} warn={warn} />
				<div style={{ position: 'absolute', left: px0 - 14, top: py0 - 14, width: pw + 28, height: ph + 28, boxShadow: '0 30px 50px rgba(0,0,0,0.6)' }} />
				<div style={{ position: 'absolute', left: px0, top: py0, width: pw, height: ph }}>
					<LitArt id="lab" light={lt} scale={ps} ox={0} oy={0} />
				</div>
			</>
		);
		over = (
			<>
				<Rule n={1} at={A('v03') - LEAD} f={f} out={B('v04', 0) - 1} bg={C.gold} />
				<Slam text="AIM AT 30°" at={B('v03', 1) - LEAD} f={f} size={132} color="#fff" y={BAND.head + 150} out={B('v04', 0) - 1} />
				<Slam text="TOO FAR?" at={B('v04', 0) - LEAD} f={f} size={118} color="#fff" y={BAND.head + 80} out={B('v05', 0) - 1} />
				<Slam text="GLARE." at={B('v04', 1) - LEAD} f={f} size={132} color={C.orange} y={BAND.head + 212} out={B('v05', 0) - 1} italic />
				<Slam text="TOO CLOSE?" at={B('v05', 0) - LEAD} f={f} size={118} color="#fff" y={BAND.head + 80} out={A('v06') - 1} />
				<Slam text="SHADOW." at={B('v05', 1) - LEAD} f={f} size={132} color={C.rose} y={BAND.head + 212} out={A('v06') - 1} italic />
				<Slam text="30° = JUST RIGHT" at={A('v06') - LEAD} f={f} size={104} color={C.emerald} y={BAND.head + 150} />
				{warn === 'glare' && <HandArrow from={{ x: 930, y: py0 - 30 }} to={{ x: px0 + pw * 0.62, y: py0 + ph * 0.38 }} bend={-0.3} p={seg(f, B('v04', 1), B('v04', 1) + 10, Easing.linear)} color={C.orange} width={7} />}
				{warn === 'shadow' && <HandArrow from={{ x: 980, y: py0 + ph + 10 }} to={{ x: px0 + pw * 0.72, y: py0 + 16 }} bend={0.35} p={seg(f, B('v05', 1), B('v05', 1) + 10, Easing.linear)} color={C.rose} width={7} />}
			</>
		);
	} else if (sc === 'ridge') {
		const k = seg(f, B('v06', 1), A('v07'), Easing.linear);
		const lt: Light = { theta: 30, K: 2850, cri: 1, on: 1, dx: -650 + 1300 * k };
		body = <Macro id="mr" light={lt} zoom={3.6 - 0.3 * k} fx={0.5} fy={0.45} />;
		over = (
			<>
				<Slam text="EVERY RIDGE" at={B('v06', 1) - LEAD} f={f} size={130} color="#fff" y={BAND.head + 60} />
				<Slam text="LIGHTS UP!" at={B('v06', 1) - LEAD + 5} f={f} size={150} color="#fff" y={BAND.head + 210} italic />
			</>
		);
	} else if (sc === 'kelvin') {
		const toWarm = seg(f, B('v07', 1), B('v07', 2) + 20, Easing.bezier(0.45, 0, 0.2, 1));
		const toCold = seg(f, A('v08'), A('v08') + 22, Easing.bezier(0.45, 0, 0.2, 1));
		const K = f < A('v08') ? 4000 - 1150 * toWarm : 2850 + 3650 * toCold;
		const lt: Light = { theta: 30, K, cri: 1, on: 1 };
		body = <Room id="rk" light={lt} push={0.05 * seg(f, A('v07'), A('v09'), Easing.linear)} />;
		over = (
			<>
				<Rule n={2} at={A('v07') - LEAD} f={f} out={A('v08') - 1} bg={C.gold} />
				<Slam text="WARM WHITE" at={B('v07', 1) - LEAD} f={f} size={124} color="#fff" y={BAND.head + 130} out={A('v08') - 1} />
				<Slam text="2700–3000K" at={B('v07', 2) - LEAD} f={f} size={120} color={C.gold} y={BAND.head + 270} out={A('v08') - 1} />
				<Slam text="COLD LIGHT?" at={A('v08') - LEAD} f={f} size={124} color="#fff" y={BAND.head + 130} />
				<Slam text="TIRED." at={B('v08', 1) - LEAD} f={f} size={170} color={C.sky} y={BAND.head + 290} italic />
				<KBar K={K} p={seg(f, B('v07', 1) - 4, B('v07', 1) + 8)} y={1300} />
			</>
		);
	} else if (sc === 'cri') {
		// split macro: left = cheap bulb, right = CRI 90+
		const sweep = seg(f, A('v10'), B('v10', 1) + 12, Easing.bezier(0.45, 0, 0.2, 1));
		const split = 540;
		const bad = 0.35 - 0.35 * sweep;
		body = (
			<>
				<Macro id="cg" light={{ theta: 30, K: 2850, cri: 1, on: 1 }} zoom={2.6} fx={0.55} fy={0.5} />
				<div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${VL_W - split}px 0 0)` }}>
					<Macro id="cb" light={{ theta: 30, K: 2850, cri: bad, on: 1 }} zoom={2.6} fx={0.55} fy={0.5} />
				</div>
				<div style={{ position: 'absolute', left: split - 3, top: 0, width: 6, height: VL_H, background: '#fff', boxShadow: '0 0 16px rgba(0,0,0,0.6)' }} />
			</>
		);
		const n = Math.round(interpolate(f, [B('v09', 1), B('v09', 2) + 10], [0, 90], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E }));
		over = (
			<>
				<Rule n={3} at={A('v09') - LEAD} f={f} out={A('v10') - 1} bg={C.gold} />
				{f >= B('v09', 1) - LEAD && f < A('v10') - 1 && (
					<div style={{ position: 'absolute', left: 540, top: BAND.head + 190, transform: `translate(-50%,-50%)${SUBPX}`, fontFamily: SERIF, fontWeight: 800, fontSize: 210, color: '#fff', textShadow: '0 6px 28px rgba(0,0,0,0.5)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
						CRI {n}{n >= 90 ? '+' : ''}
					</div>
				)}
				<Slam text="CHEAP BULBS" at={A('v10') - LEAD} f={f} size={120} color="#fff" y={BAND.head + 120} />
				<Slam text="MUDDY REDS." at={B('v10', 1) - LEAD} f={f} size={130} color={C.orange} y={BAND.head + 270} italic />
				<Tag text="CRI 70" x={150} y={1330} at={B('v09', 1)} f={f} out={9999} bg={C.orange} w={200} rot={-3} />
				<Tag text="CRI 95" x={720} y={1330} at={B('v09', 1) + 4} f={f} out={9999} bg={C.emerald} w={200} rot={3} />
			</>
		);
	} else {
		body = <Room id="rr" light={GOOD} push={0.04 * seg(f, A('v11'), card0, Easing.linear)} />;
		over = (
			<>
				<Chip text="30°" at={B('v11', 0) - LEAD} f={f} y={BAND.head + 20} bg={C.gold} />
				<Chip text="2700–3000K" at={B('v11', 1) - LEAD} f={f} y={BAND.head + 160} bg={C.cream} />
				<Chip text="CRI 90+" at={B('v11', 2) - LEAD} f={f} y={BAND.head + 300} bg={C.emerald} />
				<Slam text="SAVE THIS." at={A('v12') - LEAD} f={f} size={140} color="#fff" y={1360} />
			</>
		);
	}

	const card = seg(f, card0, card0 + 22);
	const ct = (a: number) => seg(f, card0 + a, card0 + a + 22);
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			{body}
			{/* top scrim so type always reads over the wall */}
			{sc !== 'lab' && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 760, background: `linear-gradient(rgba(23,18,13,${sc === 'secret' || sc === 'ridge' || sc === 'cri' ? 0.8 : 0.62}) 40%, rgba(23,18,13,0))` }} />}
			{f < card0 + 14 && over}
			<AbsoluteFill style={{ background: `rgba(23,18,13,${0.97 * card})` }} />
			{card > 0 && (
				<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
					<div style={{ opacity: ct(2), transform: `translateY(${(1 - ct(2)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 92, letterSpacing: '0.08em', color: C.gold }}>WALL DECORES</div>
					<div style={{ opacity: ct(10), fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.4em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
					<div style={{ width: 150 * ct(16), height: 3, background: C.orange, margin: '40px auto 34px' }} />
					<div style={{ opacity: ct(22), fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: '0.06em', color: C.cream, lineHeight: 1.7 }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
				</AbsoluteFill>
			)}
			{TL.voice && <Audio src={staticFile('audio/vox-light/voice.wav')} />}
			{music && <Audio src={staticFile('voxlight/music.mp3')} volume={(fr) => 0.11 * (1 - seg(fr, VL_FRAMES - 30, VL_FRAMES))} />}
			{SFX.map((c, i) => (
				<Sequence key={i} from={Math.max(0, c.at)} durationInFrames={60}>
					<Audio src={staticFile(`voxlight/sfx/${c.s}.ogg`)} volume={c.v} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
