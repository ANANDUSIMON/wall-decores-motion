// VOX-04 kinetic kit. Rules carried from VOX-02/03 mistakes:
//  - moving text gets SUBPX (no whole-pixel snapping jitter)
//  - kinetic words spring in once, then hold perfectly still (energy is in the cut, not idle wobble)
//  - fixed-size caption pill, fixed centre (no per-phrase resize)
//  - every effect is gated to its own window and returns to identity
import React from 'react';
import { Img, spring, staticFile, useCurrentFrame } from 'remotion';
import { SERIF, SANS } from '../vox2/fonts';
import { C } from '../vox2/kit';
import { Relief, Torch } from './Relief';
import { twos, TornLabel } from '../vox/VoxKit';

export { C };
export const SUBPX = ' perspective(4000px) rotateY(0.001deg)';
export const FPS = 30;
export const PAINT = { red: '#dc3b15', coral: '#e1814e', teal: '#466f67', orange: '#ca5610', sand: '#d6a06c', cream: '#f3ece0' };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ------------------------------------------------------------------ SlamWord
export const SlamWord: React.FC<{
	lines: string[];
	at: number; // frame it lands
	frame: number;
	size: number;
	color: string;
	x?: number;
	y: number;
	outline?: string;
	italic?: boolean;
	font?: 'serif' | 'sans';
	tracking?: number;
}> = ({ lines, at, frame, size, color, x = 540, y, outline, font = 'serif', tracking }) => {
	const local = frame - at;
	if (local < 0) return null;
	const s = spring({ frame: local, fps: FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
	const scale = 0.6 + 0.4 * s;
	const op = clamp01(local / 2);
	return (
		<div
			style={{
				position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${scale})` + SUBPX,
				opacity: op, textAlign: 'center', whiteSpace: 'nowrap',
			}}
		>
			{lines.map((ln, i) => (
				<div
					key={i}
					style={{
						fontFamily: font === 'serif' ? SERIF : SANS, fontWeight: font === 'serif' ? 900 : 600, fontSize: size,
						lineHeight: 0.92, color, letterSpacing: tracking ?? (font === 'serif' ? -size * 0.02 : size * 0.04),
						textTransform: 'uppercase', WebkitTextStroke: outline ? `3px ${outline}` : undefined,
						textShadow: '0 6px 0 rgba(0,0,0,0.18)',
					}}
				>
					{ln}
				</div>
			))}
		</div>
	);
};

// ------------------------------------------------------------------ Caption pill (fixed size, fixed centre)
export const PILL = { cx: 540, cy: 1430, w: 860, h: 104 };
export const Pill: React.FC<{ text: string | null; dark?: boolean }> = ({ text, dark = true }) => {
	if (!text) return null;
	const t = text.toUpperCase();
	const size = Math.min(50, (PILL.w - 80) / (t.length * 0.78));
	return (
		<div
			style={{
				position: 'absolute', left: PILL.cx - PILL.w / 2, top: PILL.cy - PILL.h / 2, width: PILL.w, height: PILL.h,
				borderRadius: PILL.h / 2, background: dark ? 'rgba(27,21,17,0.86)' : 'rgba(243,236,224,0.92)',
				display: 'flex', alignItems: 'center', justifyContent: 'center',
				fontFamily: SANS, fontWeight: 600, fontSize: size, letterSpacing: size * 0.06,
				color: dark ? C.creamText : C.ink, whiteSpace: 'nowrap',
			}}
		>
			{t}
		</div>
	);
};

// ------------------------------------------------------------------ Plate: a Relief placed like a camera
export type Cam = { cx: number; cy: number; s: number }; // image-space centre, output px per image px
export const Plate: React.FC<{
	id: string; color: string; height: string; w: number; h: number; torch: Torch; relief: number;
	cam: Cam; ambient?: number; spec?: number; warm?: string; gain?: number; frameBox?: { x: number; y: number; w: number; h: number };
}> = ({ id, color, height, w, h, torch, relief, cam, ambient, spec, warm, gain, frameBox }) => {
	const fx = frameBox ? frameBox.x + frameBox.w / 2 : 540;
	const fy = frameBox ? frameBox.y + frameBox.h / 2 : 960;
	const style: React.CSSProperties = { transform: `translate(${fx - cam.cx * cam.s}px, ${fy - cam.cy * cam.s}px) scale(${cam.s})` };
	const inner = <Relief id={id} color={color} height={height} w={w} h={h} torch={torch} relief={relief} ambient={ambient} spec={spec} warm={warm} gain={gain} style={style} />;
	if (!frameBox) return <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>{inner}</div>;
	return (
		<div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, clipPath: `inset(${frameBox.y}px ${1080 - frameBox.x - frameBox.w}px ${1920 - frameBox.y - frameBox.h}px ${frameBox.x}px)` }}>
			{inner}
		</div>
	);
};

// ------------------------------------------------------------------ Dark stage (the torch demo room)
export const Dark: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
	<div style={{ position: 'absolute', inset: 0, background: '#0d0a08' }}>
		{children}
		<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
	</div>
);

// ------------------------------------------------------------------ Line art (draw-on)
export const Draw: React.FC<{ d: string; p: number; color: string; width?: number; len?: number; fill?: string }> = ({ d, p, color, width = 7, len = 3000, fill = 'none' }) => (
	<path d={d} fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - clamp01(p))} />
);

/** Phone, drawn from its outline; torch lens at top. Centre (cx,cy), height 520. */
export const Phone: React.FC<{ cx: number; cy: number; p: number; beam: number; color?: string; rot?: number }> = ({ cx, cy, p, beam, color = C.ink, rot = 0 }) => (
	<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
		<g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
			{beam > 0 && (
				<>
					<defs>
						<linearGradient id="beamg" x1="0" y1="0" x2="1" y2="0">
							<stop offset="0" stopColor={C.gold} stopOpacity={0.85 * beam} />
							<stop offset="1" stopColor={C.gold} stopOpacity={0} />
						</linearGradient>
					</defs>
					<path d={`M 40 -230 L ${40 + 620 * beam} -430 L ${40 + 620 * beam} -30 Z`} fill="url(#beamg)" />
				</>
			)}
			<Draw d="M -130 -260 Q -130 -280 -110 -280 L 110 -280 Q 130 -280 130 -260 L 130 260 Q 130 280 110 280 L -110 280 Q -130 280 -130 260 Z" p={p} color={color} len={2200} />
			<Draw d="M -40 240 L 40 240" p={(p - 0.6) * 2.5} color={color} len={100} />
			<circle cx={40} cy={-230} r={18} fill={beam > 0 ? C.gold : 'none'} stroke={color} strokeWidth={6} opacity={clamp01((p - 0.7) * 4)} />
		</g>
	</svg>
);

// ------------------------------------------------------------------ Profile diagram: a REAL cross-section of the paintscript height field
import { PROFILE_DATA } from './profile';
export { PROFILE_DATA };
/**
 * Side view of the knife-painted surface. Light comes from the left at elevation `deg`.
 * Shadow = parts of the surface below the light ray grazing the previous ridges (1D ray march).
 * Vertical exaggeration K is drawn the same for every angle, so the comparison is fair.
 */
export const Profile: React.FC<{ deg: number; frame: number; drawP: number; x0?: number; x1?: number; base?: number; K?: number }> = ({ deg, drawP, x0 = 60, x1 = 1020, base = 1120, K = 150 }) => {
	const hs = PROFILE_DATA.h.slice(60, 160);
	const n = hs.length;
	const xs = hs.map((_, i) => x0 + ((x1 - x0) * i) / (n - 1));
	const ys = hs.map((v) => base - v * K);
	const tan = Math.tan((deg * Math.PI) / 180);
	const dx = (x1 - x0) / (n - 1);
	// shadow line: running max of ray height descending at slope tan
	let ray = -Infinity;
	const sh: boolean[] = [];
	for (let i = 0; i < n; i++) {
		ray -= dx * tan; // the grazing ray drops tan·dx per step (in surface-height units of px)
		const top = base - ys[i];
		sh.push(ray > top + 0.5);
		ray = Math.max(ray, top);
	}
	const shown = Math.max(2, Math.round(n * clamp01(drawP)));
	const surf = xs.slice(0, shown).map((x, i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
	const solid = `${surf} L ${xs[shown - 1]} ${base + 60} L ${x0} ${base + 60} Z`;
	// shadow polygons
	const polys: string[] = [];
	ray = -Infinity;
	let cur: string[] = [];
	for (let i = 0; i < shown; i++) {
		ray -= dx * tan;
		const top = base - ys[i];
		if (ray > top + 0.5) cur.push(`${xs[i].toFixed(1)},${(base - ray).toFixed(1)}`);
		else if (cur.length) {
			const a = cur.length;
			const back = xs.slice(i - a, i).map((x, j) => `${x.toFixed(1)},${ys[i - a + j].toFixed(1)}`).reverse();
			polys.push([...cur, ...back].join(' '));
			cur = [];
		}
		ray = Math.max(ray, top);
	}
	return (
		<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
			<path d={solid} fill="#d6a06c" />
			{polys.map((pt, i) => (
				<polygon key={i} points={pt} fill="rgba(27,21,17,0.82)" />
			))}
			<path d={surf} fill="none" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
		</svg>
	);
};

/** Shadow length per unit ridge height for a light at elevation `deg` — computed, never typed. */
export const shadowRatio = (deg: number) => 1 / Math.tan((deg * Math.PI) / 180);

/** Light-angle dial with sun ray, top-left of the hero band. */
export const Dial: React.FC<{ deg: number; x: number; y: number; r?: number }> = ({ deg, x, y, r = 150 }) => {
	const a = (deg * Math.PI) / 180;
	return (
		<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
			<path d={`M ${x} ${y} L ${x + r} ${y}`} stroke={C.ink} strokeWidth={4} />
			<path d={`M ${x + r * 0.55} ${y} A ${r * 0.55} ${r * 0.55} 0 0 0 ${x + r * 0.55 * Math.cos(a)} ${y - r * 0.55 * Math.sin(a)}`} stroke={C.gold} strokeWidth={4} fill="none" />
			<line x1={x} y1={y} x2={x + r * Math.cos(a)} y2={y - r * Math.sin(a)} stroke={C.gold} strokeWidth={7} strokeLinecap="round" />
			<circle cx={x + r * Math.cos(a)} cy={y - r * Math.sin(a)} r={22} fill={C.gold} />
		</svg>
	);
};

// ------------------------------------------------------------------ Home room (oat wall, calibrated in VOX-02 rooms.ts)
export const OAT_ART = { x: 290, y: 736, w: 478, h: 319 }; // HOME_OAT.right, 60x40 in, 3:2
export type Mood = 'day' | 'morning' | 'evening' | 'lamp';
type MoodSpec = {
	torch: Torch; ambient: number; warm: string; gain: number;
	wall?: React.CSSProperties; // grades the WALL only — never the painting
	fg?: string; // CSS filter for foreground furniture
	art: string; // CSS filter that makes the painting itself glow
	bloom: number; // blurred, saturated copy screened over the painting
	pool: string; // light pool on the painting (screen)
	rim: string; // coloured light spilling onto the wall around the frame
};
const MOODS: Record<Mood, MoodSpec> = {
	day: { torch: { x: 400, y: -900, z: 2600 }, ambient: 0.3, warm: '#ffffff', gain: 1.1, art: 'saturate(1.12) contrast(1.05)', bloom: 0.18,
		pool: 'radial-gradient(ellipse 70% 60% at 50% 40%, rgba(255,244,222,0.22), transparent 70%)', rim: 'transparent' },
	morning: { torch: { x: -1300, y: -600, z: 900 }, ambient: 0.4, warm: '#e9f1ff', gain: 1.35,
		wall: { background: '#9fb8ff', mixBlendMode: 'soft-light', opacity: 0.55 }, fg: 'brightness(1.02) saturate(0.95)',
		art: 'saturate(1.35) contrast(1.12) brightness(1.1)', bloom: 0.42,
		pool: 'linear-gradient(105deg, rgba(190,215,255,0.55) 0%, rgba(255,250,235,0.4) 40%, transparent 78%)',
		rim: 'radial-gradient(ellipse 60% 55% at 22% 40%, rgba(170,200,255,0.5), transparent 70%)' },
	evening: { torch: { x: -1900, y: 250, z: 420 }, ambient: 0.34, warm: '#ffc27a', gain: 1.5,
		wall: { background: '#ff8a3c', mixBlendMode: 'multiply', opacity: 0.3 }, fg: 'brightness(0.78) sepia(0.4) saturate(1.4)',
		art: 'saturate(1.55) contrast(1.15) brightness(1.2)', bloom: 0.55,
		pool: 'linear-gradient(95deg, rgba(255,170,70,0.7) 0%, rgba(255,120,40,0.35) 45%, transparent 85%)',
		rim: 'radial-gradient(ellipse 65% 60% at 12% 50%, rgba(255,150,60,0.6), transparent 70%)' },
	lamp: { torch: { x: 1700, y: 900, z: 520 }, ambient: 0.3, warm: '#ffb45e', gain: 1.55,
		wall: { background: '#140a05', mixBlendMode: 'multiply', opacity: 0.78 }, fg: 'brightness(0.4) sepia(0.5)',
		art: 'saturate(1.6) contrast(1.2) brightness(1.3)', bloom: 0.6,
		pool: 'radial-gradient(ellipse 62% 70% at 82% 55%, rgba(255,190,100,0.8), rgba(255,150,60,0.3) 55%, transparent 85%)',
		rim: 'radial-gradient(ellipse 55% 50% at 78% 60%, rgba(255,160,80,0.65), transparent 72%)' },
};
export const Room: React.FC<{ mood: Mood; reveal?: number; zoom?: number }> = ({ mood, reveal = 1, zoom = 1 }) => {
	const f = useCurrentFrame();
	const m = MOODS[mood];
	const s = OAT_ART.w / 1536;
	const cx = OAT_ART.x + OAT_ART.w / 2;
	const cy = OAT_ART.y + OAT_ART.h / 2;
	// light breathes + drifts slowly so the paint keeps catching it (no hold-still dead frames)
	const drift = Math.sin(f / 22);
	const torch = { x: m.torch.x + drift * 160, y: m.torch.y + Math.cos(f / 31) * 90, z: m.torch.z };
	const breathe = 0.9 + 0.1 * Math.sin(f / 9);
	const box: React.CSSProperties = { position: 'absolute', left: OAT_ART.x, top: OAT_ART.y, width: OAT_ART.w, height: OAT_ART.h };
	return (
		<div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: `${cx}px ${cy}px` }}>
				{/* wall (graded on its own so the painting is not dimmed with it) */}
				<div style={{ position: 'absolute', inset: 0, isolation: 'isolate' }}>
					<Img src={staticFile('vox2/oat-bg.jpg')} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }} />
					<Img src={staticFile('vox2/oat-fg.png')} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }} />
					{m.wall && <div style={{ position: 'absolute', inset: 0, ...m.wall }} />}
					{/* coloured light spilling on the wall around the frame */}
					<div style={{ position: 'absolute', left: OAT_ART.x - 260, top: OAT_ART.y - 220, width: OAT_ART.w + 520, height: OAT_ART.h + 440, background: m.rim, mixBlendMode: 'screen', opacity: reveal * breathe }} />
				</div>
				{/* soft cast shadow of the canvas on the wall */}
				<div style={{ ...box, left: OAT_ART.x + 10, top: OAT_ART.y + 14, boxShadow: '0 18px 34px rgba(0,0,0,0.35)', opacity: reveal }} />
				<div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, clipPath: `inset(${OAT_ART.y}px ${1080 - OAT_ART.x - OAT_ART.w * reveal}px ${1920 - OAT_ART.y - OAT_ART.h}px ${OAT_ART.x}px)` }}>
					<div style={{ position: 'absolute', inset: 0, filter: m.art }}>
						<Relief id={`room-${mood}`} color="vox4/N10.jpg" height="vox4/N10-h.png" w={1536} h={1024} relief={10} torch={torch} ambient={m.ambient} gain={m.gain} warm={m.warm} spec={0.55}
							style={{ transform: `translate(${OAT_ART.x}px, ${OAT_ART.y}px) scale(${s})` }} />
					</div>
					{/* bloom: blurred, saturated copy of the paint itself screened back on — the colours light up */}
					<Img src={staticFile('vox4/N10.jpg')} style={{ ...box, objectFit: 'cover', filter: 'blur(14px) saturate(1.8) brightness(1.25)', mixBlendMode: 'screen', opacity: m.bloom * breathe }} />
					{/* light pool across the canvas */}
					<div style={{ ...box, background: m.pool, mixBlendMode: 'screen', opacity: breathe }} />
				</div>
			</div>
		</div>
	);
};
export { MOODS };

// ------------------------------------------------------------------ small icons
export const Bookmark: React.FC<{ p: number; x: number; y: number; color: string }> = ({ p, x, y, color }) => (
	<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
		<Draw d={`M ${x - 110} ${y - 170} L ${x + 110} ${y - 170} L ${x + 110} ${y + 170} L ${x} ${y + 80} L ${x - 110} ${y + 170} Z`} p={p} color={color} width={14} len={1400} fill={p >= 1 ? color : 'none'} />
	</svg>
);
export const Bubble: React.FC<{ p: number; x: number; y: number; color: string }> = ({ p, x, y, color }) => (
	<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
		<Draw d={`M ${x - 200} ${y - 110} Q ${x - 200} ${y - 140} ${x - 170} ${y - 140} L ${x + 170} ${y - 140} Q ${x + 200} ${y - 140} ${x + 200} ${y - 110} L ${x + 200} ${y + 60} Q ${x + 200} ${y + 90} ${x + 170} ${y + 90} L ${x - 90} ${y + 90} L ${x - 150} ${y + 150} L ${x - 140} ${y + 90} L ${x - 170} ${y + 90} Q ${x - 200} ${y + 90} ${x - 200} ${y + 60} Z`} p={p} color={color} width={12} len={1700} />
	</svg>
);

export const onTwos = twos;

/** TornLabel placed by its CENTRE (VoxKit's TornLabel is top-left anchored). */
export const Tag: React.FC<React.ComponentProps<typeof TornLabel>> = (p) => <TornLabel {...p} x={p.x - p.w / 2} y={p.y - p.h / 2} />;

/** Headline scrim: keeps slam words legible over a painting (top band only, never over the hero band). */
export const Scrim: React.FC = () => (
	<div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 760, background: 'linear-gradient(rgba(13,10,8,0.78) 0%, rgba(13,10,8,0.55) 55%, rgba(13,10,8,0) 100%)' }} />
);
