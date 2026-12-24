// VOX-08 "5 resort secrets you can copy at home" — paper-collage Vox style, 1080x1920.
// Everything sits on one paper board: photos are prints with white borders and tape, words are cut paper scraps,
// marker circles and arrows are drawn on. Motion is stop-motion: pieces slap down and settle, held on twos.
// Rooms: resort set from F:\instagram post\hotels (AI interiors with the art already hung).
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame } from 'remotion';
import { WordStagger } from '../components/onda/word-stagger/WordStagger';
import { wordStaggerSchema } from '../components/onda/word-stagger/schema';
import { GrainOverlay } from '../components/onda/grain-overlay/GrainOverlay';
import { grainOverlaySchema } from '../components/onda/grain-overlay/schema';
import { SANS, SERIF } from '../vox2/fonts';
import { TL } from './timeline';

export const VR_W = 1080;
export const VR_H = 1920;
export const VR_FPS = 30;
export const VR_FRAMES = Math.round(TL.total * VR_FPS);

const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d', red: '#c8321e', paper: '#efe6d4', tape: 'rgba(236,224,190,0.78)' };
const E = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (f: number, a: number, b: number, ease: (t: number) => number = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
const s2f = (s: number) => Math.round(s * VR_FPS);
const L = (id: string) => TL.lines[id];
const A = (id: string) => s2f(L(id).at);
const B = (id: string, i: number) => s2f(L(id).beats[Math.min(i, L(id).beats.length - 1)]);
const LEAD = 3;
const twos = (f: number) => f - (f % 2);
const PH = 933 / 1400; // photo aspect (h/w)

// jagged "torn" polygon for clip-path, deterministic per seed
const torn = (seed: string, amp = 1.4, n = 26) => {
	const pts: string[] = [];
	for (let i = 0; i <= n; i++) pts.push(`${(i / n) * 100}% ${random(seed + 't' + i) * amp}%`);
	for (let i = 0; i <= n; i++) pts.push(`${100 - random(seed + 'r' + i) * amp * 0.6}% ${(i / n) * 100}%`);
	for (let i = n; i >= 0; i--) pts.push(`${(i / n) * 100}% ${100 - random(seed + 'b' + i) * amp}%`);
	for (let i = n; i >= 0; i--) pts.push(`${random(seed + 'l' + i) * amp * 0.6}% ${(i / n) * 100}%`);
	return `polygon(${pts.join(',')})`;
};

// slap-down: lands slightly big and turned, settles in ~6 frames, holds dead still
const slap = (f: number, at: number) => {
	const t = twos(f) - at;
	if (t < 0) return null;
	const sp = spring({ frame: t, fps: VR_FPS, config: { damping: 12, stiffness: 210, mass: 0.55 } });
	return { s: 1.14 - 0.14 * sp, r: 5 * (1 - sp), o: clamp(t / 2) };
};

const Tape: React.FC<{ x: number; y: number; w?: number; rot?: number; seed: string }> = ({ x, y, w = 150, rot = -8, seed }) => (
	<div style={{ position: 'absolute', left: x - w / 2, top: y - 22, width: w, height: 44, background: C.tape, transform: `rotate(${rot}deg)`, clipPath: torn(seed, 9, 8), boxShadow: '0 2px 4px rgba(0,0,0,0.08)' }} />
);

// a photo print on the board. Overlay children use the photo's own pixel space (w x w*PH).
const Print: React.FC<{ src: string; x: number; y: number; w: number; rot?: number; at: number; f: number; out?: number; seed: string; zoom?: { s: number; fx: number; fy: number }; children?: React.ReactNode }> = ({ src, x, y, w, rot = 0, at, f, out, seed, zoom, children }) => {
	const k = slap(f, at);
	if (!k || (out !== undefined && f >= out)) return null;
	const h = w * PH, b = 16;
	const z = zoom ?? { s: 1, fx: 0.5, fy: 0.5 };
	return (
		<div style={{ position: 'absolute', left: x - w / 2 - b, top: y - h / 2 - b, width: w + 2 * b, height: h + 2 * b, transform: `rotate(${rot + k.r}deg) scale(${k.s})`, opacity: k.o, filter: 'drop-shadow(0 18px 22px rgba(40,25,10,0.35))' }}>
			<div style={{ position: 'absolute', inset: 0, background: '#fbf7ef', clipPath: torn(seed, 0.9) }} />
			<div style={{ position: 'absolute', left: b, top: b, width: w, height: h, overflow: 'hidden' }}>
				<div style={{ position: 'absolute', inset: 0, transform: `scale(${z.s})`, transformOrigin: `${z.fx * 100}% ${z.fy * 100}%` }}>
					<Img src={staticFile(`voxresort/${src}.jpg`)} style={{ width: w, height: h, display: 'block', filter: 'saturate(1.05) contrast(1.04)' }} />
					{children}
				</div>
			</div>
			<Tape x={w * 0.18} y={2} seed={seed + 'a'} rot={-11} />
			<Tape x={w * 0.84 + 2 * b} y={h + 2 * b - 4} seed={seed + 'b'} rot={-9} />
		</div>
	);
};

// a cut-paper word scrap
const Scrap: React.FC<{ text: string; x: number; y: number; at: number; f: number; bg?: string; fg?: string; size?: number; rot?: number; font?: string; italic?: boolean; out?: number; seed?: string }> = ({ text, x, y, at, f, bg = '#fbf7ef', fg = C.ink, size = 92, rot = 0, font = SERIF, italic, out, seed }) => {
	const k = slap(f, at);
	if (!k || (out !== undefined && f >= out)) return null;
	return (
		<div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot + k.r * 0.6}deg) scale(${k.s})`, opacity: k.o, filter: 'drop-shadow(0 8px 10px rgba(40,25,10,0.3))' }}>
			<div style={{ background: bg, padding: `${size * 0.12}px ${size * 0.3}px ${size * 0.08}px`, clipPath: torn(seed ?? text, 4, 14), fontFamily: font, fontWeight: 800, fontStyle: italic ? 'italic' : 'normal', fontSize: size, lineHeight: 1.05, color: fg, whiteSpace: 'nowrap' }}>{text}</div>
		</div>
	);
};

// marker shapes, drawn on (stroke-dashoffset), slightly wobbly
const wob = (seed: string, i: number, a: number) => (random(seed + i) - 0.5) * a;
const MarkerCircle: React.FC<{ cx: number; cy: number; rx: number; ry: number; at: number; f: number; color?: string; out?: number; seed?: string; width?: number }> = ({ cx, cy, rx, ry, at, f, color = C.red, out, seed = 'mc', width = 9 }) => {
	if (f < at || (out !== undefined && f >= out)) return null;
	const n = 40, pts: string[] = [];
	for (let i = 0; i <= n + 4; i++) {
		const t = (i / n) * Math.PI * 2 - 0.6;
		const r = 1 + wob(seed, i % 7, 0.06) + i * 0.0025;
		pts.push(`${cx + rx * r * Math.cos(t)},${cy + ry * r * Math.sin(t)}`);
	}
	const len = 2 * Math.PI * Math.max(rx, ry) * 1.2;
	const p = seg(f, at, at + 12, Easing.bezier(0.4, 0, 0.6, 1));
	return (
		<svg width={4000} height={4000} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
			<polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} opacity={0.92} />
		</svg>
	);
};
const MarkerX: React.FC<{ x: number; y: number; s: number; at: number; f: number; color?: string }> = ({ x, y, s, at, f, color = C.red }) => {
	if (f < at) return null;
	const p1 = seg(f, at, at + 5, Easing.linear), p2 = seg(f, at + 5, at + 10, Easing.linear);
	const l = s * 2.9;
	return (
		<svg width={4000} height={4000} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
			<line x1={x - s} y1={y - s} x2={x + s} y2={y + s * 1.05} stroke={color} strokeWidth={14} strokeLinecap="round" strokeDasharray={l} strokeDashoffset={l * (1 - p1)} />
			<line x1={x + s * 1.05} y1={y - s} x2={x - s} y2={y + s} stroke={color} strokeWidth={14} strokeLinecap="round" strokeDasharray={l} strokeDashoffset={l * (1 - p2)} />
		</svg>
	);
};
const Arrow: React.FC<{ from: [number, number]; to: [number, number]; at: number; f: number; color?: string; bend?: number; out?: number }> = ({ from, to, at, f, color = C.red, bend = 0.25, out }) => {
	if (f < at || (out !== undefined && f >= out)) return null;
	const [x1, y1] = from, [x2, y2] = to;
	const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
	const p = seg(f, at, at + 10, Easing.linear);
	const len = Math.hypot(x2 - x1, y2 - y1) * 1.3;
	const ang = Math.atan2(y2 - my, x2 - mx);
	const h = 30;
	return (
		<svg width={4000} height={4000} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
			<path d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
			{p > 0.95 && <path d={`M ${x2 - h * Math.cos(ang - 0.5)} ${y2 - h * Math.sin(ang - 0.5)} L ${x2} ${y2} L ${x2 - h * Math.cos(ang + 0.5)} ${y2 - h * Math.sin(ang + 0.5)}`} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />}
		</svg>
	);
};
// yellow measuring tape between two points with tick marks + label
const Measure: React.FC<{ x1: number; y1: number; x2: number; y2: number; at: number; f: number; label: string; color?: string; out?: number }> = ({ x1, y1, x2, y2, at, f, label, color = '#f2c230', out }) => {
	if (f < at || (out !== undefined && f >= out)) return null;
	const p = seg(f, at, at + 16, Easing.bezier(0.3, 0, 0.3, 1));
	const len = Math.hypot(x2 - x1, y2 - y1) * p;
	const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
	const ticks = Math.floor(len / 14);
	return (
		<div style={{ position: 'absolute', left: x1, top: y1, width: 0, height: 0, transform: `rotate(${ang}deg)`, transformOrigin: '0 0' }}>
			<div style={{ position: 'absolute', left: 0, top: -17, width: len, height: 34, background: color, boxShadow: '0 4px 8px rgba(0,0,0,0.3)', borderRadius: 3, overflow: 'hidden' }}>
				{Array.from({ length: ticks }).map((_, i) => <div key={i} style={{ position: 'absolute', left: i * 14, top: 0, width: 2, height: i % 5 === 0 ? 18 : 10, background: 'rgba(23,18,13,0.75)' }} />)}
			</div>
			{p > 0.9 && (
				<div style={{ position: 'absolute', left: len / 2, top: ang > 45 || ang < -45 ? 0 : -24, transform: `translate(-50%,-100%) rotate(${-ang}deg)`, background: C.ink, color: '#fff', fontFamily: SANS, fontWeight: 800, fontSize: 40, padding: '6px 18px', borderRadius: 6, whiteSpace: 'nowrap' }}>{label}</div>
			)}
		</div>
	);
};
// round numbered sticker
const Sticker: React.FC<{ n: string; x: number; y: number; at: number; f: number; bg: string; size?: number; out?: number }> = ({ n, x, y, at, f, bg, size = 150, out }) => {
	const k = slap(f, at);
	if (!k || (out !== undefined && f >= out)) return null;
	return (
		<div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size, background: bg, transform: `rotate(${-8 + k.r * 2}deg) scale(${k.s})`, opacity: k.o, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontWeight: 800, fontSize: size * 0.62, color: C.ink, boxShadow: '0 8px 14px rgba(40,25,10,0.35), inset 0 0 0 6px rgba(255,255,255,0.35)' }}>{n}</div>
	);
};
const Swatch: React.FC<{ x: number; y: number; color: string; label: string; at: number; f: number; rot?: number; star?: boolean }> = ({ x, y, color, label, at, f, rot = 0, star }) => {
	const k = slap(f, at);
	if (!k) return null;
	return (
		<div style={{ position: 'absolute', left: x - 90, top: y - 110, width: 180, height: 220, transform: `rotate(${rot + k.r}deg) scale(${k.s})`, opacity: k.o, background: '#fbf7ef', boxShadow: '0 10px 16px rgba(40,25,10,0.3)' }}>
			<div style={{ position: 'absolute', left: 12, top: 12, width: 156, height: 150, background: color }} />
			<div style={{ position: 'absolute', left: 0, right: 0, top: 172, textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 22, letterSpacing: '0.12em', color: C.ink }}>{label}</div>
			{star && <div style={{ position: 'absolute', right: -22, top: -22, width: 64, height: 64, borderRadius: 64, background: C.orange, color: '#fff', fontFamily: SANS, fontWeight: 800, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(10deg)' }}>NEW</div>}
		</div>
	);
};
const Fact: React.FC<{ text: string; at: number; out: number; y?: number }> = ({ text, at, out, y = 1420 }) => (
	<Sequence from={at} durationInFrames={Math.max(1, out - at)} layout="none">
		<div style={{ position: 'absolute', left: 90, width: 900, top: y, transform: 'translateY(-50%)', background: 'rgba(23,18,13,0.9)', padding: '18px 26px', borderRadius: 6, transformOrigin: 'center', rotate: '-0.6deg' }}>
			<WordStagger {...wordStaggerSchema.parse({ text, delay: 0, duration: 12, stagger: 3, justify: 'center', color: '#fff', fontSize: 38, fontFamily: SANS, fontWeight: 600, lineHeight: 1.25, textWrap: 'balance' })} />
		</div>
	</Sequence>
);

const PW = 960; // standard print width on the board
const PRINT_Y = 980; // standard print centre
const pt = (fx: number, fy: number, w = PW): [number, number] => [fx * w, fy * w * PH]; // photo fraction → photo px

export const VoxResort: React.FC<{ music?: boolean }> = ({ music = false }) => {
	const f = useCurrentFrame();
	const card0 = s2f(L('v13').end) + 10;
	// the board drifts very slowly; each section re-frames with a hard push (Vox cut on the action)
	const drift = 1 + 0.02 * ((f % 150) / 150);
	const sec = (a: string, b: string) => f >= A(a) - 1 && f < A(b) - 1;
	const nx = (id: string) => A(id) - 1;

	let items: React.ReactNode = null;
	if (f < A('v02') - 1) {
		// HOOK: resort photos slap down fast, one on top of the other; a question lands on top
		const pile = [
			{ src: 'lobby2', x: 520, y: 900, r: -6 },
			{ src: 'restaurant', x: 580, y: 1200, r: 5 },
			{ src: 'bedroom', x: 480, y: 1390, r: -3 },
			{ src: 'resto2', x: 560, y: 1040, r: 4 },
			{ src: 'corridor', x: 520, y: 1260, r: -2 },
		];
		items = (
			<>
				{pile.map((p, i) => <Print key={i} src={p.src} x={p.x} y={p.y} w={820} rot={p.r} at={i === 0 ? -8 : i * 6} f={f} seed={'h' + i} />)}
				<Scrap text="WHY DO RESORTS" x={540} y={200} at={-8} f={f} size={86} rot={-2} />
				<Scrap text="FEEL SO" x={420} y={325} at={B('v01', 0) + 14} f={f} size={96} bg={C.ink} fg="#fff" rot={2} />
				<Scrap text="EXPENSIVE?" x={600} y={455} at={B('v01', 0) + 22} f={f} size={120} bg={C.gold} rot={-3} italic />
			</>
		);
	} else if (sec('v02', 'v03')) {
		const lobbyAt = A('v02') - 1, restoAt = B('v02', 1) - LEAD;
		items = (
			<>
				<Print src="lobby" x={540} y={760} w={PW} rot={-2} at={lobbyAt} f={f} seed="m1">
					<MarkerCircle cx={pt(0.52, 0.75)[0]} cy={pt(0.52, 0.75)[1]} rx={430} ry={110} at={lobbyAt + 10} f={f} seed="desk" />
					<MarkerX x={pt(0.52, 0.75)[0]} y={pt(0.52, 0.75)[1]} s={70} at={lobbyAt + 26} f={f} />
				</Print>
				<Print src="resto2" x={560} y={1330} w={760} rot={3} at={restoAt} f={f} seed="m2">
					<MarkerCircle cx={pt(0.79, 0.15, 760)[0]} cy={pt(0.79, 0.15, 760)[1]} rx={56} ry={70} at={restoAt + 8} f={f} seed="ch" />
					<MarkerX x={pt(0.79, 0.15, 760)[0]} y={pt(0.79, 0.15, 760)[1]} s={42} at={restoAt + 20} f={f} />
				</Print>
				<Scrap text="NOT THE MARBLE." x={540} y={250} at={A('v02') - LEAD} f={f} size={84} rot={-2} />
				<Scrap text="NOT THE LIGHTS." x={540} y={1760} at={restoAt} f={f} size={76} bg={C.ink} fg="#fff" rot={2} />
			</>
		);
	} else if (sec('v03', 'v04')) {
		const at = A('v03') - 1;
		items = (
			<>
				<Print src="lobby" x={540} y={840} w={PW} rot={-2} at={at} f={f} seed="w1" zoom={{ s: 1 + 0.25 * seg(f, at, at + 30), fx: 0.5, fy: 0.3 }}>
					<MarkerCircle cx={pt(0.5, 0.29)[0]} cy={pt(0.5, 0.29)[1]} rx={260} ry={170} at={at + 8} f={f} color={C.emerald} seed="wall" />
				</Print>
				<Scrap text="IT'S THE WALLS." x={540} y={260} at={A('v03') - LEAD} f={f} size={100} bg={C.gold} rot={-2} />
				{[0, 1, 2, 3, 4].map((i) => <Sticker key={i} n={String(i + 1)} x={170 + i * 185} y={1450} at={B('v03', 1) - LEAD + i * 4} f={f} size={140} bg={[C.gold, C.cream, C.orange, C.emerald, C.rose][i]} />)}
				<Scrap text="5 SECRETS" x={540} y={1650} at={B('v03', 1) - LEAD} f={f} size={88} bg={C.ink} fg="#fff" rot={1} />
				<Scrap text="YOU CAN COPY AT HOME" x={540} y={1770} at={B('v03', 1) + 10} f={f} size={52} rot={-1} />
			</>
		);
	} else if (sec('v04', 'v06')) {
		// SECRET 1: go big. Resort lobby, then the 2/3 rule measured on a home living room.
		const ruleAt = A('v05') - 1;
		const inRule = f >= ruleAt;
		items = !inRule ? (
			<>
				<Sticker n="1" x={105} y={185} size={120} at={A('v04') - LEAD} f={f} bg={C.gold} />
				<Scrap text="GO BIG." x={600} y={190} at={B('v04', 1) - LEAD} f={f} size={130} rot={-2} />
				<Print src="lobby2" x={540} y={820} w={PW} rot={1.5} at={A('v04') - 1} f={f} seed="b1">
					<MarkerCircle cx={pt(0.5, 0.3)[0]} cy={pt(0.5, 0.3)[1]} rx={230} ry={150} at={B('v04', 1)} f={f} color={C.emerald} seed="big" />
				</Print>
				{/* five small frames, crossed out */}
				{f >= B('v04', 2) - LEAD && (
					<div style={{ position: 'absolute', left: 120, top: 1340, width: 840, height: 300, background: '#fbf7ef', boxShadow: '0 12px 18px rgba(40,25,10,0.3)', transform: 'rotate(-1.5deg)' }}>
						{[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ position: 'absolute', left: 60 + i * 150, top: 80 + (i % 2) * 40, width: 110, height: 90, border: '8px solid #5a3b25', background: '#d8cdb8', opacity: seg(f, B('v04', 2) - LEAD + i * 2, B('v04', 2) + i * 2) }} />)}
						<MarkerX x={420} y={150} s={120} at={B('v04', 2) + 12} f={f} />
					</div>
				)}
				<Scrap text="1 BIG > 5 SMALL" x={540} y={1730} at={B('v04', 2) + 16} f={f} size={70} bg={C.ink} fg="#fff" rot={1} />
			</>
		) : (
			<>
				<Sticker n="1" x={105} y={185} size={120} at={0} f={f} bg={C.gold} />
				<Scrap text="THE ⅔ RULE" x={610} y={190} at={ruleAt} f={f} size={100} bg={C.gold} rot={-2} />
				<Print src="living2" x={540} y={860} w={PW} rot={-1} at={ruleAt} f={f} seed="r1">
					<Measure x1={pt(0.32, 0.1)[0]} y1={pt(0.32, 0.1)[1] - 34} x2={pt(0.68, 0.1)[0]} y2={pt(0.68, 0.1)[1] - 34} at={B('v05', 1) - LEAD} f={f} label="ART" />
					<Measure x1={pt(0.23, 0.6)[0]} y1={pt(0.23, 0.6)[1] + 70} x2={pt(0.77, 0.6)[0]} y2={pt(0.77, 0.6)[1] + 70} at={B('v05', 1) + 8} f={f} label="SOFA" color="#9fd3c0" />
				</Print>
				<Scrap text="ART = ⅔ OF THE SOFA" x={540} y={1420} at={B('v05', 1) + 26} f={f} size={66} bg={C.ink} fg="#fff" rot={1} />
				<Fact text="Works for beds, consoles and reception desks too" at={B('v05', 1) + 40} out={nx('v06')} y={1620} />
			</>
		);
	} else if (sec('v06', 'v08')) {
		// SECRET 2: hang low — centre 57 in from the floor
		const at = A('v06') - 1;
		const [cxp, cyp] = pt(0.48, 0.32), [, floorP] = pt(0.48, 0.97);
		items = (
			<>
				<Sticker n="2" x={105} y={185} size={120} at={A('v06') - LEAD} f={f} bg={C.cream} />
				<Scrap text="HANG IT LOWER" x={610} y={190} at={B('v06', 1) - LEAD} f={f} size={84} rot={-2} />
				<Print src="corridor" x={540} y={900} w={PW} rot={1} at={at} f={f} seed="c1">
					<Measure x1={cxp + 260} y1={floorP} x2={cxp + 260} y2={cyp} at={B('v06', 2) - LEAD} f={f} label="57 IN" />
					{f >= B('v06', 2) + 8 && <div style={{ position: 'absolute', left: cxp - 30, top: cyp - 30, width: 60, height: 60, borderRadius: 60, border: `8px solid ${C.red}` }} />}
					<Arrow from={[cxp + 220, cyp]} to={[cxp + 44, cyp]} at={B('v06', 2) + 10} f={f} />
				</Print>
				<Scrap text="EYE LEVEL" x={540} y={1450} at={A('v07') - LEAD} f={f} size={110} bg={C.gold} rot={2} italic />
				<Fact text="Measured to the centre of the art, the gallery standard" at={A('v07') + 6} out={nx('v08')} y={1640} />
			</>
		);
	} else if (sec('v08', 'v10')) {
		// SECRET 3: tell a local story — Theyyam in a Kerala resort restaurant; then home
		const homeAt = A('v09') - 1;
		const z = seg(f, B('v08', 2) - LEAD, B('v08', 2) + 30);
		items = f < homeAt ? (
			<>
				<Sticker n="3" x={105} y={185} size={120} at={A('v08') - LEAD} f={f} bg={C.orange} />
				<Scrap text="TELL A LOCAL STORY" x={610} y={190} at={B('v08', 1) - LEAD} f={f} size={70} rot={-2} />
				<Print src="restaurant" x={540} y={800} w={PW} rot={-1.5} at={A('v08') - 1} f={f} seed="t1" zoom={{ s: 1 + 0.7 * z, fx: 0.5, fy: 0.25 }} />
				<Print src="theyyam" x={600} y={1380} w={560} rot={5} at={B('v08', 2) - LEAD} f={f} seed="t2" />
				<Scrap text="THEYYAM · KERALA" x={420} y={1720} at={B('v08', 2) + 6} f={f} size={56} bg={C.ink} fg="#fff" rot={-2} />
			</>
		) : (
			<>
				<Sticker n="3" x={105} y={185} size={120} at={0} f={f} bg={C.orange} />
				<Scrap text="AT HOME:" x={580} y={190} at={homeAt} f={f} size={96} bg={C.gold} rot={-2} />
				<Print src="living" x={540} y={850} w={PW} rot={1} at={homeAt} f={f} seed="t3">
					<MarkerCircle cx={pt(0.5, 0.24)[0]} cy={pt(0.5, 0.24)[1]} rx={230} ry={150} at={homeAt + 12} f={f} color={C.emerald} seed="home" />
				</Print>
				<Scrap text="ART THAT MEANS" x={540} y={1430} at={homeAt + 16} f={f} size={76} rot={1} />
				<Scrap text="SOMETHING TO YOU" x={540} y={1550} at={homeAt + 24} f={f} size={76} bg={C.ink} fg="#fff" rot={-1} />
			</>
		);
	} else if (sec('v10', 'v11')) {
		// SECRET 4: two colours from the room + one new
		const at = A('v10') - 1, sw = B('v10', 2) - LEAD;
		items = (
			<>
				<Sticker n="4" x={105} y={185} size={120} at={A('v10') - LEAD} f={f} bg={C.emerald} />
				<Scrap text="REPEAT THE COLOURS" x={610} y={190} at={B('v10', 1) - LEAD} f={f} size={68} rot={-2} />
				<Print src="resto2" x={540} y={760} w={PW} rot={-1} at={at} f={f} seed="k1">
					<MarkerCircle cx={pt(0.45, 0.63)[0]} cy={pt(0.45, 0.63)[1]} rx={330} ry={44} at={sw} f={f} color={C.emerald} seed="banq" width={7} />
					<MarkerCircle cx={pt(0.33, 0.74)[0]} cy={pt(0.33, 0.74)[1]} rx={110} ry={30} at={sw + 8} f={f} color={C.gold} seed="walnut" width={7} />
				</Print>
				<Swatch x={230} y={1350} color="#6f7d5c" label="SAGE (ROOM)" at={sw} f={f} rot={-5} />
				<Swatch x={540} y={1370} color="#5a3b25" label="WALNUT (ROOM)" at={sw + 8} f={f} rot={2} />
				<Swatch x={850} y={1350} color="#b5552e" label="RUST (NEW)" at={sw + 22} f={f} rot={6} star />
				<Scrap text="2 SHARED + 1 NEW" x={540} y={1660} at={sw + 30} f={f} size={70} bg={C.ink} fg="#fff" rot={1} />
			</>
		);
	} else if (sec('v11', 'v12')) {
		// SECRET 5: light it — a warm cone sweeps on over the lobby painting
		const at = A('v11') - 1;
		const on = seg(f, B('v11', 1) - 4, B('v11', 1) + 16);
		items = (
			<>
				<Sticker n="5" x={105} y={185} size={120} at={A('v11') - LEAD} f={f} bg={C.rose} />
				<Scrap text="LIGHT IT." x={600} y={190} at={B('v11', 1) - LEAD} f={f} size={130} rot={-2} />
				<Print src="lobby" x={540} y={860} w={PW} rot={1} at={at} f={f} seed="l1" zoom={{ s: 1.25, fx: 0.5, fy: 0.25 }}>
					<div style={{ position: 'absolute', inset: 0, background: `rgba(10,6,3,${0.45 * (1 - on)})` }} />
					<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 34% 40% at 50% 30%, rgba(255,214,150,0.55), rgba(255,214,150,0) 70%)', mixBlendMode: 'screen', opacity: on }} />
				</Print>
				<Scrap text="WARM · 30°" x={540} y={1440} at={B('v11', 2) - LEAD} f={f} size={100} bg={C.gold} rot={2} />
				<Fact text="2700–3000K bulb, aimed at 30° from straight down" at={B('v11', 2) + 8} out={nx('v12')} y={1640} />
			</>
		);
	} else if (f < card0 + 14) {
		// RECAP: five paper strips, then the closing line over the home dining room
		const rows = ['GO BIG', 'HANG LOW', 'TELL A STORY', 'MATCH THE COLOURS', 'LIGHT IT'];
		const bgs = [C.gold, C.cream, C.orange, C.emerald, C.rose];
		const inClose = f >= A('v13') - 1;
		items = !inClose ? (
			<>
				<Scrap text="COPY THE RESORT" x={540} y={230} at={A('v12') - LEAD} f={f} size={84} bg={C.ink} fg="#fff" rot={-1} />
				{rows.map((r, i) => (
					<React.Fragment key={i}>
						<Sticker n={String(i + 1)} x={140} y={480 + i * 230} at={B('v12', i) - LEAD} f={f} bg={bgs[i]} size={120} />
						<Scrap text={r} x={620} y={480 + i * 230} at={B('v12', i) - LEAD + 2} f={f} size={64} rot={i % 2 ? 1.5 : -1.5} />
					</React.Fragment>
				))}
			</>
		) : (
			<>
				<Print src="dining" x={540} y={860} w={PW} rot={-1} at={A('v13') - 1} f={f} seed="d1" />
				<Scrap text="YOUR HOME" x={500} y={230} at={A('v13') - LEAD} f={f} size={110} rot={-2} />
				<Scrap text="CAN FEEL LIKE A RESORT." x={540} y={370} at={A('v13') + 8} f={f} size={64} bg={C.gold} rot={1} />
				<Scrap text="SAVE THIS." x={540} y={1440} at={B('v13', 1) - LEAD} f={f} size={120} bg={C.ink} fg="#fff" rot={-2} />
				<Scrap text="START WITH ONE WALL" x={540} y={1590} at={B('v13', 1) + 8} f={f} size={60} rot={1} />
			</>
		);
	}

	const card = seg(f, card0, card0 + 22);
	const ct = (a: number) => seg(f, card0 + a, card0 + a + 22);
	const SFX = [
		...[0, 6, 12, 18, 24].map((a) => ({ at: a, s: 'tick', v: 0.1 })),
		{ at: A('v02'), s: 'click', v: 0.12 },
		{ at: A('v03') + 8, s: 'pop', v: 0.1 },
		{ at: A('v04'), s: 'pop', v: 0.12 },
		{ at: A('v06'), s: 'pop', v: 0.12 },
		{ at: A('v08'), s: 'pop', v: 0.12 },
		{ at: A('v10'), s: 'pop', v: 0.12 },
		{ at: A('v11'), s: 'pop', v: 0.12 },
		{ at: A('v13') - 30, s: 'riser', v: 0.08 },
		{ at: card0, s: 'click', v: 0.12 },
	];
	return (
		<AbsoluteFill style={{ overflow: 'hidden', background: C.paper }}>
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${drift})`, transformOrigin: '50% 45%' }}>
				<Img src={staticFile('voxresort/paper.jpg')} style={{ position: 'absolute', inset: 0, width: VR_W, height: VR_H }} />
				<div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(23,18,13,0.07) 1.2px, transparent 1.4px)', backgroundSize: '9px 9px' }} />
				{items}
			</div>
			<AbsoluteFill style={{ background: `rgba(23,18,13,${0.97 * card})` }} />
			{card > 0 && (
				<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
					<div style={{ opacity: ct(2), transform: `translateY(${(1 - ct(2)) * 26}px)`, fontFamily: SERIF, fontWeight: 600, fontSize: 92, letterSpacing: '0.08em', color: C.gold }}>WALL DECORES</div>
					<div style={{ opacity: ct(10), fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: '0.4em', color: C.cream, marginTop: 10 }}>ARTISAN · COLLECTIVES</div>
					<div style={{ width: 150 * ct(16), height: 3, background: C.orange, margin: '40px auto 34px' }} />
					<div style={{ opacity: ct(22), fontFamily: SANS, fontWeight: 500, fontSize: 28, letterSpacing: '0.06em', color: C.cream, lineHeight: 1.7 }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
				</AbsoluteFill>
			)}
			<GrainOverlay {...grainOverlaySchema.parse({ opacity: 0.05 })} />
			{TL.voice && <Audio src={staticFile('audio/vox-resort/voice.wav')} />}
			{music && <Audio src={staticFile('voxresort/music.mp3')} volume={(fr) => 0.1 * (1 - seg(fr, VR_FRAMES - 30, VR_FRAMES))} />}
			{SFX.map((c, i) => (
				<Sequence key={i} from={Math.max(0, c.at)} durationInFrames={60}>
					<Audio src={staticFile(`voxlight/sfx/${c.s}.ogg`)} volume={c.v} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
