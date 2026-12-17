// VOX-05 "The Brush" — a painting emerging from the canvas, stroke by stroke, shown with the brush that makes it.
// Close-ups are real paintscript frames (scripts/voxbrush/heroes.mjs): the engine's own brush dragging in prefix steps, 24 px → 1.8 px.
// Vox grammar: kinetic slam type, torn-paper labels, hand arrows, hard cuts on the beat of the action, one idea per shot.
import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { Relief } from '../Relief';
import { HandArrow, TornLabel } from '../vox/VoxKit';
import { SANS, SERIF } from '../vox2/fonts';
import { HERO } from './hero';

export const VB_W = 1080;
export const VB_H = 1920;
export const VB_FPS = 30;
const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d' };
const FRAME = { y: 400, s: 1080 }; // the close-up window (a 270 px region of the artwork at 4x)
const Z = HERO.zoom;
const E = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (f: number, a: number, b: number, ease: (t: number) => number = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const twos = (f: number) => f - (f % 2);
const SUBPX = ' perspective(4000px) rotateY(0.001deg)';
const px = (n: string) => staticFile(`voxbrush/r${n}.jpg`);
type Hero = { pts: readonly (readonly [number, number])[]; col: readonly number[]; frames: readonly string[]; ks: readonly number[] };
type Tier = { w: number; state0: string; chunks: readonly string[]; heroes: readonly Hero[] };
const TIERS = HERO.tiers as unknown as readonly Tier[];
const STROKES = [3290, 8274, 25188, 84772, 182375]; // measured totals after each pass of the full repaint
const TAGS = ['BLOCK IN', 'SHAPES', 'FORMS', 'EDGES', 'DETAIL'];
const TAGBG = [C.orange, C.rose, C.gold, C.sky, C.emerald];
const CAPS = ['A wide brush blocks in the big shapes.', 'Narrower. The shapes start to form.', 'Thinner again. Petals appear.', 'Now the edges sharpen.', 'A hair of paint. Every ridge counts.'];

// ---------- timeline (frames), derived from the baked data so cuts land on the action
const INTRO = 90;
const dHero = (h: Hero) => clamp(Math.round(h.pts.length * 1.6), 26, 48);
const montage = 6; // frames per chunk frame
type Plan = { start: number; len: number; heroAt: number[]; heroDur: number[]; montageAt: number; use: number };
const PLAN: Plan[] = [];
{
	let t = INTRO;
	TIERS.forEach((T, i) => {
		const use = i < 2 ? 2 : 2; // heroes shown per tier
		const heroAt: number[] = [], heroDur: number[] = [];
		let r = 16; // brush enters
		for (let h = 0; h < use; h++) { const d = dHero(T.heroes[h]); heroAt.push(r); heroDur.push(d); r += d + 10; }
		r += 6; const montageAt = r; r += T.chunks.length * montage + 10;
		PLAN.push({ start: t, len: r, heroAt, heroDur, montageAt, use }); t += r;
	});
}
const OUTRO = 190;
const OUT0 = PLAN[PLAN.length - 1].start + PLAN[PLAN.length - 1].len;
export const VB_FRAMES = OUT0 + OUTRO;

// ---------- brush graphic (tip at 0,0; body up-right). tipW = bristle width at the tip in screen px.
const Brush: React.FC<{ x: number; y: number; tipW: number; col: string; angle?: number; lift?: number; wob?: number }> = ({ x, y, tipW, col, angle = 34, lift = 0, wob = 0 }) => {
	const bl = Math.max(70, tipW * 3.2); // bristle length
	const bw = Math.max(16, tipW * 1.15); // belly width
	const fw = bw * 0.82; // ferrule width
	const fl = Math.max(44, tipW * 1.1); // ferrule length
	const hw = fw * 0.7;
	const id = `bg${Math.round(tipW)}`;
	const belly = -bl * 0.62;
	return (
		<div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `rotate(${angle + wob}deg) translateY(${-lift}px)`, transformOrigin: '0 0', filter: 'drop-shadow(10px 18px 14px rgba(0,0,0,0.38))' }}>
			<svg width={1} height={1} style={{ position: 'absolute', overflow: 'visible', left: 0, top: 0 }}>
				<defs>
					<linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="-1" gradientUnits="objectBoundingBox"><stop offset="0" stopColor={col} /><stop offset="0.55" stopColor={col} /><stop offset="1" stopColor="#8a6a42" /></linearGradient>
					<linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d7440" /><stop offset="0.35" stopColor="#f0dcab" /><stop offset="0.6" stopColor="#c8a870" /><stop offset="1" stopColor="#7a6232" /></linearGradient>
					<linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4a1d0e" /><stop offset="0.3" stopColor="#d85a30" /><stop offset="0.55" stopColor="#8a3216" /><stop offset="1" stopColor="#2c1008" /></linearGradient>
				</defs>
				<path d={`M ${-fw / 2} ${-bl - fl} C ${-hw} ${-bl - fl - 500} ${-hw * 1.5} ${-bl - fl - 1000} ${-hw * 1.35} ${-bl - fl - 1300} L ${hw * 1.35} ${-bl - fl - 1300} C ${hw * 1.5} ${-bl - fl - 1000} ${hw} ${-bl - fl - 500} ${fw / 2} ${-bl - fl} Z`} fill={`url(#${id}h)`} />
				<rect x={-fw / 2} y={-bl - fl} width={fw} height={fl} fill={`url(#${id}f)`} />
				<rect x={-fw / 2} y={-bl - fl * 0.55} width={fw} height={Math.max(2, fl * 0.06)} fill="rgba(0,0,0,0.28)" />
				<path d={`M ${-fw / 2} ${-bl} C ${-bw * 0.62} ${belly - bl * 0.1} ${-bw * 0.5} ${belly * 0.4} 0 0 C ${bw * 0.5} ${belly * 0.4} ${bw * 0.62} ${belly - bl * 0.1} ${fw / 2} ${-bl} Z`} fill={`url(#${id}b)`} />
			</svg>
		</div>
	);
};

// ---------- kinetic word: spring slam, then dead still (energy lives in the cut, never in idle wobble)
const Slam: React.FC<{ text: string; at: number; f: number; size: number; color: string; y: number; x?: number; font?: string; weight?: number; ls?: string }> = ({ text, at, f, size, color, y, x = 540, font = SERIF, weight = 700, ls = '0' }) => {
	const t = f - at; if (t < 0) return null;
	const sp = spring({ frame: t, fps: VB_FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
	const sc = 0.6 + 0.4 * sp;
	return <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${sc})${SUBPX}`, opacity: clamp(t / 2), fontFamily: font, fontWeight: weight, fontSize: size, color, whiteSpace: 'nowrap', letterSpacing: ls, textShadow: '0 4px 24px rgba(0,0,0,0.35)' }}>{text}</div>;
};

const heroTip = (h: Hero, u: number) => { // point on the polyline at fractional index u (0..N-1), in screen px of the close-up frame
	const i = Math.min(h.pts.length - 2, Math.max(0, Math.floor(u))); const a = h.pts[i], b = h.pts[Math.min(h.pts.length - 1, i + 1)]; const t = u - i;
	const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
	return { x: (x - HERO.region.x) * Z, y: (y - HERO.region.y) * Z + FRAME.y };
};
const heroRGB = (h: Hero) => `rgb(${Math.round(h.col[0] * 255)},${Math.round(h.col[1] * 255)},${Math.round(h.col[2] * 255)})`;

export const VoxBrush: React.FC = () => {
	const f = useCurrentFrame();
	const ff = twos(f); // on-twos for the stepped, hand-made feel of the paint arriving
	// ---------------- which tier are we in
	let ti = -1; for (let i = 0; i < PLAN.length; i++) if (f >= PLAN[i].start && f < PLAN[i].start + PLAN[i].len) ti = i;
	const inOutro = f >= OUT0;
	let img = px(TIERS[0].state0); let brush: React.ReactNode = null; let tipTarget: { x: number; y: number } | null = null;
	let counter = 0; let dim = 0; let camS = 1;
	if (f < INTRO) {
		// intro: the finished rose, then the blank canvas it starts from
		const a = f < 54;
		img = px(a ? HERO.final : TIERS[0].state0);
		camS = a ? 1 + 0.07 * seg(f, 0, 54, Easing.linear) : 1 + 0.03 * seg(f, 54, INTRO, Easing.linear);
	} else if (ti >= 0) {
		const P = PLAN[ti], T = TIERS[ti]; const lf = f - P.start; const lff = ff - P.start;
		img = px(T.state0); let base = T.state0;
		const tipW = T.w * Z; let col = '#8a2f1a'; let active = false; let tp = { x: 1350, y: 250 }; let lift = 0;
		for (let h = 0; h < P.use; h++) {
			const H = T.heroes[h]; const a = P.heroAt[h], d = P.heroDur[h];
			if (lf >= a - 14 && lf < a + d + 12) {
				col = heroRGB(H);
				const N = H.pts.length;
				const start = heroTip(H, 0);
				if (lf < a) { const k = seg(lf, a - 14, a); tp = { x: interpolate(k, [0, 1], [start.x + 520, start.x]), y: interpolate(k, [0, 1], [start.y - 380, start.y]) }; lift = 60 * (1 - k); }
				else if (lf <= a + d) { const u = seg(lf, a, a + d, Easing.bezier(0.45, 0.05, 0.55, 0.95)) * (N - 1); tp = heroTip(H, u); active = true; for (let j = 0; j < H.frames.length; j++) if (u >= H.ks[j] - 1) img = px(H.frames[j]); }
				else { const end = heroTip(H, N - 1); const k = seg(lf, a + d, a + d + 12, Easing.bezier(0.5, 0, 0.9, 0.4)); tp = { x: end.x + 560 * k, y: end.y - 400 * k }; lift = 80 * k; img = px(H.frames[H.frames.length - 1]); }
			}
			if (lf >= a + d + 12) { base = H.frames[H.frames.length - 1]; img = px(base); }
		}
		if (lf >= P.montageAt) { const mi = Math.min(T.chunks.length - 1, Math.floor((lf - P.montageAt) / montage)); img = px(T.chunks[mi]); }
		const showBrush = lf < P.montageAt - 2 && lf >= P.heroAt[0] - 14;
		if (showBrush) brush = <Brush x={tp.x} y={tp.y} tipW={tipW} col={col} lift={lift} wob={active ? Math.sin(f * 0.9) * 1.1 : 0} />;
		tipTarget = tp;
		const prev = ti === 0 ? 0 : STROKES[ti - 1];
		counter = Math.round(interpolate(seg(lf, P.montageAt, P.len - 8, Easing.bezier(0.3, 0.1, 0.4, 1)), [0, 1], [prev, STROKES[ti]]));
		if (lf < P.montageAt) counter = Math.round(prev + (STROKES[ti] - prev) * 0.0);
		camS = 1 + 0.025 * seg(lf, 0, P.len, Easing.linear);
	}
	// ---------------- outro assets
	const o = f - OUT0;
	const BOX = { y: 150, w: 1080, h: 1620 };
	const FOCUS = { x: 0.56 * 1080, y: 0.27 * 1620 };
	const zk = seg(o, 0, 46, Easing.bezier(0.55, 0, 0.1, 1));
	const zs = 3.8 - 2.8 * zk;
	const zt = { x: (540 - FOCUS.x) * (1 - zk), y: (810 - FOCUS.y) * (1 - zk) };
	const reliefOp = seg(o, 40, 62, Easing.inOut(Easing.ease));
	const lowZ = seg(o, 62, 84); const sw = seg(o, 84, 150, Easing.bezier(0.45, 0, 0.55, 1));
	const torch = { x: o < 84 ? interpolate(lowZ, [0, 1], [512, -300]) : interpolate(sw, [0, 1], [-300, 1400]), y: interpolate(lowZ, [0, 1], [-200, 420]), z: interpolate(lowZ, [0, 1], [1800, 360]) };
	const card = seg(o, 128, 164); const ct = (a: number) => seg(o, 128 + a, 128 + a + 26);
	const frameOp = inOutro ? 0 : 1;
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			{/* close-up window */}
			<div style={{ position: 'absolute', left: 0, top: FRAME.y, width: FRAME.s, height: FRAME.s, overflow: 'hidden', opacity: frameOp, background: '#d9a85a' }}>
				<Img src={img} style={{ position: 'absolute', inset: 0, width: FRAME.s, height: FRAME.s, transform: `scale(${camS})`, transformOrigin: '50% 50%' }} />
			</div>
			{/* the brush lives over the window but may overhang it (soft shadow) */}
			{!inOutro && <div style={{ position: 'absolute', inset: 0, clipPath: `inset(${FRAME.y - 60}px 0 ${1920 - FRAME.y - FRAME.s - 60}px 0)` }}>{brush}</div>}

			{/* intro type */}
			{f < INTRO && (<>
				{f < 54 && <><Slam text="HOW DOES" at={2} f={f} size={120} color={C.cream} y={130} /><Slam text="A BRUSH" at={12} f={f} size={150} color={C.gold} y={260} /></>}
				{f < 54 && <Slam text="MAKE THIS?" at={24} f={f} size={104} color={C.cream} y={1590} />}
				{f >= 54 && <><Slam text="IT STARTS" at={54} f={f} size={130} color={C.cream} y={170} /><Slam text="BLANK." at={62} f={f} size={190} color={C.orange} y={330} /></>}
				{f >= 54 && <div style={{ position: 'absolute', left: 0, right: 0, top: 1560, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 44, color: C.cream, opacity: seg(f, 66, 80) }}>One stroke at a time. No sketch. No stencil.</div>}
			</>)}

			{/* per-tier type */}
			{ti >= 0 && !inOutro && (() => {
				const P = PLAN[ti]; const lf = f - P.start; const T = TIERS[ti];
				const wLabel = T.w % 1 === 0 ? String(T.w) : T.w.toFixed(1);
				const capOp = seg(lf, 10, 26) * (1 - seg(lf, P.len - 10, P.len));
				const tp = tipTarget;
				return (<>
					<Slam text={`${wLabel} px`} at={P.start} f={f} size={T.w >= 12 ? 190 : 170} color={C.gold} y={170} font={SERIF} />
					<TornLabel x={560} y={282} w={330} h={76} p={seg(lf, 6, 14, Easing.linear) >= 1 ? 1 : seg(lf, 6, 14, Easing.linear) > 0.5 ? 0.6 : 0.2} bg={TAGBG[ti]} rot={-3}>
						<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 36, letterSpacing: '0.2em', color: C.ink }}>{TAGS[ti]}</span>
					</TornLabel>
					{tp && lf > 14 && lf < 44 && <HandArrow from={{ x: 760, y: 360 }} to={{ x: Math.min(980, Math.max(120, tp.x + 20)), y: Math.max(FRAME.y + 40, tp.y - 130) }} bend={0.3} p={seg(lf, 18, 36, Easing.linear)} color={C.cream} width={5} />}
					<div style={{ position: 'absolute', left: 60, right: 60, top: 1556, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 46, color: C.cream, opacity: capOp, lineHeight: 1.25 }}>{CAPS[ti]}</div>
					<div style={{ position: 'absolute', left: 60, right: 60, top: 1700, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: SANS, fontWeight: 600, color: C.cream, opacity: seg(lf, 6, 20) }}>
						<div style={{ fontSize: 24, letterSpacing: '0.34em', color: C.gold }}>STROKES</div>
						<div style={{ fontSize: 78, letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums' }}>{counter.toLocaleString('en-US')}</div>
					</div>
					<div style={{ position: 'absolute', left: 60, right: 60, top: 1812, height: 6, background: 'rgba(232,223,208,0.18)' }}><div style={{ width: `${(counter / 182375) * 100}%`, height: 6, background: C.gold }} /></div>
				</>);
			})()}

			{/* outro: pull back to the whole painting, then light it */}
			{inOutro && (
				<>
					<div style={{ position: 'absolute', left: 0, top: BOX.y, width: BOX.w, height: BOX.h, overflow: 'hidden', background: '#d9a85a' }}>
						<div style={{ position: 'absolute', inset: 0, transform: `translate(${zt.x}px, ${zt.y}px) scale(${zs})`, transformOrigin: `${FOCUS.x}px ${FOCUS.y}px` }}>
							<Img src={staticFile('artpaint/c088.jpg')} style={{ position: 'absolute', inset: 0, width: BOX.w, height: BOX.h }} />
							<div style={{ position: 'absolute', inset: 0, opacity: reliefOp }}>
								<Relief id="vb" color="artpaint/c088.jpg" height="artpaint/h.png" w={1024} h={1536} torch={torch} relief={2.6} ambient={0.5} gain={1.75} warm="#fff1dc" spec={0.45} style={{ transform: `scale(${BOX.w / 1024})` }} />
							</div>
						</div>
					</div>
					<Slam text="182,375 strokes." at={OUT0 + 30} f={f} size={86} color={C.cream} y={92} />
					<div style={{ position: 'absolute', left: 60, right: 60, top: 1810, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 42, color: C.cream, opacity: seg(o, 70, 90) * (1 - seg(o, 124, 136)) }}>Thick paint. Every ridge catches the light.</div>
					<AbsoluteFill style={{ background: `rgba(23,18,13,${0.86 * card})` }} />
					<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
						<div style={{ opacity: ct(4), transform: `translateY(${(1 - ct(4)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 92, letterSpacing: '0.08em', color: C.gold }}>WALL DECORES</div>
						<div style={{ opacity: ct(14), transform: `translateY(${(1 - ct(14)) * 22}px)`, fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.4em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
						<div style={{ width: 150 * ct(22), height: 3, background: C.orange, margin: '40px auto 34px' }} />
						<div style={{ opacity: ct(30), fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: '0.06em', color: C.cream, lineHeight: 1.7 }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
					</AbsoluteFill>
				</>
			)}
		</AbsoluteFill>
	);
};
