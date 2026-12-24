// VOX-09 "If your paintings could talk" — 50 s, 1080x1920. Comedy + four hanging rules.
// Styles on purpose: 3D cartoon rooms / dollhouse / blueprint / torch-lit night / side cutaway / floor-plan crane shot,
// joined by bristle paint wipes. One LuxTTS voice, tuned by code into five characters (scripts/voxtalk/tune.py).
import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SANS, SERIF } from '../vox2/fonts';
import { PaintWipe, Stroke } from './brush';
import { Art, Dining, Hall, Living, Roof, ROOM, Spot, SunRoom, u, type V3 } from './house';
import { TL } from './timeline';

export const VT_W = 1080, VT_H = 1920, VT_FPS = 30, VT_FRAMES = Math.round(TL.total * 30);
const C = { gold: '#c8a870', emerald: '#1d9e75', orange: '#d85a30', cream: '#e8dfd0', rose: '#d4537e', sky: '#378add', ink: '#17120d' };
const E = Easing.bezier(0.22, 1, 0.36, 1), IO = Easing.bezier(0.6, 0, 0.3, 1), LIN = Easing.linear;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (f: number, a: number, b: number, e: (t: number) => number = E) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e });
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const fr = (s: number) => Math.round(s * VT_FPS);
const A = (id: string) => fr(TL.lines[id].at), Z = (id: string) => fr(TL.lines[id].end);
const W = (id: string, i: number) => fr(TL.lines[id].wt[Math.min(i, TL.lines[id].wt.length - 1)]);
const env = (f: number) => TL.env[cl(Math.round(f), 0, TL.env.length - 1)] ?? 0;
const pop = (f: number, at: number, d = 11, s = 170) => (f < at ? 0 : spring({ frame: f - at, fps: 30, config: { damping: d, stiffness: s, mass: 0.6 } }));
const ORDER = ['e1', 'n1', 'e2', 'n2', 'h1', 'n3', 'b1', 'n4', 'l1', 'n5', 'n6', 'e3', 'n7'] as const;
type Id = (typeof ORDER)[number];
const cut = (id: Id) => { const i = ORDER.indexOf(id); return i === 0 ? 0 : Math.round((Z(ORDER[i - 1]) + A(id)) / 2) - 1; };
const CARD = Z('n7') + 6;
const WIPES: { at: number; cols: string[]; dir: 'h' | 'v' | 'd' }[] = [
	{ at: cut('n1'), cols: ['#d85a30', '#e0703f', '#c8a870'], dir: 'd' },
	{ at: cut('n2'), cols: ['#17407a', '#1e4f94', '#378add'], dir: 'h' },
	{ at: cut('h1'), cols: ['#1d9e75', '#178262', '#e8dfd0'], dir: 'v' },
	{ at: cut('b1'), cols: ['#1c2c36', '#263d48', '#17120d'], dir: 'h' },
	{ at: cut('l1'), cols: ['#e8b84a', '#f0cb6c', '#d85a30'], dir: 'd' },
	{ at: cut('n6'), cols: ['#d4537e', '#e27a9c', '#c8a870'], dir: 'v' },
	{ at: cut('n7'), cols: ['#378add', '#5aa0e6', '#e8dfd0'], dir: 'h' },
	{ at: CARD, cols: ['#c8a870', '#b8935a', '#d9be8c'], dir: 'd' },
];
const WN = 9;

// ---------- camera
type Cam = { p: V3; l: V3; fov: number; roll?: number };
const Rig: React.FC<{ cam: Cam }> = ({ cam }) => {
	const { camera, gl } = useThree();
	const c = camera as THREE.PerspectiveCamera;
	c.fov = cam.fov; c.near = 0.1; c.far = 400; c.position.set(u(cam.p[0]), u(cam.p[1]), u(cam.p[2])); c.up.set(0, 1, 0); c.lookAt(u(cam.l[0]), u(cam.l[1]), u(cam.l[2])); if (cam.roll) c.rotateZ(cam.roll); c.updateProjectionMatrix(); c.updateMatrixWorld();
	gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.3;
	return null;
};
const projector = (cam: Cam) => {
	const c = new THREE.PerspectiveCamera(cam.fov, VT_W / VT_H, 0.1, 400);
	c.position.set(u(cam.p[0]), u(cam.p[1]), u(cam.p[2])); c.lookAt(u(cam.l[0]), u(cam.l[1]), u(cam.l[2])); if (cam.roll) c.rotateZ(cam.roll); c.updateProjectionMatrix(); c.updateMatrixWorld();
	return (p: V3): [number, number] => { const v = new THREE.Vector3(u(p[0]), u(p[1]), u(p[2])).project(c); return [((v.x + 1) / 2) * VT_W, ((1 - v.y) / 2) * VT_H]; };
};

// ---------- 2D type
const Pop: React.FC<{ text: string; x?: number; y: number; at: number; f: number; size: number; c?: string; rot?: number; out?: number; it?: boolean }> = ({ text, x = 540, y, at, f, size, c = '#fff', rot = 0, out, it }) => {
	if (f < at || (out !== undefined && f >= out)) return null;
	const s = pop(f, at);
	return <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${0.5 + 0.5 * s})`, opacity: cl((f - at + 1) / 2), fontFamily: SERIF, fontWeight: 700, fontStyle: it ? 'italic' : 'normal', fontSize: size, lineHeight: 1, color: c, whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>{text}</div>;
};
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={VT_W} height={VT_H} style={{ position: 'absolute', inset: 0 }}>{children}</svg>;
// speech bubble: words appear as they are spoken, tail follows the painting's mouth
const Bubble: React.FC<{ id: Id; f: number; x: number; y: number; w: number; tip: [number, number]; size?: number; bg?: string; fg?: string }> = ({ id, f, x, y, w, tip, size = 62, bg = '#fffaf0', fg = C.ink }) => {
	const L = TL.lines[id], at = A(id) - 2, s = pop(f, at, 13, 190);
	if (f < at) return null;
	const wob = Math.sin(f * 0.25) * 0.5, lines = Math.max(1, Math.ceil((L.words.join(' ').length * size * 0.53) / (w - 90))), h = lines * size * 1.12 + 70;
	const ty = tip[1] > y ? y + h / 2 - 14 : y - h / 2 + 14, bx = cl(tip[0], x - w / 2 + 110, x + w / 2 - 110), k = 0.72;
	const tx = mix(bx, tip[0], k), tty = mix(ty, tip[1], k);
	return (
		<div style={{ position: 'absolute', inset: 0, transform: `scale(${0.4 + 0.6 * s})`, transformOrigin: `${tip[0]}px ${tip[1]}px`, opacity: cl((f - at + 1) / 2), filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.35))' }}>
			<Svg>
				<path d={`M ${bx - 42} ${ty} Q ${mix(bx, tx, 0.5) - 14} ${mix(ty, tty, 0.5)} ${tx} ${tty} Q ${mix(bx, tx, 0.5) + 22} ${mix(ty, tty, 0.5)} ${bx + 42} ${ty} Z`} fill={bg} />
				<rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={Math.min(90, h / 2)} fill={bg} transform={`rotate(${wob} ${x} ${y})`} />
			</Svg>
			<div style={{ position: 'absolute', left: x - w / 2 + 38, width: w - 76, top: y - h / 2, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: SERIF, fontWeight: 700, fontSize: size, lineHeight: 1.1, color: fg }}>
				<div>{L.words.map((t, i) => <span key={i} style={{ opacity: f >= W(id, i) - 3 ? 1 : 0 }}>{t}{i < L.words.length - 1 ? ' ' : ''}</span>)}</div>
			</div>
		</div>
	);
};
// narrator caption: current phrase only, on a dry brush stroke
const Caption: React.FC<{ id: Id; f: number; breaks: number[]; y?: number; c?: string; hi?: number[]; hc?: string }> = ({ id, f, breaks, y = 1420, c = C.ink, hi = [], hc = C.gold }) => {
	const L = TL.lines[id], st = [0, ...breaks], g = st.filter((i) => f >= W(id, i) - 3).length - 1;
	if (g < 0) return null;
	const a = st[g], b = st[g + 1] ?? L.words.length, at = W(id, a) - 3, words = L.words.slice(a, b), size = 62, wide = Math.min(1000, words.join(' ').length * size * 0.56 + 130);
	return (
		<>
			<Svg><Stroke x1={540 - wide / 2} y1={y + 8} x2={540 + wide / 2} y2={y - 8} w={128} c={c} p={seg(f, at, at + 7, LIN)} seed={id + g} dry={0.05} curve={0.01} /></Svg>
			<div style={{ position: 'absolute', left: 0, right: 0, top: y - size * 0.62, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: size, color: '#fff', whiteSpace: 'nowrap' }}>
				{words.map((t, i) => <span key={i} style={{ display: 'inline-block', marginRight: 17, opacity: f >= W(id, a + i) - 2 ? 1 : 0, transform: `translateY(${f >= W(id, a + i) - 2 ? 0 : 14}px)`, color: hi.includes(a + i) ? hc : '#fff' }}>{t}</span>)}
			</div>
		</>
	);
};
const RuleTag: React.FC<{ n: string; text: string; at: number; f: number; c: string; y?: number }> = ({ n, text, at, f, c, y = 250 }) => (
	<>
		<Svg><Stroke x1={90} y1={y + 14} x2={990} y2={y - 14} w={190} c={c} p={seg(f, at, at + 9, LIN)} seed={'rt' + n} dry={0.08} curve={0.02} /></Svg>
		<Pop text={text} y={y} at={at + 4} f={f} size={text.length > 13 ? 86 : 120} c={C.ink} rot={-1} />
	</>
);

// ---------- lively painting motion from the voice
const talk = (f: number, on: boolean, look: [number, number], o: { brow?: number; mood?: 'panic' | 'grand' | 'worry' | 'glam' | 'happy' } = {}) => {
	const a = on ? env(f) : 0, m = o.mood, s = Math.sin, t = f;
	const arms = m === 'panic' ? { l: [0.55 + 0.12 * s(t * 0.9), 0.75 + 0.3 * s(t * 0.8)] as [number, number], r: [0.55 + 0.12 * s(t * 0.9 + 2), 0.75 + 0.3 * s(t * 0.8 + 1.6)] as [number, number] }
		: m === 'grand' ? { l: [0.5, -0.55 + 0.05 * s(t * 0.2)] as [number, number], r: [0.62 + 0.08 * a, 0.35 + 0.3 * a + 0.08 * s(t * 0.3)] as [number, number] }
		: m === 'worry' ? { l: [0.3 + 0.05 * s(t * 0.5), 0.9 + 0.06 * a] as [number, number], r: [0.3 + 0.05 * s(t * 0.5 + 1), 0.9 + 0.06 * a] as [number, number] }
		: m === 'glam' ? { l: [0.34, -0.5] as [number, number], r: [0.5 + 0.06 * s(t * 0.15), 0.78 + 0.1 * a] as [number, number] }
		: { l: [0.5, 0.5 + 0.12 * s(t * 0.35)] as [number, number], r: [0.5, 0.5 + 0.12 * s(t * 0.35 + 0.8)] as [number, number] };
	return { amp: a, look, brow: o.brow ?? 0, arms, rz: 0.018 * s(t * 0.55) * (0.4 + a) };
};
const EL = { img: 'elephant', w: 44, h: 44 }, BI = { img: 'bird' }, BO = { img: 'boat', w: 62, h: 40.5 }, LA = { img: 'lady', w: 31, h: 45.6 };

const House: React.FC<{ f: number; happy?: boolean; chat?: boolean }> = ({ f, happy, chat }) => {
	const y2 = u(ROOM.h + 5), X = u(ROOM.w / 2 + 3.5);
	const am = (k: number) => (chat ? cl(Math.sin(f * 0.55 + k * 2.1) * 0.7 + Math.sin(f * 0.91 + k) * 0.4) : happy ? cl(Math.sin(f * 0.5 + k * 1.4)) * 0.5 : 0);
	const hop = (k: number) => (happy ? Math.abs(Math.sin(f * 0.22 + k)) * 3 : 0);
	const g = (k: number, mood: 'panic' | 'grand' | 'worry' | 'glam' | 'happy') => ({ ...talk(f + k * 9, false, [Math.sin(f * 0.08 + k) * 0.8, -0.2], { mood: happy ? 'happy' : mood, brow: happy ? 0.15 : -0.3 }), amp: am(k) });
	return (
		<group>
			<hemisphereLight args={['#fff6e6', '#b79a7a', 1.5]} />
			<Spot from={[190, 330, 420]} to={[0, 110, 40]} k={2.6} angle={0.55} c="#ffe9c9" size={2048} />
			<group position={[-X, y2, 0]}><Living t={f} cheap art={<Art {...EL} x={0} y={happy ? 57 + hop(0) : 77} {...g(0, 'grand')} />} /></group>
			<group position={[X, y2, 0]}><Hall t={f} cheap art={<Art {...BI} x={0} y={(happy ? 61 : 62) + hop(1)} w={happy ? 36 : 13} h={happy ? 54 : 19.5} {...g(1, 'panic')} />} /></group>
			<group position={[-X, 0, 0]}><Dining t={f} cheap spotA={{ x: 0, y: 57, on: happy ? 1 : 0 }} art={<Art {...BO} x={0} y={57 + hop(2)} {...g(2, 'worry')} />} /></group>
			<group position={[X, 0, 0]}><SunRoom t={f} cheap art={<Art {...LA} x={happy ? 40 : -14} y={57 + hop(3)} {...g(3, 'glam')} shades={!happy} />} /></group>
			<Roof y={u(ROOM.h * 2 + 9)} />
			<mesh position={[0, -0.75, 6]} receiveShadow><cylinderGeometry args={[25, 26, 0.7, 48]} /><meshStandardMaterial color="#7fa067" roughness={1} /></mesh>
			{[-20, 19.5].map((x, i) => <group key={i} position={[x, 0, 9]}><mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.4, 0.55, 4, 12]} /><meshStandardMaterial color="#6b4a35" /></mesh>{[0, 1, 2].map((k) => <mesh key={k} position={[k - 1, 4.6 + (k % 2) * 1.5, 0]} castShadow><sphereGeometry args={[2 - k * 0.15, 18, 14]} /><meshStandardMaterial color={i ? '#3f8258' : '#4d8f5e'} roughness={0.9} /></mesh>)}</group>)}
		</group>
	);
};

export const VoxTalk: React.FC = () => {
	const f = useCurrentFrame();
	let id: Id = 'e1'; for (const k of ORDER) if (f >= cut(k)) id = k;
	const c0 = cut(id), nxt = ORDER[ORDER.indexOf(id) + 1], c1 = nxt ? cut(nxt) : VT_FRAMES, k = (f - c0) / (c1 - c0);
	const hand = (a: number): V3 => [Math.sin(f * 0.11) * a, Math.sin(f * 0.17 + 1) * a * 0.7, 0];
	let cam: Cam = { p: [0, 60, 150], l: [0, 57, 0], fov: 60 }, world: React.ReactNode = null, over: React.ReactNode = null, bg: React.ReactNode = <AbsoluteFill style={{ background: C.ink }} />;
	const px = () => projector(cam);
	if (id === 'e1') {
		// HOOK: worm's-eye from the floor, crane up fast to a giant elephant pinned to the ceiling
		const r = seg(f, 0, 50, IO), h = hand(0.8);
		cam = { p: [mix(-30, -20, r) + h[0], mix(12, 34, r) + h[1], mix(104, 112, r)], l: [mix(0, 0, r), mix(66, 62, r), 0], fov: mix(66, 60, r), roll: mix(-0.13, 0.03, r) };
		world = <Living t={f} art={<Art {...EL} x={0} y={77} {...talk(f, true, [-0.35, -0.85], { mood: 'grand', brow: -0.45 })} />} />;
		over = <Bubble id="e1" f={f} x={540} y={1400} w={900} tip={px()([-4, 52, 4])} size={74} />;
	} else if (id === 'n1') {
		const o = mix(-0.42, 0.3, seg(f, c0, c1, LIN)), D = mix(930, 800, seg(f, c0, c0 + 40, E));
		cam = { p: [Math.sin(o) * D, 190, Math.cos(o) * D], l: [0, 118, 50], fov: 46 };
		world = <House f={f} chat />;
		bg = <AbsoluteFill style={{ background: '#bfe0e6' }}><Svg>{[['#d8eef0', 380, 300], ['#a9d3dc', 820, 260], ['#f0dcae', 1500, 340]].map(([c, y, w], i) => <Stroke key={i} x1={-120} y1={(y as number) + 40} x2={1200} y2={(y as number) - 40} w={w as number} c={c as string} p={1} seed={'sky' + i} dry={0.05} />)}</Svg></AbsoluteFill>;
		over = (
			<>
				<Svg><Stroke x1={70} y1={210} x2={1010} y2={180} w={170} c={C.ink} p={seg(f, W('n1', 0) - 3, W('n1', 0) + 5, LIN)} seed="t1" dry={0.05} /><Stroke x1={110} y1={372} x2={970} y2={352} w={170} c={C.orange} p={seg(f, W('n1', 3) - 3, W('n1', 3) + 5, LIN)} seed="t2" dry={0.05} /></Svg>
				<Pop text="IF PAINTINGS" y={196} at={W('n1', 0)} f={f} size={124} rot={-1.5} /><Pop text="COULD TALK…" y={362} at={W('n1', 3)} f={f} size={124} rot={-1.2} it />
				<Caption id="n1" f={f} breaks={[5, 8]} y={1500} hi={[8, 9]} />
			</>
		);
	} else if (id === 'e2') {
		// ceiling-level two-shot: the elephant and the fan
		const r = seg(f, c0, c1, LIN), h = hand(0.5);
		cam = { p: [mix(-24, -16, r) + h[0], 78 + h[1], mix(158, 146, r)], l: [mix(-9, -7, r), 68, 0], fov: 56, roll: 0.04 };
		const fanSide = f >= W('e2', 4) - 4;
		world = <Living t={f * 1.4} art={<Art {...EL} x={10} y={77} {...talk(f, true, fanSide ? [-0.95, 0.15] : [-0.3, -0.1], { mood: 'grand', brow: -0.6 })} ry={fanSide ? -0.12 : 0} />} />;
		over = <Bubble id="e2" f={f} x={560} y={1400} w={860} tip={px()([8, 52, 5])} size={82} />;
	} else if (id === 'n2') {
		// BLUEPRINT: orthographic-looking elevation, elephant drops to eye level
		cam = { p: [0, 58, 1050], l: [0, 58, 0], fov: 12.2 };
		const dr = pop(f, W('n2', 1), 9, 90), y = mix(77, 57, dr), P = px(), at57 = W('n2', 5), [cx, cy] = P([0, 57, 0]), [, fy] = P([0, 0, 0]);
		world = <Living t={0} mode="blueprint" art={<Art {...EL} x={0} y={y} {...talk(f, false, [0, dr > 0.6 ? 0 : -0.9], { mood: 'panic', brow: 0.2 })} />} />;
		bg = <AbsoluteFill style={{ background: '#17407a', backgroundImage: 'linear-gradient(rgba(223,234,255,0.13) 2px, transparent 2px), linear-gradient(90deg, rgba(223,234,255,0.13) 2px, transparent 2px)', backgroundSize: '54px 54px' }} />;
		const p1 = seg(f, at57 - 4, at57 + 10), eye = W('n2', 8) - 3, p2 = seg(f, eye, eye + 9, LIN);
		over = (
			<>
				<RuleTag n="1" text="1. BRING IT DOWN" at={A('n2')} f={f} c={C.gold} />
				<Svg>
					<line x1={870} y1={fy} x2={870} y2={mix(fy, cy, p1)} stroke="#fff" strokeWidth={6} /><line x1={840} y1={fy} x2={900} y2={fy} stroke="#fff" strokeWidth={6} opacity={p1} /><line x1={840} y1={cy} x2={900} y2={cy} stroke="#fff" strokeWidth={6} opacity={p1} />
					<Stroke x1={30} y1={cy} x2={1050} y2={cy} w={26} c={C.orange} p={p2} seed="eye" dry={0.03} curve={0.004} />
				</Svg>
				{p1 > 0.3 && <div style={{ position: 'absolute', left: 790, top: (fy + cy) / 2 - 62, background: '#17407a', color: '#fff', fontFamily: SERIF, fontWeight: 700, fontSize: 96, lineHeight: 1.1, padding: '4px 14px', transform: `scale(${pop(f, at57)})` }}>57″</div>}
				{p2 > 0.4 && <div style={{ position: 'absolute', left: 60, top: cy - 78, fontFamily: SANS, fontWeight: 600, fontSize: 40, letterSpacing: '0.1em', color: '#fff' }}>EYE LEVEL</div>}
				<Caption id="n2" f={f} breaks={[3, 8]} y={1500} c="#0f2a52" hi={[5, 6, 7]} />
			</>
		); void cx;
	} else if (id === 'h1') {
		// snap zooms on each shout: huge wall, tiny bird
		const steps = [c0, W('h1', 1) - 1, W('h1', 2) - 1, W('h1', 4) - 1], n = steps.filter((s) => f >= s).length - 1;
		const lv: Cam[] = [{ p: [0, 58, 205], l: [0, 56, 0], fov: 60 }, { p: [-16, 60, 120], l: [0, 58, 0], fov: 56, roll: -0.05 }, { p: [18, 56, 74], l: [0, 60, 0], fov: 52, roll: 0.06 }, { p: [6, 58, 40], l: [0, 57, 0], fov: 54 }];
		const s = seg(f, steps[n], steps[n] + 5, E), a = lv[Math.max(0, n - 1)], b = lv[n], pull = n === 3 ? seg(f, W('h1', 7) - 2, W('h1', 11), IO) : 0;
		cam = { p: mix3(mix3(a.p, b.p, s), [-2, 58, 62], pull), l: mix3(a.l, b.l, s), fov: mix(a.fov, b.fov, s), roll: mix(a.roll ?? 0, b.roll ?? 0, s) };
		world = <Hall t={f} art={<Art {...BI} x={Math.sin(f * 0.9) * 0.25} y={62 + Math.abs(Math.sin(f * 0.6)) * 1.1} w={9} h={13.5} {...talk(f, true, [Math.sin(f * 0.4) * 0.8, 0], { mood: 'panic', brow: 0.4 })} />} />;
		over = <Bubble id="h1" f={f} x={540} y={n < 3 ? 1330 : 1500} w={920} tip={px()([0, 53, 3])} size={70} bg="#fff6d8" />;
	} else if (id === 'n3') {
		const g = pop(f, W('n3', 0), 9, 80), r = seg(f, c0, c1, LIN), a = mix(0.42, -0.2, r);
		cam = { p: [Math.sin(a) * 175, mix(74, 64, r), Math.cos(a) * 175], l: [0, 63, 4], fov: 53 };
		const w = mix(9, 36, g), P = px(), t1 = W('n3', 2), t2 = W('n3', 7);
		world = <Hall t={f} art={<Art {...BI} x={0} y={mix(62, 61, g)} w={w} h={w * 1.5} {...talk(f, false, [0, 0], { mood: 'happy', brow: 0.3 })} />} />;
		const ml = P([-18, 104, 4]), mr = P([18, 104, 4]), tl = P([-27, 22, 17]), tr = P([27, 22, 17]);
		over = (
			<>
				<RuleTag n="2" text="2. SIZE UP" at={A('n3')} f={f} c={C.emerald} />
				<Svg><Stroke x1={ml[0]} y1={ml[1]} x2={mr[0]} y2={mr[1]} w={34} c={C.orange} p={seg(f, t1, t1 + 9, LIN)} seed="m1" dry={0.04} curve={0} /><Stroke x1={tl[0]} y1={tl[1]} x2={tr[0]} y2={tr[1]} w={34} c={C.ink} p={seg(f, t2, t2 + 9, LIN)} seed="m2" dry={0.04} curve={0} /></Svg>
				<Pop text="⅔" x={mr[0] + 110} y={mr[1]} at={t1 + 4} f={f} size={150} c={C.orange} rot={6} />
				<Pop text="36″" x={(ml[0] + mr[0]) / 2} y={ml[1] - 52} at={t1 + 6} f={f} size={58} c={C.ink} /><Pop text="54″" x={(tl[0] + tr[0]) / 2} y={tl[1] + 60} at={t2 + 6} f={f} size={58} c={C.ink} />
				<Caption id="n3" f={f} breaks={[2, 4, 7]} y={1500} hi={[2, 3]} />
			</>
		);
	} else if (id === 'b1') {
		// night: a handheld torch hunts for the painting
		const found = seg(f, W('b1', 6), W('b1', 9), IO), h = hand(1.6);
		cam = { p: [-20 + h[0] + 10 * k, 56 + h[1], mix(178, 150, k)], l: [2 + h[0] * 0.6, 46, 0], fov: 56, roll: Math.sin(f * 0.07) * 0.03 };
		const tx = mix(Math.sin(f * 0.13) * 46, 0, found), ty = mix(58 + Math.sin(f * 0.21) * 28, 57, found);
		world = <Dining t={f} front={false} lit={0} spotA={{ x: 0, y: 57, on: 0 }} art={<><Art {...BO} x={0} y={57} {...talk(f, true, [cl(tx / 30, -0.9, 0.9), cl((ty - 57) / 26, -0.8, 0.8)], { mood: 'worry', brow: 0.55 })} /><Spot from={[-10, 48, 150]} to={[tx, ty, 0]} k={6.5} angle={0.115} pen={0.45} c="#fff3d8" /></>} />;
		over = <Bubble id="b1" f={f} x={540} y={1440} w={900} tip={px()([-6, 34, 5])} size={72} bg="#24333c" fg="#fdf3dc" />;
	} else if (id === 'n4') {
		const beauty = W('n4', 6) - 3, side = f < beauty, on = seg(f, W('n4', 0) + 3, W('n4', 0) + 6, LIN) * (f % 5 === 0 && f < W('n4', 0) + 12 ? 0.3 : 1);
		if (side) {
			const r = seg(f, c0, beauty, LIN);
			cam = { p: [-330, mix(66, 58, r), mix(44, 40, r)], l: [0, 54, mix(36, 33, r)], fov: 35 };
			const P = px(), fx = P([0, 102, 29.4]), ce = P([0, 57, 3]), v = P([0, 57, 29.4]), t30 = W('n4', 4), pa = seg(f, t30 - 3, t30 + 8, LIN), R = 190;
			const th = Math.atan2(ce[1] - fx[1], ce[0] - fx[0]);
			const t0 = P([0, 77, 3]), t1 = P([0, 37, 3]);
			world = <Dining t={f} front={false} hide="L" lit={0.9} spotA={{ x: 0, y: 57, on }} art={<Art {...BO} x={0} y={57} {...talk(f, false, [0, 0.8], { mood: 'happy', brow: 0.3 })} />} />;
			over = (
				<>
					<Svg>
						<defs><linearGradient id="cone" gradientUnits="userSpaceOnUse" x1={fx[0]} y1={fx[1]} x2={ce[0]} y2={ce[1]}><stop offset="0" stopColor="#ffd98a" stopOpacity={0.75 * on} /><stop offset="1" stopColor="#ffd98a" stopOpacity={0.12 * on} /></linearGradient></defs>
						<polygon points={`${fx.join()} ${t0.join()} ${t1.join()}`} fill="url(#cone)" />
						<line x1={fx[0]} y1={fx[1]} x2={v[0]} y2={mix(fx[1], v[1], pa)} stroke="#fff" strokeWidth={6} strokeDasharray="18 14" />
						{pa > 0 && <path d={`M ${fx[0]} ${fx[1] + R} A ${R} ${R} 0 0 1 ${fx[0] + R * Math.cos(mix(Math.PI / 2, th, pa))} ${fx[1] + R * Math.sin(mix(Math.PI / 2, th, pa))}`} fill="none" stroke={C.orange} strokeWidth={12} strokeLinecap="round" />}
					</Svg>
					<Pop text="30°" x={fx[0] + 130} y={fx[1] + 190} at={t30} f={f} size={150} c="#ffd98a" rot={-4} />
				</>
			);
		} else {
			const r = seg(f, beauty, c1 + 8, E);
			cam = { p: [mix(40, 10, r), 50, mix(172, 156, r)], l: [0, 54, 0], fov: 52 };
			world = <Dining t={f} front={false} lit={0.7} spotA={{ x: 0, y: 57, on: 1 }} art={<Art {...BO} x={0} y={57} {...talk(f, false, [0.2, 0], { mood: 'happy', brow: 0.35 })} />} />;
		}
		over = <>{over}<RuleTag n="3" text="3. LIGHT IT" at={A('n4')} f={f} c={C.rose} /><Caption id="n4" f={f} breaks={[3, 6]} y={1500} hi={[1, 4, 5]} hc="#ffd98a" /></>;
	} else if (id === 'l1') {
		// glam slow dolly while the sun bleaches her (a time-lapse of years)
		const r = seg(f, c0, c1, LIN), fd = seg(f, W('l1', 6), Z('l1'), LIN);
		cam = { p: [mix(34, 8, r), mix(50, 56, r), mix(150, 118, r)], l: [mix(-18, -12, r), 48, 0], fov: 50, roll: mix(0.04, -0.02, r) };
		world = <SunRoom t={f} art={<Art {...LA} x={-14} y={57} {...talk(f, true, [0, 0], { mood: 'glam' })} shades fade={fd} />} />;
		const [sx, sy] = [110, 330];
		over = (
			<>
				<Svg>{Array.from({ length: 9 }).map((_, i) => { const a = (i / 9) * 6.283 + f * 0.012; return <Stroke key={i} x1={sx + Math.cos(a) * 125} y1={sy + Math.sin(a) * 125} x2={sx + Math.cos(a) * 215} y2={sy + Math.sin(a) * 215} w={30} c="#f0b030" p={seg(f, c0 + 4 + i, c0 + 12 + i, LIN)} seed={'ray' + i} dry={0.2} curve={0} />; })}<circle cx={sx} cy={sy} r={92 * pop(f, c0 + 2)} fill="#f0b030" /></Svg>
				{fd > 0.05 && <div style={{ position: 'absolute', right: 60, top: 250, fontFamily: SANS, fontWeight: 600, fontSize: 40, color: '#fff', background: C.orange, padding: '10px 22px', borderRadius: 8, transform: `rotate(2deg) scale(${pop(f, W('l1', 6))})` }}>YEARS LATER…</div>}
				<Bubble id="l1" f={f} x={540} y={1460} w={920} tip={px()([-14, 32, 5])} size={70} bg="#fff0f4" />
			</>
		);
	} else if (id === 'n5') {
		// floor-plan crane: straight down, painting scoots into the shade, then the camera swoops to eye level
		const mv = seg(f, W('n5', 4) - 2, W('n5', 8) + 4, IO), sw = seg(f, W('n5', 6), Z('n5') + 4, IO), xx = mix(-14, 46, mv);
		cam = { p: mix3([4, 330, 62], [44, 62, 118], sw), l: mix3([4, 30, 44], [40, 56, 0], sw), fov: mix(43, 54, sw) };
		bg = <AbsoluteFill style={{ background: '#e6cf9c' }} />;
		const P = px(), a = P([-14, 82, 6]), b = P([46, 82, 6]);
		world = <SunRoom t={f} hide="C" art={<Art {...LA} x={xx} y={57 + Math.abs(Math.sin(mv * 12.5)) * 3} {...talk(f, false, [mv < 1 ? 0.9 : 0, 0.3], { mood: 'happy', brow: 0.3 })} rz={-0.1 * Math.sin(mv * Math.PI)} shades={mv < 0.9} />} />;
		over = (
			<>
				{sw < 0.25 && <Svg><Stroke x1={a[0]} y1={a[1] - 70} x2={b[0]} y2={b[1] - 70} w={36} c={C.orange} p={seg(f, W('n5', 3), W('n5', 5), LIN)} seed="path" dry={0.05} curve={0.18} /></Svg>}
				<RuleTag n="4" text="4. NO DIRECT SUN" at={A('n5')} f={f} c="#f0b030" /><Caption id="n5" f={f} breaks={[4]} y={1500} hi={[2, 8]} hc="#ffd98a" />
			</>
		);
	} else if (id === 'n6') {
		const s = [c0, W('n6', 2) - 2, W('n6', 4) - 2, W('n6', 6) - 2], n = s.filter((q) => f >= q).length - 1, r = seg(f, s[n], s[n] + 26, E);
		const happy = (l: [number, number]) => talk(f, false, l, { mood: 'happy', brow: 0.35 });
		if (n === 0) { cam = { p: [mix(-46, -30, r), 58, 150], l: [0, 48, 0], fov: 54 }; world = <Living t={f} art={<Art {...EL} x={0} y={57} {...happy([0.2, 0])} />} />; }
		else if (n === 1) { cam = { p: [mix(46, 30, r), 50, 140], l: [0, 54, 0], fov: 52 }; world = <Hall t={f} art={<Art {...BI} x={0} y={61} w={36} h={54} {...happy([-0.2, 0])} />} />; }
		else if (n === 2) { cam = { p: [mix(-36, -20, r), 46, 166], l: [0, 52, 0], fov: 52 }; world = <Dining t={f} front={false} lit={0.7} spotA={{ x: 0, y: 57, on: 1 }} art={<Art {...BO} x={0} y={57} {...happy([0.2, 0])} />} />; }
		else { cam = { p: [mix(-120, -60, r), 170, mix(860, 790, r)], l: [0, 120, 50], fov: 46 }; world = <House f={f} happy />; bg = <AbsoluteFill style={{ background: '#f3d9a4' }} />; }
		over = n < 3 ? <>{[['RIGHT HEIGHT', C.gold], ['RIGHT SIZE', C.emerald], ['RIGHT LIGHT', C.rose]].map(([t, c], i) => i === n && <React.Fragment key={i}><Svg><Stroke x1={100} y1={1492} x2={980} y2={1462} w={190} c={c} p={seg(f, s[i] + 1, s[i] + 8, LIN)} seed={'rr' + i} /></Svg><Pop text={t} y={1478} at={s[i] + 3} f={f} size={100} c={C.ink} rot={-1.5} /></React.Fragment>)}</>
			: <><Svg><Stroke x1={30} y1={290} x2={1050} y2={250} w={210} c={C.orange} p={seg(f, s[3] + 1, s[3] + 8, LIN)} seed="hp" /></Svg><Pop text="HAPPY PAINTINGS" y={270} at={s[3] + 3} f={f} size={94} rot={-2} /></>;
	} else if (id === 'e3') {
		const dn = seg(f, W('e3', 2) + 2, W('e3', 5), IO), h = hand(0.4), ey = pop(f, W('e3', 3) + 3, 9, 140);
		cam = { p: [mix(26, -6, dn) + h[0], mix(64, 54, dn) + h[1], mix(150, 146, dn)], l: [0, mix(62, 59, dn), 0], fov: 54, roll: mix(-0.03, 0.02, dn) };
		world = <Living t={f} sofaEyes={{ look: [0, 0.75], brow: 0.5, amt: ey }} art={<Art {...EL} x={0} y={62} {...talk(f, true, dn > 0.3 ? [0, -0.95] : [0.3, 0], { mood: 'grand', brow: dn > 0.3 ? -0.6 : 0.2 })} />} />;
		over = <Bubble id="e3" f={f} x={540} y={290} w={900} tip={px()([0, 97, 5])} size={78} />;
	} else {
		const o = mix(0.4, -0.35, seg(f, c0, CARD + WN, LIN));
		cam = { p: [Math.sin(o) * 800, 190, Math.cos(o) * 800], l: [0, 116, 50], fov: 46 };
		world = <House f={f} chat />;
		bg = <AbsoluteFill style={{ background: '#bfe0e6' }}><Svg><Stroke x1={-120} y1={420} x2={1200} y2={340} w={360} c="#d8eef0" p={1} seed="s1" dry={0.05} /><Stroke x1={-120} y1={1540} x2={1200} y2={1480} w={340} c="#f0dcae" p={1} seed="s2" dry={0.05} /></Svg></AbsoluteFill>;
		over = (
			<>
				<Svg><Stroke x1={60} y1={215} x2={1020} y2={185} w={175} c={C.ink} p={seg(f, W('n7', 1), W('n7', 1) + 8, LIN)} seed="q1" /><Stroke x1={110} y1={385} x2={970} y2={360} w={175} c={C.rose} p={seg(f, W('n7', 3), W('n7', 3) + 8, LIN)} seed="q2" /></Svg>
				<Pop text="WHAT WOULD" y={200} at={W('n7', 1) + 2} f={f} size={112} rot={-1.6} /><Pop text="YOURS SAY?" y={372} at={W('n7', 3) + 2} f={f} size={118} rot={-1.4} it />
				{f >= W('n7', 6) - 2 && <Caption id="n7" f={f} breaks={[6]} y={1500} hi={[8]} />}
			</>
		);
	}
	const w = WIPES.find((q) => Math.abs(f - q.at) <= WN), card = f >= CARD, cc = (a: number) => seg(f, CARD + a, CARD + a + 16);
	return (
		<AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
			{!card && bg}
			{!card && <ThreeCanvas width={VT_W} height={VT_H} shadows dpr={1} gl={{ antialias: true, alpha: true }}><Rig cam={cam} />{world}</ThreeCanvas>}
			{!card && over}
			{card && (
				<AbsoluteFill style={{ background: C.ink }}>
					<Svg><Stroke x1={-60} y1={800} x2={1140} y2={740} w={330} c={C.gold} p={cc(4)} seed="end" dry={0.04} curve={0.02} /></Svg>
					<div style={{ position: 'absolute', left: 0, right: 0, top: 706, textAlign: 'center', fontFamily: SERIF, fontWeight: 600, fontSize: 98, letterSpacing: '0.06em', color: C.ink, opacity: cc(9) }}>WALL DECORES</div>
					<div style={{ position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 36, letterSpacing: '0.32em', color: C.cream, opacity: cc(13) }}>ARTISAN · COLLECTIVES</div>
					<div style={{ position: 'absolute', left: 0, right: 0, top: 1130, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 38, lineHeight: 1.65, color: C.cream, opacity: cc(18) }}>walldecores.com<br />@wall_decores_artisan<br />9037790012</div>
				</AbsoluteFill>
			)}
			{w && <PaintWipe t={f - w.at} n={WN} cols={w.cols} seed={'w' + w.at} dir={w.dir} />}
		</AbsoluteFill>
	);
};
