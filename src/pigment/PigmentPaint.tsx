// "PIGMENT" — a new abstract painting, laid in one colour at a time (largest area first, accents last), then a thin-brush finish.
// The canvas starts flat on the table and rises to face us as it fills; a raking light finishes the reveal.
// Painting: scripts/pigment/ref.py (original composition, made in code) + scripts/pigment/painter2.mjs (paintscript).
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { Relief } from '../Relief';
import { SANS, SERIF } from '../vox2/fonts';
import { PG } from './data';

export const PP_W = 1080;
export const PP_H = 1920;
export const PP_FPS = 30;
export const PP_FRAMES = 720; // 24 s
const C = { gold: '#c8a870', orange: '#d85a30', cream: '#e8dfd0', ink: '#17120d' };
const NAMES = ['INDIGO', 'INK BLACK', 'TEAL', 'ROSE MADDER', 'GOLD OCHRE', 'IVORY', 'VERMILION'];
const E = Easing.bezier(0.22, 1, 0.36, 1);
const seg = (f: number, a: number, b: number, ease: (t: number) => number = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const pad = (n: number) => String(n).padStart(3, '0');
const CW = 880, CH = 1320; // canvas on screen
const T = { start: 30, layer: 62, fin0: 464, fin1: 552, upright: 560, relief0: 566, relief1: 596, sweep0: 596, sweep1: 668, card0: 656 };

// time at which each baked frame appears
const TIMES: number[] = (() => {
	const t: number[] = []; const L = PG.layers as readonly number[];
	for (let j = 0; j < L.length; j++) {
		const l = L[j];
		const idxs = L.map((x, i) => (x === l ? i : -1)).filter((i) => i >= 0); const k = idxs.indexOf(j);
		const a = l < 0 ? 0 : l >= 7 ? T.fin0 : T.start + l * T.layer; const b = l < 0 ? T.start : l >= 7 ? T.fin1 : a + T.layer;
		t.push(l < 0 ? T.start - 1 : a + ((k + 1) / idxs.length) * (b - a) * 0.96);
	}
	return t;
})();

export const PigmentPaint: React.FC = () => {
	const f = useCurrentFrame();
	// which baked frame(s) to show
	let j = 0; for (let i = 0; i < TIMES.length; i++) if (f >= TIMES[i]) j = i;
	if (f < T.start) j = 0;
	const j1 = Math.min(PG.NF - 1, j + 1);
	const mix = j1 === j ? 0 : seg(f, TIMES[j], TIMES[j1], Easing.linear);
	const strokes = Math.round(interpolate(f, TIMES, PG.steps as unknown as number[], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
	const layerNow = f < T.start ? -1 : f >= T.fin0 ? 7 : Math.min(6, Math.floor((f - T.start) / T.layer));
	const lf = layerNow < 0 || layerNow >= 7 ? 0 : f - (T.start + layerNow * T.layer);
	// canvas: flat on the table -> upright
	const up = seg(f, 24, T.upright, Easing.bezier(0.45, 0.05, 0.25, 1));
	const rotX = 64 * (1 - up);
	const sc = 0.86 + 0.2 * up;
	const ty = 70 * (1 - up) - 10;
	const reliefOp = seg(f, T.relief0, T.relief1, Easing.inOut(Easing.ease));
	const lowZ = seg(f, T.relief1, T.sweep0 + 20); const sw = seg(f, T.sweep0, T.sweep1, Easing.bezier(0.45, 0, 0.55, 1));
	const torch = { x: f < T.sweep0 ? interpolate(lowZ, [0, 1], [512, -300]) : interpolate(sw, [0, 1], [-300, 1400]), y: interpolate(lowZ, [0, 1], [-200, 420]), z: interpolate(lowZ, [0, 1], [1800, 360]) };
	const card = seg(f, T.card0, T.card0 + 34); const ct = (a: number) => seg(f, T.card0 + a, T.card0 + a + 26);
	const topOp = seg(f, 4, 24);
	const col = (i: number) => `rgb(${PG.pal[i][0]},${PG.pal[i][1]},${PG.pal[i][2]})`;
	const capA = seg(f, 40, 66) * (1 - seg(f, 200, 214));
	const capB = seg(f, 230, 256) * (1 - seg(f, 440, 456));
	const capC = seg(f, 480, 506) * (1 - seg(f, 548, 560));
	const capD = seg(f, T.relief1 + 4, T.relief1 + 26) * (1 - seg(f, T.card0, T.card0 + 12));
	return (
		<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 38%, #2a2018 0%, ${C.ink} 70%)`, overflow: 'hidden' }}>
			{/* pigment row */}
			<div style={{ position: 'absolute', left: 60, right: 60, top: 54, opacity: topOp }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 84 }}>
					{PG.pal.map((_, i) => {
						const active = i === layerNow; const done = layerNow > i || layerNow === 7;
						const pop = i === layerNow ? spring({ frame: lf, fps: PP_FPS, config: { damping: 9, stiffness: 160, mass: 0.6 } }) : 1;
						const s = active ? 1 + 0.45 * pop : done ? 1 : 0.8;
						return <div key={i} style={{ width: 58, height: 58, borderRadius: 58, background: col(i), opacity: active || done ? 1 : 0.28, transform: `scale(${s})`, boxShadow: active ? `0 0 0 4px ${C.cream}, 0 10px 26px rgba(0,0,0,0.5)` : '0 4px 10px rgba(0,0,0,0.4)' }} />;
					})}
				</div>
				<div style={{ marginTop: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: SANS, fontWeight: 600, color: C.cream }}>
					<div style={{ fontSize: 22, letterSpacing: '0.34em', color: C.gold }}>{layerNow < 0 ? 'BLANK CANVAS' : layerNow >= 7 ? 'THIN BRUSH · FINISH' : `PIGMENT ${layerNow + 1} / 7`}</div>
					<div style={{ fontSize: 44, letterSpacing: '0.05em', fontFamily: SERIF }}>{layerNow >= 0 && layerNow < 7 ? NAMES[layerNow] : layerNow >= 7 ? '2.2 px' : ''}</div>
				</div>
			</div>
			{/* the canvas */}
			<div style={{ position: 'absolute', left: 0, top: 0, width: PP_W, height: PP_H, perspective: 2200, perspectiveOrigin: '50% 58%' }}>
				<div style={{ position: 'absolute', left: (PP_W - CW) / 2, top: 330, width: CW, height: CH, transform: `translateY(${ty}px) rotateX(${rotX}deg) scale(${sc})`, transformOrigin: '50% 70%', transformStyle: 'preserve-3d' }}>
					<div style={{ position: 'absolute', inset: -14, background: '#d9c9a6', borderRadius: 3, boxShadow: `0 ${40 + 60 * (1 - up)}px ${70 + 40 * (1 - up)}px rgba(0,0,0,0.55)` }} />
					<div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#efe6d2' }}>
						<Img src={staticFile(`pigment/c${pad(j)}.jpg`)} style={{ position: 'absolute', inset: 0, width: CW, height: CH }} />
						{mix > 0.001 && <Img src={staticFile(`pigment/c${pad(j1)}.jpg`)} style={{ position: 'absolute', inset: 0, width: CW, height: CH, opacity: mix }} />}
						<div style={{ position: 'absolute', inset: 0, opacity: reliefOp }}>
							<Relief id="pg" color={`pigment/c${pad(PG.NF - 1)}.jpg`} height="pigment/h.png" w={1024} h={1536} torch={torch} relief={2.2} ambient={0.55} gain={1.7} warm="#fff1dc" spec={0.4} style={{ transform: `scale(${CW / 1024})` }} />
						</div>
					</div>
				</div>
			</div>
			{/* counter + captions */}
			<div style={{ position: 'absolute', left: 60, right: 60, top: 1738, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: SANS, fontWeight: 600, color: C.cream, opacity: topOp }}>
				<div style={{ fontSize: 22, letterSpacing: '0.34em', color: C.gold }}>STROKES</div>
				<div style={{ fontSize: 54, fontVariantNumeric: 'tabular-nums' }}>{String(strokes).padStart(5, '0')} <span style={{ opacity: 0.5, fontSize: 26 }}>/ {PG.strokes}</span></div>
			</div>
			<div style={{ position: 'absolute', left: 60, right: 60, top: 1830, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 38, color: C.cream, height: 50 }}>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: capA }}>One pigment at a time. The biggest colour first.</div>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: capB }}>Dark, then cool, then warm. Accents come last.</div>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: capC }}>Then a 2 px brush sharpens every edge.</div>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: capD }}>An original abstract, painted entirely by code.</div>
			</div>
			<AbsoluteFill style={{ background: `rgba(23,18,13,${0.84 * card})` }} />
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
				<div style={{ opacity: ct(6), transform: `translateY(${(1 - ct(6)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 92, letterSpacing: '0.08em', color: C.gold }}>WALL DECORES</div>
				<div style={{ opacity: ct(16), transform: `translateY(${(1 - ct(16)) * 22}px)`, fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.4em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
				<div style={{ width: 150 * ct(24), height: 3, background: C.orange, margin: '40px auto 34px' }} />
				<div style={{ opacity: ct(32), fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: '0.06em', color: C.cream, lineHeight: 1.7 }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
