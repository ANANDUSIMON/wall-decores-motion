// VOX-07 v2 "How to light a painting" (slower, more informative, more motion graphics) — 1080x1920, Vox kinetic style.
// One room (ToT R2 sage living room), one painting (P3 "Ember Bloom"), lit by a real point light over a height map.
// Three rules, all sourced: 30° from vertical, aimed at the centre (too far = glare, too close = frame shadow);
// warm white 2700–3000K (above ~4000K looks washed out); CRI 90 or more.
// Timeline comes from the measured voice (timeline.ts, written by scripts/voxlight/assemble.py).
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from 'remotion';
import { Relief, Torch } from '../Relief';
import { HandArrow, TornLabel } from '../vox/VoxKit';
import { SANS, SERIF } from '../vox2/fonts';
import { TL } from './timeline2';
import { WordStagger } from '../components/onda/word-stagger/WordStagger';
import { wordStaggerSchema } from '../components/onda/word-stagger/schema';
import { Highlight } from '../components/onda/highlight/Highlight';
import { highlightSchema } from '../components/onda/highlight/schema';
import { GrainOverlay } from '../components/onda/grain-overlay/GrainOverlay';
import { grainOverlaySchema } from '../components/onda/grain-overlay/schema';

export const VL2_W = 1080;
export const VL2_H = 1920;
export const VL2_FPS = 30;
export const VL2_FRAMES = Math.round(TL.total * VL2_FPS);

const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d' };
const E = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (f: number, a: number, b: number, ease: (t: number) => number = E) =>
	interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const s2f = (s: number) => Math.round(s * VL2_FPS);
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
const BAND = { label: 104, head: 170, headH: 300, diagram: { y: 450, h: 430 }, plate: { y: 905, h: 430 }, fact: 1405 };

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
			<Img src={staticFile('voxlight/room.jpg')} style={{ position: 'absolute', inset: 0, width: VL2_W, height: VL2_H, filter: 'brightness(0.6) saturate(0.85)' }} />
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
	const sc = (VL2_H / AH) * (zoom / 1.78);
	const ox = VL2_W / 2 - fx * AW * sc, oy = VL2_H / 2 - fy * AH * sc;
	return <LitArt id={id} light={light} scale={sc} ox={ox} oy={oy} frame={false} />;
};

// ---------- kinetic type: spring slam, then dead still
const Slam: React.FC<{ text: string; at: number; f: number; size: number; color: string; y: number; x?: number; font?: string; weight?: number; ls?: string; out?: number; italic?: boolean }> = ({ text, at, f, size, color, y, x = 540, font = SERIF, weight = 800, ls = '-0.01em', out, italic }) => {
	const t = f - at;
	if (t < 0 || (out !== undefined && f >= out)) return null;
	const sp = spring({ frame: t, fps: VL2_FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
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
		<svg width={VL2_W} height={VL2_H} style={{ position: 'absolute', left: 0, top: 0 }}>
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
		<div style={{ position: 'absolute', left: 0, top: y, width: VL2_W, height: 200, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
			<div style={{ position: 'absolute', left: 80, right: 80, top: 0, height: 190, borderRadius: 18, background: 'rgba(23,18,13,0.82)' }} />
			<div style={{ position: 'absolute', left: x0, width: x1 - x0, top: 96, height: 34, borderRadius: 17, background: `linear-gradient(90deg, ${stops})` }} />
			<div style={{ position: 'absolute', left: xk(2700), width: xk(3000) - xk(2700), top: 88, height: 50, borderRadius: 8, border: `4px solid ${C.emerald}` }} />
			<div style={{ position: 'absolute', left: xk(K) - 4, top: 72, width: 8, height: 82, background: '#fff', borderRadius: 4, boxShadow: '0 0 12px rgba(0,0,0,0.6)' }} />
			<div style={{ position: 'absolute', left: xk(K) - 120, width: 240, top: 22, textAlign: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: 44, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{Math.round(K / 50) * 50}K</div>
			<div style={{ position: 'absolute', left: x0, top: 146, fontFamily: SANS, fontWeight: 600, fontSize: 20, letterSpacing: '0.2em', color: C.cream }}>WARM</div>
			<div style={{ position: 'absolute', right: VL2_W - x1, top: 146, fontFamily: SANS, fontWeight: 600, fontSize: 20, letterSpacing: '0.2em', color: C.cream }}>COLD</div>
		</div>
	);
};

const Chip: React.FC<{ text: string; at: number; f: number; y: number; bg: string }> = ({ text, at, f, y, bg }) => {
	const t = f - at;
	if (t < 0) return null;
	const sp = spring({ frame: t, fps: VL2_FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
	return (
		<div style={{ position: 'absolute', left: 540, top: y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * sp})${SUBPX}`, opacity: clamp(t / 2), padding: '14px 40px', borderRadius: 999, background: bg, fontFamily: SERIF, fontWeight: 800, fontSize: 66, color: C.ink, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>
			{text}
		</div>
	);
};

// ---------- Onda helpers, always started at their own frame 0 inside a Sequence
const Fact: React.FC<{ text: string; at: number; out: number; y?: number; color?: string; size?: number }> = ({ text, at, out, y = BAND.fact, color = C.cream, size = 40 }) => (
	<Sequence from={at} durationInFrames={Math.max(1, out - at)} layout="none">
		<div style={{ position: 'absolute', left: 80, width: 920, top: y, transform: 'translateY(-50%)' }}>
		<WordStagger {...wordStaggerSchema.parse({ text, delay: 0, duration: 14, stagger: 3, justify: 'center', color, fontSize: size, fontFamily: SANS, fontWeight: 600, letterSpacing: '0.01em', lineHeight: 1.25, textShadow: '0 3px 14px rgba(0,0,0,0.7)', textWrap: 'balance' })} />
		</div>
	</Sequence>
);
const Mark: React.FC<{ text: string; at: number; out: number; y: number; accent: string; size?: number }> = ({ text, at, out, y, accent, size = 60 }) => (
	<Sequence from={at} durationInFrames={Math.max(1, out - at)} layout="none">
		<div style={{ position: 'absolute', left: 60, width: 960, top: y, transform: 'translateY(-50%)', display: 'flex', justifyContent: 'center' }}>
		<Highlight {...highlightSchema.parse({ text, delay: 0, duration: 10, lineDelay: 6, lineDuration: 8, color: '#fff', accentColor: accent, fontSize: size, fontFamily: SERIF, fontWeight: 800, align: 'center', paddingX: 14 })} />
		</div>
	</Sequence>
);

// light cone from a ceiling spot down to the painting (room scenes)
const Beam: React.FC<{ light: Light; p: number }> = ({ light, p }) => {
	if (p <= 0) return null;
	const top = { x: CX - 150, y: 40 };
	const c = tint(light.K, 1);
	return (
		<svg width={VL2_W} height={VL2_H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: 0.22 * p * light.on }}>
			<defs>
				<linearGradient id="beamg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity={0.9} /><stop offset="1" stopColor={c} stopOpacity={0} /></linearGradient>
			</defs>
			<polygon points={`${top.x - 14},${top.y} ${top.x + 14},${top.y} ${ART.x + ART.w + 40},${ART.y + ART.h} ${ART.x - 40},${ART.y + ART.h * 0.6}`} fill="url(#beamg)" />
		</svg>
	);
};

// three rule cards for the intro
const RuleCards: React.FC<{ f: number; at: number }> = ({ f, at }) => {
	const items = [
		{ n: '1', t: 'ANGLE', s: '30°', c: C.gold },
		{ n: '2', t: 'WARMTH', s: 'KELVIN', c: C.orange },
		{ n: '3', t: 'COLOUR TRUTH', s: 'CRI', c: C.emerald },
	];
	return (
		<>
			{items.map((it, i) => {
				const t = f - at - i * 7;
				if (t < 0) return null;
				const sp = spring({ frame: t, fps: VL2_FPS, config: { damping: 13, stiffness: 150, mass: 0.7 } });
				const y = 640 + i * 250;
				return (
					<div key={i} style={{ position: 'absolute', left: 110, width: 860, top: y, height: 200, transform: `translateX(${(1 - sp) * 900}px) rotate(${(i - 1) * -1.2}deg)`, background: '#efe6d4', borderRadius: 18, boxShadow: '0 18px 40px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center' }}>
						<div style={{ width: 150, height: 150, marginLeft: 26, borderRadius: 999, background: it.c, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: 96, color: C.ink }}>{it.n}</div>
						<div style={{ marginLeft: 36 }}>
							<div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 70, color: C.ink, lineHeight: 1 }}>{it.t}</div>
							<div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 30, letterSpacing: '0.24em', color: '#6b5a48', marginTop: 10 }}>{it.s}</div>
						</div>
					</div>
				);
			})}
		</>
	);
};

// "quick maths" elevation: ceiling 108 in, art centre 57 in, drop 51 in, 30° → 29.4 in ≈ 30 in from the wall
const Maths: React.FC<{ f: number; at: number; b1: number; b2: number }> = ({ f, at, b1, b2 }) => {
	const s = 5.6; // px per inch
	const floorY = 1290, wallX = 860, ceilY = floorY - 108 * s, cY = floorY - 57 * s;
	const off = 51 * Math.tan(Math.PI / 6) * s;
	const fx = wallX - off;
	const d = (p: number) => clamp(p);
	const p0 = d((f - at) / 20), p1 = d((f - b1) / 18), p2 = d((f - b2) / 22);
	const ln = (len: number, p: number) => ({ strokeDasharray: len, strokeDashoffset: len * (1 - p) });
	const inch = Math.round(interpolate(f, [b2, b2 + 24], [0, 29.4], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E }));
	return (
		<svg width={VL2_W} height={VL2_H} style={{ position: 'absolute', inset: 0 }}>
			<rect x={60} y={ceilY - 140} width={960} height={floorY - ceilY + 190} rx={18} fill="#efe6d4" />
			<line x1={90} y1={ceilY} x2={wallX} y2={ceilY} stroke={C.ink} strokeWidth={6} {...ln(800, p0)} />
			<line x1={wallX} y1={ceilY} x2={wallX} y2={floorY} stroke={C.ink} strokeWidth={6} {...ln(700, p0)} />
			<line x1={90} y1={floorY} x2={wallX} y2={floorY} stroke={C.ink} strokeWidth={6} {...ln(800, p0)} />
			<rect x={wallX - 20} y={cY - 120} width={20} height={240} fill="#3a2416" opacity={p0} />
			{/* 108 in ceiling height and 57 in centre height */}
			<g opacity={p1}>
				<line x1={wallX + 50} y1={ceilY} x2={wallX + 50} y2={floorY} stroke={C.ink} strokeWidth={3} />
				<text x={wallX + 64} y={(ceilY + floorY) / 2} fontFamily={SANS} fontWeight={700} fontSize={30} fill={C.ink} transform={`rotate(-90 ${wallX + 84} ${(ceilY + floorY) / 2})`}>9 FT = 108 IN</text>
				<line x1={wallX - 40} y1={cY} x2={wallX - 40} y2={floorY} stroke={C.emerald} strokeWidth={5} />
				<text x={wallX - 250} y={(cY + floorY) / 2 + 12} fontFamily={SANS} fontWeight={700} fontSize={34} fill={C.emerald}>57 IN</text>
				<text x={wallX - 300} y={(cY + floorY) / 2 + 48} fontFamily={SANS} fontWeight={500} fontSize={22} fill={C.ink} letterSpacing="0.12em">ART CENTRE</text>
				<line x1={fx} y1={ceilY} x2={fx} y2={cY} stroke={C.ink} strokeWidth={3} strokeDasharray="10 9" />
				<line x1={fx} y1={cY} x2={wallX - 20} y2={cY} stroke={C.ink} strokeWidth={3} strokeDasharray="10 9" />
				<text x={fx - 140} y={(ceilY + cY) / 2} fontFamily={SANS} fontWeight={700} fontSize={34} fill={C.rose}>51 IN</text>
			</g>
			{/* beam + angle + answer */}
			<g opacity={p2 > 0 ? 1 : 0}>
				<line x1={fx} y1={ceilY} x2={wallX - 20} y2={cY} stroke={C.gold} strokeWidth={10} strokeLinecap="round" {...ln(off / Math.sin(Math.PI / 6), p2)} />
				<path d={`M ${fx} ${ceilY + 90} A 90 90 0 0 0 ${fx + 45} ${ceilY + 78}`} fill="none" stroke={C.ink} strokeWidth={4} />
				<text x={fx + 16} y={ceilY + 140} fontFamily={SERIF} fontWeight={800} fontSize={46} fill={C.ink}>30°</text>
				<g transform={`translate(${fx} ${ceilY}) rotate(-60)`}>
					<rect x={-20} y={-6} width={40} height={14} rx={4} fill={C.ink} />
					<path d="M -24 6 L 24 6 L 16 48 L -16 48 Z" fill={C.ink} />
				</g>
				<line x1={fx} y1={ceilY - 40} x2={wallX} y2={ceilY - 40} stroke={C.orange} strokeWidth={5} />
				<line x1={fx} y1={ceilY - 56} x2={fx} y2={ceilY - 24} stroke={C.orange} strokeWidth={5} />
				<line x1={wallX} y1={ceilY - 56} x2={wallX} y2={ceilY - 24} stroke={C.orange} strokeWidth={5} />
				<text x={(fx + wallX) / 2} y={ceilY - 54} textAnchor="middle" fontFamily={SERIF} fontWeight={800} fontSize={64} fill={C.orange}>{inch >= 29 ? '≈ 30' : inch} IN</text>
			</g>
		</svg>
	);
};

// CRI scale 0–100
const CriScale: React.FC<{ f: number; at: number; v: number; y: number }> = ({ f, at, v, y }) => {
	const p = seg(f, at, at + 14);
	if (p <= 0) return null;
	const x0 = 120, x1 = 960, xv = (n: number) => x0 + ((n - 50) / 50) * (x1 - x0);
	return (
		<div style={{ position: 'absolute', left: 0, top: y, width: VL2_W, height: 220, opacity: p }}>
			<div style={{ position: 'absolute', left: 80, right: 80, top: 0, height: 210, borderRadius: 18, background: 'rgba(23,18,13,0.85)' }} />
			<div style={{ position: 'absolute', left: x0, width: x1 - x0, top: 100, height: 30, borderRadius: 15, background: `linear-gradient(90deg, #6b5d55 0%, #9a6a4a 55%, ${C.orange} 70%, ${C.gold} 82%, ${C.emerald} 100%)` }} />
			{[50, 60, 70, 80, 90, 100].map((n) => (
				<div key={n} style={{ position: 'absolute', left: xv(n) - 40, width: 80, top: 144, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 24, color: C.cream }}>{n}</div>
			))}
			<div style={{ position: 'absolute', left: xv(90), width: xv(100) - xv(90), top: 92, height: 46, borderRadius: 8, border: `4px solid ${C.emerald}` }} />
			<div style={{ position: 'absolute', left: xv(v) - 4, top: 78, width: 8, height: 74, background: '#fff', borderRadius: 4 }} />
			<div style={{ position: 'absolute', left: xv(v) - 120, width: 240, top: 22, textAlign: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: 46, color: '#fff' }}>CRI {Math.round(v)}</div>
			<div style={{ position: 'absolute', right: 96, top: 182, fontFamily: SANS, fontWeight: 600, fontSize: 18, letterSpacing: '0.18em', color: C.gold }}>SUNLIGHT = 100</div>
		</div>
	);
};

// halogen vs LED: heat and UV meters
const LedCompare: React.FC<{ f: number; at: number; b1: number }> = ({ f, at, b1 }) => {
	const p = seg(f, at, at + 16);
	const drop = seg(f, b1, b1 + 26, Easing.bezier(0.45, 0, 0.2, 1));
	const col = (x: number, name: string, heat: number, uv: number, accent: string, good: boolean, k: number) => (
		<div style={{ position: 'absolute', left: x, top: 640, width: 400, height: 620, opacity: k, transform: `translateY(${(1 - k) * 40}px)`, background: '#efe6d4', borderRadius: 20, boxShadow: '0 18px 40px rgba(0,0,0,0.5)' }}>
			<svg width={400} height={260} style={{ position: 'absolute', left: 0, top: 10 }}>
				<circle cx={200} cy={120} r={78} fill={good ? '#fff4d6' : '#ffd08a'} stroke={C.ink} strokeWidth={6} />
				<rect x={168} y={196} width={64} height={46} rx={6} fill={C.ink} />
				{!good && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2; return <line key={i} x1={200 + 92 * Math.cos(a)} y1={120 + 92 * Math.sin(a)} x2={200 + 118 * Math.cos(a)} y2={120 + 118 * Math.sin(a)} stroke={C.orange} strokeWidth={7} strokeLinecap="round" />; })}
				{good && <text x={200} y={136} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={44} fill={C.ink}>LED</text>}
			</svg>
			<div style={{ position: 'absolute', top: 280, width: 400, textAlign: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: 52, color: C.ink }}>{name}</div>
			{[['HEAT', heat], ['UV', uv]].map(([lab, v], i) => (
				<div key={i} style={{ position: 'absolute', left: 40, top: 380 + i * 100, width: 320 }}>
					<div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 24, letterSpacing: '0.2em', color: '#6b5a48' }}>{lab}</div>
					<div style={{ marginTop: 10, height: 30, borderRadius: 15, background: 'rgba(23,18,13,0.12)' }}>
						<div style={{ width: `${(v as number) * 100}%`, height: 30, borderRadius: 15, background: accent }} />
					</div>
				</div>
			))}
		</div>
	);
	return (
		<>
			{col(90, 'HALOGEN', 0.9, 0.75, C.orange, false, p)}
			{col(590, 'LED', 0.9 - 0.82 * drop, 0.75 - 0.72 * drop, C.emerald, true, seg(f, at + 6, at + 22))}
		</>
	);
};

const SFX2 = (): { at: number; s: string; v: number }[] => [
	{ at: B('v01', 2), s: 'pop', v: 0.12 },
	{ at: A('v02') - 2, s: 'whoosh', v: 0.09 },
	{ at: A('v03'), s: 'whoosh', v: 0.08 },
	{ at: A('v04'), s: 'pop', v: 0.12 },
	{ at: B('v05', 2), s: 'tick', v: 0.14 },
	{ at: B('v06', 1), s: 'tick', v: 0.14 },
	{ at: B('v07', 1) - 2, s: 'whoosh', v: 0.08 },
	{ at: B('v08', 2) + 20, s: 'click', v: 0.14 },
	{ at: A('v09'), s: 'pop', v: 0.12 },
	{ at: A('v11'), s: 'pop', v: 0.12 },
	{ at: A('v13'), s: 'pop', v: 0.12 },
	{ at: A('v14') - 34, s: 'riser', v: 0.09 },
	{ at: A('v15'), s: 'click', v: 0.14 },
];

export const VoxLight2: React.FC<{ music?: boolean }> = ({ music = false }) => {
	const f = useCurrentFrame();
	const card0 = s2f(L('v15').end) + 10;
	const sc =
		f < A('v02') - 1 ? 'hook' : f < A('v03') - 1 ? 'secret' : f < A('v04') - 1 ? 'intro' : f < B('v07', 1) - 1 ? 'lab' : f < A('v08') - 1 ? 'ridge' : f < A('v09') - 1 ? 'maths' : f < A('v11') - 1 ? 'kelvin' : f < A('v13') - 1 ? 'cri' : f < A('v14') - 1 ? 'led' : 'recap';
	const nx = (id: string) => A(id) - 1; // scene end helper

	// angle through the lab: 30 → 58 (too far) → 10 (too close) → 30
	let theta = 30;
	if (f >= A('v07')) theta = 10 + 20 * seg(f, A('v07'), A('v07') + 16, Easing.bezier(0.45, 0, 0.2, 1));
	else if (f >= A('v06')) theta = 58 - 48 * seg(f, A('v06'), B('v06', 1) + 6, Easing.bezier(0.45, 0, 0.2, 1));
	else if (f >= A('v05')) theta = 30 + 28 * seg(f, A('v05'), B('v05', 1), Easing.bezier(0.45, 0, 0.2, 1));

	let body: React.ReactNode = null;
	let over: React.ReactNode = null;
	if (sc === 'hook') {
		const split = 540 + 30 * Math.sin(f * 0.09) * (1 - seg(f, B('v01', 2), B('v01', 2) + 10));
		const push = 0.06 * seg(f, 0, A('v02'), Easing.linear);
		body = (
			<>
				<Room id="hg" light={GOOD} push={push} />
				<div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${VL2_W - split}px 0 0)` }}><Room id="hb" light={BAD} push={push} /></div>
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
		const on = seg(f, B('v02', 1) - 6, B('v02', 1) + 12);
		const k = seg(f, A('v02'), A('v03'), Easing.linear);
		body = <Macro id="ms" light={{ theta: 42 - 12 * on, K: 2850, cri: 1, on: 0.3 + 0.7 * on, dx: -500 + 700 * k }} zoom={3.0 + 0.4 * k} />;
		over = (
			<>
				<Slam text="WHAT CHANGED?" at={A('v02') - LEAD} f={f} size={96} color="#fff" y={BAND.head + 40} />
				<Slam text="LIGHT." at={B('v02', 1) - LEAD} f={f} size={300} color={C.gold} y={BAND.head + 300} />
				<Fact text="Nothing else moved. Only the bulb." at={B('v02', 1) + 8} out={nx('v03')} />
			</>
		);
	} else if (sc === 'intro') {
		body = (
			<>
				<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, #2a2018 0%, ${C.ink} 75%)` }} />
				<div style={{ position: 'absolute', inset: 0, opacity: 0.18, filter: 'blur(6px)' }}><Room id="ri" light={GOOD} /></div>
			</>
		);
		over = (
			<>
				<Slam text="3 RULES" at={A('v03') - LEAD} f={f} size={170} color="#fff" y={BAND.head + 120} />
				<Mark text="designers use" at={A('v03') + 8} out={nx('v04')} y={BAND.head + 290} accent={C.rose} size={64} />
				<RuleCards f={f} at={A('v03') + 4} />
			</>
		);
	} else if (sc === 'lab') {
		const draw = seg(f, A('v04'), A('v04') + 26, Easing.linear);
		const warn = f >= B('v05', 1) - LEAD && f < A('v06') ? 'glare' : f >= B('v06', 1) - LEAD && f < A('v07') ? 'shadow' : null;
		const pw = 580, ps = pw / AW, ph = AH * ps, px0 = (VL2_W - pw) / 2, py0 = BAND.plate.y + (BAND.plate.h - ph) / 2;
		body = (
			<>
				<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 60%, #2a2018 0%, ${C.ink} 75%)` }} />
				<Diagram theta={theta} draw={draw} f={f} warn={warn} />
				<div style={{ position: 'absolute', left: px0 - 14, top: py0 - 14, width: pw + 28, height: ph + 28, boxShadow: '0 30px 50px rgba(0,0,0,0.6)' }} />
				<div style={{ position: 'absolute', left: px0, top: py0, width: pw, height: ph }}><LitArt id="lab" light={{ theta, K: 2850, cri: 1, on: 1 }} scale={ps} ox={0} oy={0} /></div>
			</>
		);
		over = (
			<>
				<Rule n={1} at={A('v04') - LEAD} f={f} out={nx('v05')} bg={C.gold} />
				<Slam text="AIM AT 30°" at={B('v04', 1) - LEAD} f={f} size={132} color="#fff" y={BAND.head + 140} out={nx('v05')} />
				<Fact text="Measured from straight down, aimed at the centre of the art" at={B('v04', 1) + 6} out={nx('v05')} />
				<Slam text="TOO FAR?" at={A('v05') - LEAD} f={f} size={118} color="#fff" y={BAND.head + 70} out={nx('v06')} />
				<Slam text="GLARE." at={B('v05', 2) - LEAD} f={f} size={132} color={C.orange} y={BAND.head + 200} out={nx('v06')} italic />
				<Fact text="Light bounces off at the same angle it hits, straight into your eyes" at={B('v05', 1)} out={nx('v06')} />
				<Slam text="TOO CLOSE?" at={A('v06') - LEAD} f={f} size={118} color="#fff" y={BAND.head + 70} out={nx('v07')} />
				<Slam text="SHADOW." at={B('v06', 1) - LEAD} f={f} size={132} color={C.rose} y={BAND.head + 200} out={nx('v07')} italic />
				<Fact text="The deeper the frame, the longer the shadow" at={B('v06', 1) + 4} out={nx('v07')} />
				<Slam text="30° = JUST RIGHT" at={A('v07') - LEAD} f={f} size={104} color={C.emerald} y={BAND.head + 140} />
				{warn === 'glare' && <HandArrow from={{ x: 960, y: py0 - 30 }} to={{ x: px0 + pw * 0.62, y: py0 + ph * 0.38 }} bend={-0.3} p={seg(f, B('v05', 2), B('v05', 2) + 10, Easing.linear)} color={C.orange} width={7} />}
				{warn === 'shadow' && <HandArrow from={{ x: 990, y: py0 + ph + 10 }} to={{ x: px0 + pw * 0.72, y: py0 + 16 }} bend={0.35} p={seg(f, B('v06', 1), B('v06', 1) + 10, Easing.linear)} color={C.rose} width={7} />}
			</>
		);
	} else if (sc === 'ridge') {
		const k = seg(f, B('v07', 1), A('v08'), Easing.linear);
		body = <Macro id="mr" light={{ theta: 30, K: 2850, cri: 1, on: 1, dx: -650 + 1300 * k }} zoom={3.6 - 0.4 * k} fx={0.5} fy={0.45} />;
		over = (
			<>
				<Slam text="EVERY RIDGE" at={B('v07', 1) - LEAD} f={f} size={130} color="#fff" y={BAND.head + 60} />
				<Slam text="COMES ALIVE!" at={B('v07', 1) - LEAD + 6} f={f} size={140} color="#fff" y={BAND.head + 210} italic />
				<Fact text="Side light gives each brush ridge its own tiny shadow" at={B('v07', 1) + 12} out={nx('v08')} y={1420} />
			</>
		);
	} else if (sc === 'maths') {
		body = <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, #2a2018 0%, ${C.ink} 75%)` }} />;
		over = (
			<>
				<Slam text="QUICK MATHS" at={A('v08') - LEAD} f={f} size={120} color={C.gold} y={BAND.head + 40} />
				<Maths f={f} at={A('v08') + 4} b1={B('v08', 1) - LEAD} b2={B('v08', 2) - LEAD} />
				<Mark text="(108 − 57) × tan 30° ≈ 30 in" at={B('v08', 2) + 26} out={nx('v09')} y={1420} accent={C.orange} size={46} />
			</>
		);
	} else if (sc === 'kelvin') {
		const toWarm = seg(f, B('v09', 1), B('v09', 2) + 20, Easing.bezier(0.45, 0, 0.2, 1));
		const toCold = seg(f, A('v10'), B('v10', 1) + 10, Easing.bezier(0.45, 0, 0.2, 1));
		const K = f < A('v10') ? 4000 - 1150 * toWarm : 2850 + 3650 * toCold;
		const lt: Light = { theta: 30, K, cri: 1, on: 1 };
		body = (
			<>
				<Room id="rk" light={lt} push={0.05 * seg(f, A('v09'), A('v11'), Easing.linear)} />
				<Beam light={lt} p={seg(f, A('v09'), A('v09') + 20)} />
			</>
		);
		over = (
			<>
				<Rule n={2} at={A('v09') - LEAD} f={f} out={nx('v10')} bg={C.gold} />
				<Slam text="WARM WHITE" at={B('v09', 1) - LEAD} f={f} size={124} color="#fff" y={BAND.head + 130} out={nx('v10')} />
				<Slam text="2700–3000K" at={B('v09', 2) - LEAD} f={f} size={120} color={C.gold} y={BAND.head + 270} out={nx('v10')} />
				<Slam text="ABOVE 4000K?" at={A('v10') - LEAD} f={f} size={120} color="#fff" y={BAND.head + 130} />
				<Slam text="TIRED." at={B('v10', 1) - LEAD} f={f} size={170} color={C.sky} y={BAND.head + 290} italic />
				<KBar K={K} p={seg(f, B('v09', 1) - 4, B('v09', 1) + 8)} y={1290} />
			</>
		);
	} else if (sc === 'cri') {
		const inSplit = f >= A('v12') - 1;
		const sweep = seg(f, B('v12', 1), B('v12', 1) + 16, Easing.bezier(0.45, 0, 0.2, 1));
		const v = f < A('v12') ? interpolate(f, [B('v11', 1), B('v11', 2) + 16], [50, 95], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E }) : interpolate(f, [A('v12'), A('v12') + 14, B('v12', 2), B('v12', 2) + 16], [95, 80, 80, 95], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E });
		body = inSplit ? (
			<>
				<Macro id="cg" light={{ theta: 30, K: 2850, cri: 1, on: 1 }} zoom={2.6} fx={0.55} fy={0.5} />
				<div style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${VL2_W - 540}px 0 0)` }}><Macro id="cb" light={{ theta: 30, K: 2850, cri: 0.4 - 0.4 * sweep, on: 1 }} zoom={2.6} fx={0.55} fy={0.5} /></div>
				<div style={{ position: 'absolute', left: 537, top: 0, width: 6, height: VL2_H, background: '#fff', boxShadow: '0 0 16px rgba(0,0,0,0.6)' }} />
			</>
		) : (
			<Macro id="cm" light={{ theta: 30, K: 2850, cri: clamp((v - 50) / 45), on: 1 }} zoom={2.2 + 0.3 * seg(f, A('v11'), A('v12'), Easing.linear)} fx={0.55} fy={0.5} />
		);
		over = (
			<>
				<Rule n={3} at={A('v11') - LEAD} f={f} out={nx('v12')} bg={C.gold} />
				<Slam text="CHECK THE CRI" at={B('v11', 1) - LEAD} f={f} size={116} color="#fff" y={BAND.head + 140} out={nx('v12')} />
				<Fact text="Colour Rendering Index: how truly a bulb shows colour, 0 to 100" at={B('v11', 2) - LEAD} out={nx('v12')} y={560} />
				<CriScale f={f} at={B('v11', 1)} v={v} y={1250} />
				<Slam text="CHEAP BULBS ≈ 80" at={A('v12') - LEAD} f={f} size={104} color="#fff" y={BAND.head + 100} />
				<Slam text="MUDDY REDS." at={B('v12', 1) - LEAD} f={f} size={130} color={C.orange} y={BAND.head + 240} italic />
				{inSplit && <Tag text="CRI 80" x={150} y={1090} at={A('v12')} f={f} out={9999} bg={C.orange} w={200} rot={-3} />}
				{inSplit && <Tag text="CRI 95" x={720} y={1090} at={A('v12') + 4} f={f} out={9999} bg={C.emerald} w={200} rot={3} />}
				{inSplit && <Mark text="Pick 90 or more" at={B('v12', 2) - LEAD} out={nx('v13')} y={1000} accent={C.emerald} size={58} />}
			</>
		);
	} else if (sc === 'led') {
		body = (
			<>
				<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, #2a2018 0%, ${C.ink} 75%)` }} />
				<div style={{ position: 'absolute', inset: 0, opacity: 0.2, filter: 'blur(8px)' }}><Room id="rl" light={GOOD} /></div>
			</>
		);
		over = (
			<>
				<Tag text="BONUS TIP" x={540 - 140} y={BAND.label} at={A('v13') - LEAD} f={f} out={9999} bg={C.rose} w={280} rot={-3} />
				<Slam text="USE LED" at={B('v13', 0) - LEAD + 6} f={f} size={150} color="#fff" y={BAND.head + 140} />
				<LedCompare f={f} at={A('v13') + 6} b1={B('v13', 1) - LEAD} />
				<Fact text="Less heat and UV means slower fading" at={B('v13', 1) + 10} out={nx('v14')} y={1360} />
			</>
		);
	} else {
		body = (
			<>
				<Room id="rr" light={GOOD} push={0.04 * seg(f, A('v14'), card0, Easing.linear)} />
				<Beam light={GOOD} p={1} />
			</>
		);
		over = (
			<>
				<Chip text="30°" at={B('v14', 0) - LEAD} f={f} y={BAND.head + 20} bg={C.gold} />
				<Chip text="2700–3000K" at={B('v14', 1) - LEAD} f={f} y={BAND.head + 160} bg={C.cream} />
				<Chip text="CRI 90+" at={B('v14', 2) - LEAD} f={f} y={BAND.head + 300} bg={C.emerald} />
				<Slam text="SAVE THIS." at={A('v15') - LEAD} f={f} size={140} color="#fff" y={1360} />
			</>
		);
	}
	const card = seg(f, card0, card0 + 22);
	const ct = (a: number) => seg(f, card0 + a, card0 + a + 22);
	const scrim = sc === 'secret' || sc === 'ridge' || sc === 'cri' ? 0.8 : sc === 'hook' || sc === 'kelvin' || sc === 'recap' ? 0.62 : 0;
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			{body}
			{scrim > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 760, background: `linear-gradient(rgba(23,18,13,${scrim}) 40%, rgba(23,18,13,0))` }} />}
			{(sc === 'ridge' || sc === 'cri' || sc === 'secret') && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 760, background: 'linear-gradient(rgba(23,18,13,0), rgba(23,18,13,0.7))' }} />}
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
			<GrainOverlay {...grainOverlaySchema.parse({ opacity: 0.04 })} />
			{TL.voice && <Audio src={staticFile('audio/vox-light/voice2.wav')} />}
			{music && <Audio src={staticFile('voxlight/music.mp3')} volume={(fr) => 0.1 * (1 - seg(fr, VL2_FRAMES - 30, VL2_FRAMES))} />}
			{SFX2().map((c, i) => (
				<Sequence key={i} from={Math.max(0, c.at)} durationInFrames={60}>
					<Audio src={staticFile(`voxlight/sfx/${c.s}.ogg`)} volume={c.v} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
