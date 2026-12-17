// "Vibrant Mountain, painted from code" — 20 s, 1920x1080, 30 fps.
// The painting is baked offline by paintscript 0.3.0 (Apache-2.0) stroke by stroke (scripts/mountain/bake.mjs);
// Remotion plays the strokes back, then lights the finished paint with a moving point light (Relief.tsx).
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Relief } from '../Relief';
import { SANS, SERIF } from '../vox2/fonts';

export const MT_W = 1920;
export const MT_H = 1080;
export const MT_FPS = 30;
export const MT_FRAMES = 600;
const NF = 69; // baked frames c000..c068
const STROKES = 408;
const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d' };
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const pad = (n: number) => String(n).padStart(3, '0');
const seg = (f: number, a: number, b: number, ease = EASE) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });

// timeline (frames)
const T = { start: 18, painted: 396, relief0: 392, relief1: 420, sweep0: 424, sweep1: 556, card0: 520 };

export const MountainPaint: React.FC = () => {
	const f = useCurrentFrame();
	// stroke playback: quick first strokes (sky), steady build, slight ease at the end
	const prog = seg(f, T.start, T.painted, Easing.bezier(0.3, 0.1, 0.5, 1));
	const fi = prog * (NF - 1);
	const i0 = Math.min(NF - 1, Math.floor(fi));
	const i1 = Math.min(NF - 1, i0 + 1);
	const mix = fi - i0;
	// camera: slow push in, a little drift toward the peak
	const cam = seg(f, 0, MT_FRAMES, Easing.bezier(0.4, 0, 0.6, 1));
	const scale = 1 + 0.09 * cam;
	const tx = -90 * cam, ty = 20 * cam;
	const reliefOp = seg(f, T.relief0, T.relief1, Easing.inOut(Easing.ease));
	// torch: flat even light while crossfading in, then descends and rakes across the thick paint left → right
	const lowZ = seg(f, T.relief1, T.sweep0 + 24);
	const sw = seg(f, T.sweep0, T.sweep1, Easing.bezier(0.45, 0, 0.55, 1));
	const torch = {
		x: f < T.sweep0 ? interpolate(lowZ, [0, 1], [960, -420]) : interpolate(sw, [0, 1], [-420, 2340]),
		y: interpolate(lowZ, [0, 1], [-200, 330]),
		z: interpolate(lowZ, [0, 1], [1800, 340]),
	};
	const counter = Math.round(prog * STROKES);
	const capOp = seg(f, T.start, T.start + 20) * (1 - seg(f, T.painted, T.painted + 14));
	const hookOp = 1 - seg(f, 28, 44);
	const lineOp = seg(f, T.relief1 + 6, T.relief1 + 24) * (1 - seg(f, T.card0, T.card0 + 14));
	const card = seg(f, T.card0, T.card0 + 40);
	const cardText = (a: number) => seg(f, T.card0 + a, T.card0 + a + 26);
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			<AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: '56% 38%' }}>
				{/* the baked strokes: two neighbouring frames cross-faded so the paint arrives smoothly */}
				<Img src={staticFile(`mountain/c${pad(i0)}.jpg`)} style={{ position: 'absolute', inset: 0, width: MT_W, height: MT_H }} />
				{mix > 0.001 && i1 !== i0 && <Img src={staticFile(`mountain/c${pad(i1)}.jpg`)} style={{ position: 'absolute', inset: 0, width: MT_W, height: MT_H, opacity: mix }} />}
				{/* the same finished paint, lit by a moving torch */}
				<div style={{ position: 'absolute', inset: 0, opacity: reliefOp }}>
					<Relief id="mt" color="mountain/c068.jpg" height="mountain/h.png" w={MT_W} h={MT_H} torch={torch} relief={5} ambient={0.36} gain={1.45} warm="#fff1dc" spec={0.45} />
				</div>
			</AbsoluteFill>
			{/* vignette */}
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 58%, rgba(10,7,5,0.5) 100%)' }} />
			{/* hook line on the blank canvas */}
			<div style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', opacity: hookOp, fontFamily: SERIF, fontWeight: 600, fontSize: 84, color: C.ink, letterSpacing: '0.01em' }}>
				A mountain. <span style={{ color: C.orange }}>Painted from code.</span>
			</div>
			{/* stroke counter */}
			<div style={{ position: 'absolute', left: 84, bottom: 70, opacity: capOp, fontFamily: SANS, fontWeight: 600, color: C.cream, textShadow: '0 2px 14px rgba(0,0,0,0.55)' }}>
				<div style={{ fontSize: 22, letterSpacing: '0.34em', color: C.gold }}>PAINTED FROM CODE</div>
				<div style={{ fontSize: 46, letterSpacing: '0.06em', marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>STROKE {String(counter).padStart(3, '0')} <span style={{ opacity: 0.55, fontSize: 30 }}>/ {STROKES}</span></div>
			</div>
			{/* light line */}
			<div style={{ position: 'absolute', left: 0, right: 0, bottom: 84, textAlign: 'center', opacity: lineOp, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 54, color: C.cream, textShadow: '0 2px 18px rgba(0,0,0,0.6)' }}>
				Thick paint. Every ridge catches the light.
			</div>
			{/* brand end card */}
			<AbsoluteFill style={{ background: `rgba(23,18,13,${0.78 * card})` }} />
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
				<div style={{ opacity: cardText(6), transform: `translateY(${(1 - cardText(6)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 132, letterSpacing: '0.12em', color: C.gold }}>WALL DECORES</div>
				<div style={{ opacity: cardText(16), transform: `translateY(${(1 - cardText(16)) * 22}px)`, fontFamily: SANS, fontWeight: 500, fontSize: 36, letterSpacing: '0.42em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
				<div style={{ width: 160 * cardText(24), height: 3, background: C.orange, margin: '40px auto 36px' }} />
				<div style={{ opacity: cardText(32), fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.08em', color: C.cream }}>walldecores.com · @wall_decores_artisan · 9037790012</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
