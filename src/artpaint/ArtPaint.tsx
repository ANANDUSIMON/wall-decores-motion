// "Repainted from code": a reference artwork repainted stroke by stroke by paintscript 0.3.0 (Apache-2.0),
// coarse → fine with thinner and thinner brushes (scripts/artpaint/painter.mjs), then lit with a moving point light.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Relief } from '../Relief';
import { SANS, SERIF } from '../vox2/fonts';

export const AP_W = 1080;
export const AP_H = 1920;
export const AP_FPS = 30;
export const AP_FRAMES = 720; // 24 s
const MANIFEST = { NF: 89, strokes: 182375, steps: [0, 549, 1098, 1646, 2194, 2742, 3290, 3993, 4659, 5307, 5899, 6521, 7123, 7705, 8274, 9675, 10996, 12266, 13497, 14726, 15907, 17080, 18288, 19473, 20626, 21823, 22980, 24062, 25188, 27944, 30495, 33040, 35611, 38128, 40654, 43203, 45769, 48222, 50718, 53126, 55585, 58018, 60489, 62976, 65426, 67797, 70227, 72621, 75024, 77353, 79775, 82253, 84772, 87792, 90689, 93569, 96438, 99274, 101996, 104659, 107375, 110095, 112789, 115451, 118196, 120975, 123678, 126344, 129035, 131748, 134455, 137161, 139871, 142557, 145220, 147932, 150616, 153348, 156024, 158677, 161363, 164012, 166686, 169274, 171843, 174440, 177070, 179746, 182375] as number[] }; // strokes at each baked frame
const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', ink: '#17120d' };
const BOX = { y: 150, w: 1080, h: 1620 }; // painting window inside the 9:16 frame
const pad = (n: number) => String(n).padStart(3, '0');
const E = Easing.bezier(0.22, 1, 0.36, 1);
const seg = (f: number, a: number, b: number, ease = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const T = { start: 24, painted: 500, zoom0: 330, zoom1: 440, back0: 500, back1: 540, relief0: 504, relief1: 534, sweep0: 540, sweep1: 650, card0: 640 };
const FOCUS = { x: 0.56 * 1080, y: 0.27 * 1620 }; // the big rose, top right of centre

export const ArtPaint: React.FC = () => {
	const f = useCurrentFrame();
	const prog = seg(f, T.start, T.painted, Easing.bezier(0.25, 0.1, 0.55, 1));
	const fi = prog * (MANIFEST.NF - 1);
	const i0 = Math.min(MANIFEST.NF - 1, Math.floor(fi));
	const i1 = Math.min(MANIFEST.NF - 1, i0 + 1);
	const mix = fi - i0;
	// camera: wide while the big shapes go in, then push into the big rose to watch the thin strokes, then pull back
	const zin = seg(f, T.zoom0, T.zoom1, Easing.bezier(0.5, 0, 0.2, 1));
	const zout = seg(f, T.back0, T.back1, Easing.bezier(0.5, 0, 0.2, 1));
	const k = zin * (1 - zout);
	const s = 1 + 1.35 * k;
	const tx = (540 - FOCUS.x) * k, ty = (810 - FOCUS.y) * k;
	const strokes = Math.round(interpolate(fi, MANIFEST.steps.map((_, i) => i), MANIFEST.steps));
	const reliefOp = seg(f, T.relief0, T.relief1, Easing.inOut(Easing.ease));
	const lowZ = seg(f, T.relief1, T.sweep0 + 20);
	const sw = seg(f, T.sweep0, T.sweep1, Easing.bezier(0.45, 0, 0.55, 1));
	const torch = {
		x: f < T.sweep0 ? interpolate(lowZ, [0, 1], [512, -300]) : interpolate(sw, [0, 1], [-300, 1400]),
		y: interpolate(lowZ, [0, 1], [-200, 420]),
		z: interpolate(lowZ, [0, 1], [1800, 360]),
	};
	const topOp = seg(f, 6, 26);
	const cap1 = seg(f, T.start + 10, T.start + 34) * (1 - seg(f, T.zoom0 - 20, T.zoom0));
	const cap2 = seg(f, T.zoom0 + 10, T.zoom0 + 34) * (1 - seg(f, T.back0, T.back0 + 14));
	const cap3 = seg(f, T.relief1 + 4, T.relief1 + 26) * (1 - seg(f, T.card0, T.card0 + 14));
	const card = seg(f, T.card0, T.card0 + 36);
	const ct = (a: number) => seg(f, T.card0 + a, T.card0 + a + 26);
	const widthNow = fi < 7 ? '24' : fi < 15 ? '12' : fi < 29 ? '6' : fi < 53 ? '3.2' : '1.8';
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			<div style={{ position: 'absolute', left: 0, top: BOX.y, width: BOX.w, height: BOX.h, overflow: 'hidden', background: '#d9a85a' }}>
				<div style={{ position: 'absolute', inset: 0, transform: `translate(${tx}px, ${ty}px) scale(${s})`, transformOrigin: `${FOCUS.x}px ${FOCUS.y}px` }}>
					<Img src={staticFile(`artpaint/c${pad(i0)}.jpg`)} style={{ position: 'absolute', inset: 0, width: BOX.w, height: BOX.h }} />
					{mix > 0.001 && i1 !== i0 && <Img src={staticFile(`artpaint/c${pad(i1)}.jpg`)} style={{ position: 'absolute', inset: 0, width: BOX.w, height: BOX.h, opacity: mix }} />}
					<div style={{ position: 'absolute', inset: 0, opacity: reliefOp }}>
						<Relief id="ap" color={`artpaint/c${pad(MANIFEST.NF - 1)}.jpg`} height="artpaint/h.png" w={1024} h={1536} torch={torch} relief={2.6} ambient={0.5} gain={1.75} warm="#fff1dc" spec={0.45}
							style={{ transform: `scale(${BOX.w / 1024})` }} />
					</div>
				</div>
			</div>
			{/* top band */}
			<div style={{ position: 'absolute', left: 60, right: 60, top: 38, height: 90, opacity: topOp, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: SANS, fontWeight: 600, color: C.cream }}>
				<div>
					<div style={{ fontSize: 22, letterSpacing: '0.34em', color: C.gold }}>REPAINTED FROM CODE</div>
					<div style={{ fontSize: 40, letterSpacing: '0.05em', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{String(strokes).padStart(5, '0')} <span style={{ opacity: 0.55, fontSize: 26 }}>/ {MANIFEST.strokes} strokes</span></div>
				</div>
				<div style={{ textAlign: 'right', fontSize: 22, letterSpacing: '0.2em', color: C.gold }}>BRUSH<div style={{ fontSize: 40, color: C.cream, letterSpacing: '0.04em', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{widthNow} px</div></div>
			</div>
			{/* bottom captions */}
			<div style={{ position: 'absolute', left: 60, right: 60, top: 1790, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 42, color: C.cream, lineHeight: 1.2 }}>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: cap1 }}>Big shapes first. Then thinner, and thinner.</div>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: cap2 }}>Every stroke follows the artwork’s own contours.</div>
				<div style={{ position: 'absolute', left: 0, right: 0, opacity: cap3 }}>Thick paint. Every ridge catches the light.</div>
			</div>
			<AbsoluteFill style={{ background: `rgba(23,18,13,${0.82 * card})` }} />
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
				<div style={{ opacity: ct(6), transform: `translateY(${(1 - ct(6)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 92, letterSpacing: "0.08em", color: C.gold }}>WALL DECORES</div>
				<div style={{ opacity: ct(16), transform: `translateY(${(1 - ct(16)) * 22}px)`, fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.4em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
				<div style={{ width: 150 * ct(24), height: 3, background: C.orange, margin: '40px auto 34px' }} />
				<div style={{ opacity: ct(32), fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: '0.06em', color: C.cream, lineHeight: 1.7 }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
