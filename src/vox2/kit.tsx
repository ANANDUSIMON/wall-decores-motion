import React from 'react';
import { Easing, Img, interpolate, staticFile } from 'remotion';
import { loadFont } from '@remotion/fonts';
import { twos } from '../vox/VoxKit';
import { Pt, Room, disp } from './rooms';

// VOX-02 kit (docs/VOX-02-BIGGER-NOT-BETTER.md §4-5). Overlays animate on twos; photos stay smooth.

export const W = 1080;
export const H = 1920;
export const FPS = 30;

export const SERIF = 'Vox2Fraunces';
export const SERIF_I = 'Vox2FrauncesItalic';
export const BLACK = 'Vox2FrauncesBlack';
export const SANS = 'Vox2WorkSans';
export const CORM = 'Vox2Cormorant';
const F = (file: string) => staticFile(`fonts/vox/${file}`);
loadFont({ family: SERIF, url: F('fraunces-latin-400-normal.woff2'), weight: '400' });
loadFont({ family: SERIF, url: F('fraunces-latin-600-normal.woff2'), weight: '600' });
loadFont({ family: SERIF_I, url: F('fraunces-latin-400-italic.woff2'), weight: '400', style: 'italic' });
loadFont({ family: BLACK, url: F('fraunces-latin-900-normal.woff2'), weight: '900' });
loadFont({ family: SANS, url: F('work-sans-latin-500-normal.woff2'), weight: '500' });
loadFont({ family: CORM, url: F('cormorant-garamond-latin-500-normal.woff2'), weight: '500' });
loadFont({ family: CORM, url: F('cormorant-garamond-latin-600-normal.woff2'), weight: '600' });
loadFont({ family: SANS, url: F('work-sans-latin-600-normal.woff2'), weight: '600' });

export const C = {
	cream: '#e8dfd0',
	wallCream: '#f3ece0',
	ink: '#1b1511',
	orange: '#d85a30',
	emerald: '#1d9e75',
	gold: '#c8a870',
	rose: '#d4537e',
	sky: '#378add',
};
/** flat signature colour of each room's painting (k-means of the painting pixels) */
export const PAINT = { home: '#e6492c', living: '#cf370f', bedroom: '#b9aa92', spa: '#ac9c55', penthouse: '#f63502' };
/** brand card colours (sampled from the Wall Decores cover) */
export const BRAND = { cream: '#f6e5d1', creamEdge: '#f3e0c8', olive: '#2c2b08', olive2: '#312e15', coral: '#f8774f' };
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
/** a no-op 3D transform: makes Chrome place the layer at fractional pixels (2D transforms snap vertically) */
export const SUBPX = 'perspective(4000px) rotateY(0.001deg)';
/** sub-pixel glyph placement: stops letters snapping to whole pixels while a layer scales/drifts */
export const SMOOTH_TEXT: React.CSSProperties = {
	textRendering: 'geometricPrecision',
	WebkitFontSmoothing: 'antialiased',
	fontKerning: 'none',
	fontVariantLigatures: 'none',
};
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0..1 progress sampled on twos, eased. `f` is the local frame. */
export const prog = (f: number, start: number, dur: number) =>
	interpolate(twos(f), [start, start + dur], [0, 1], { ...clamp, easing: EASE });
/** smooth (every frame) eased progress, for photographs and camera moves */
export const smooth = (f: number, start: number, dur: number) =>
	interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: EASE });

// ---------------------------------------------------------------- backgrounds
export const CanvasBG: React.FC<{ variant?: 'cream' | 'ink'; f: number }> = ({ variant = 'cream', f }) => {
	const cream = variant === 'cream';
	const drift = f * 0.35; // ~1.5% over a shot
	return (
		<div style={{ position: 'absolute', inset: 0, background: cream ? C.cream : C.ink, overflow: 'hidden' }}>
			<Img
				src={staticFile('tot/img/linen.jpg')}
				style={{
					position: 'absolute',
					left: -200 - drift * 0.3,
					top: -100 - drift * 0.2,
					width: 2400 * 1.15,
					height: 1920 + 400,
					objectFit: 'cover',
					mixBlendMode: cream ? 'multiply' : 'soft-light',
					opacity: cream ? 0.55 : 0.35,
				}}
			/>
			<Img
				src={staticFile('weave-noise.png')}
				style={{
					position: 'absolute',
					inset: -60,
					width: W + 120,
					height: H + 120,
					objectFit: 'cover',
					filter: 'blur(40px)',
					mixBlendMode: 'multiply',
					opacity: cream ? 0.12 : 0.2,
				}}
			/>
			{cream && (
				<>
					<div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 26, background: 'linear-gradient(90deg, rgba(0,0,0,0.10), rgba(0,0,0,0))' }} />
					<div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 26, background: 'linear-gradient(270deg, rgba(0,0,0,0.10), rgba(0,0,0,0))' }} />
				</>
			)}
			<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.18) 100%)' }} />
		</div>
	);
};

export const Grain: React.FC<{ f: number }> = ({ f }) => {
	const seed = Math.floor(f / 2) % 7;
	return (
		<svg style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.06, pointerEvents: 'none' }} width={W} height={H}>
			<filter id={`v2g${seed}`}>
				<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} />
				<feColorMatrix type="saturate" values="0" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#v2g${seed})`} />
		</svg>
	);
};

// ---------------------------------------------------------------- type
/** Letters filled with a real painting. p: 0..1 entrance (outline 0-0.25, paint wipe 0.25-0.8, outline fade 0.8-1). */
export const PaintWord: React.FC<{
	text: string;
	size: number;
	tex?: string; // public path (texture fill), ignored when `fill` is given
	fill?: string; // flat colour fill
	texPos?: string;
	texSize?: string;
	p: number;
	outline: string;
	font?: string;
	style?: React.CSSProperties;
	track?: number;
	keepOutline?: number;
}> = ({ text, size, tex, fill, texPos = '50% 50%', texSize = 'cover', p, outline, font = BLACK, style, track = -0.02, keepOutline = 0 }) => {
	if (p <= 0) return null;
	const wipe = interpolate(p, [0.25, 0.8], [0, 100], clamp);
	const ol = Math.max(fill ? 0 : keepOutline, interpolate(p, [0, 0.05, 0.8, 1], [0, 1, 1, 0], clamp));
	const base: React.CSSProperties = {
		fontFamily: font,
		fontWeight: 900,
		fontSize: size,
		lineHeight: 1,
		letterSpacing: `${track}em`,
		whiteSpace: 'pre',
		textAlign: 'center',
		...SMOOTH_TEXT,
	};
	return (
		<div style={{ position: 'absolute', ...style }}>
			<div style={{ position: 'relative' }}>
				<div
					style={{
						...base,
						...(fill
							? { color: fill }
							: {
									color: 'transparent',
									backgroundImage: `url(${staticFile(tex as string)})`,
									backgroundSize: texSize,
									backgroundPosition: texPos,
									WebkitBackgroundClip: 'text',
									backgroundClip: 'text',
								}),
						clipPath: `inset(-20% ${100 - wipe}% -20% -5%)`,
						filter: 'drop-shadow(0 4px 0 rgba(0,0,0,0.22)) drop-shadow(0 10px 18px rgba(0,0,0,0.18))',
					}}
				>
					{text}
				</div>
				<div style={{ ...base, position: 'absolute', inset: 0, color: 'transparent', WebkitTextStroke: `4px ${outline}`, opacity: ol }}>{text}</div>
			</div>
		</div>
	);
};

/** Big solid word painted on a wall (used inside a room's wall layer). */
export const WallWord: React.FC<{ text: string; size: number; x: number; baseline: number; color: string; opacity?: number; track?: number }> = ({
	text,
	size,
	x,
	baseline,
	color,
	opacity = 0.92,
	track = -0.02,
}) => (
	<div
		style={{
			position: 'absolute',
			left: x - 2000,
			width: 4000,
			top: baseline - size * 0.8,
			fontFamily: BLACK,
			fontWeight: 900,
			fontSize: size,
			lineHeight: 1,
			letterSpacing: `${track}em`,
			textAlign: 'center',
			color,
			opacity,
			whiteSpace: 'pre',
			mixBlendMode: 'normal',
		}}
	>
		{text}
	</div>
);

export const Serif: React.FC<{ children: React.ReactNode; size: number; color: string; italic?: boolean; style?: React.CSSProperties }> = ({
	children,
	size,
	color,
	italic,
	style,
}) => (
	<div style={{ position: 'absolute', fontFamily: italic ? SERIF_I : SERIF, fontStyle: italic ? 'italic' : 'normal', fontWeight: 400, fontSize: size, color, lineHeight: 1.05, whiteSpace: 'pre', ...SMOOTH_TEXT, ...style }}>
		{children}
	</div>
);

// ---------------------------------------------------------------- 3D room (2.5D parallax)
export const K_MOVE = [1, 1.6, 2.6];
export const K_SCALE = [1, 1.25, 1.75];

export type Cam = { t: number; vx: number; vy: number; grow: number; dur: number; focal: Pt; over?: number };
const layerStyle = (cam: Cam, i: number): React.CSSProperties => {
	const k = K_MOVE[i];
	const g = (cam.over ?? 1.06) + cam.grow * K_SCALE[i] * Math.min(1, cam.t / cam.dur);
	return {
		position: 'absolute',
		inset: 0,
		transform: SUBPX, // 3D path: moves in true sub-pixels instead of snapping to whole pixels (that snapping read as vibrating type)
		translate: `${cam.vx * cam.t * k}px ${cam.vy * cam.t * k}px`,
		scale: String(g),
		transformOrigin: `${cam.focal[0]}px ${cam.focal[1]}px`,
	};
};

/** Photo laid out at display scale. */
const Photo: React.FC<{ src: string; r: { s: number; offY: number; srcW: number; srcH: number }; style?: React.CSSProperties }> = ({ src, r, style }) => (
	<Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: -r.offY, width: r.srcW * r.s, height: r.srcH * r.s, ...style }} />
);

/**
 * Room in up to 3 depth layers. `wall` renders on the wall plane (behind the painting),
 * `onArt` moves with the painting layer (measurement graphics), `front` sits above furniture
 * but still moves with the painting (so brackets stay locked to the frame).
 */
export const Room3D: React.FC<{
	room: Room | (Room & { bg?: string });
	cam: Cam;
	wall?: React.ReactNode;
	onArt?: React.ReactNode;
	art?: React.ReactNode; // replaces the painting layer (home room: our composited canvas)
	front?: React.ReactNode;
	layered?: boolean;
	filter?: string;
}> = ({ room, cam, wall, onArt, art, front, layered = true, filter }) => {
	const has = layered && !!room.bg && !!room.fg;
	if (!has) {
		return (
			<div style={{ position: 'absolute', inset: 0, overflow: 'hidden', filter }}>
				<div style={layerStyle(cam, 1)}>
					<Photo src={room.src} r={room} />
					{wall}
					{art}
					{onArt}
					{front}
				</div>
			</div>
		);
	}
	const q = room.quad.map((p) => disp(room, p));
	return (
		<div style={{ position: 'absolute', inset: 0, overflow: 'hidden', filter }}>
			<div style={layerStyle(cam, 0)}>
				<Photo src={room.bg as string} r={room} />
				{wall}
			</div>
			<div style={layerStyle(cam, 1)}>
				{art ??
					(room.art && (
						<Img
							src={staticFile(room.art)}
							style={{ position: 'absolute', left: q[0][0], top: q[0][1], width: q[2][0] - q[0][0], height: q[2][1] - q[0][1] }}
						/>
					))}
				{onArt}
			</div>
			<div style={layerStyle(cam, 2)}>
				<Img
					src={staticFile(room.fg as string)}
					style={{ position: 'absolute', left: 0, top: -room.offY, width: room.srcW * room.s, height: room.srcH * room.s, filter: 'drop-shadow(10px 18px 14px rgba(0,0,0,0.22))' }}
				/>
			</div>
			{front && <div style={layerStyle(cam, 1)}>{front}</div>}
		</div>
	);
};

/** Our composited canvas: oak float frame, shadow gap, wall shadow. Rect in display px. */
export const FramedCanvas: React.FC<{ x0: number; y0: number; w: number; h: number; src: string; reveal?: number; light?: string }> = ({
	x0,
	y0,
	w,
	h,
	src,
	reveal = 1,
	light,
}) => {
	const fw = Math.max(5, w * 0.021);
	return (
		<div style={{ position: 'absolute', left: x0, top: y0, width: w, height: h }}>
			<div style={{ position: 'absolute', inset: 0, boxShadow: '6px 12px 22px rgba(40,25,10,0.30)', background: '#6d4c2f', opacity: reveal > 0 ? 1 : 0 }} />
			<div style={{ position: 'absolute', inset: 0, border: `${fw}px solid #9b7148`, boxSizing: 'border-box', opacity: reveal > 0 ? 1 : 0 }} />
			<div style={{ position: 'absolute', inset: fw, background: '#1c140e' }} />
			<div style={{ position: 'absolute', inset: fw + 3, overflow: 'hidden', clipPath: brushClip(reveal) }}>
				<Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				{light && (
					<Img src={staticFile(light)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', mixBlendMode: 'soft-light', opacity: 0.35 }} />
				)}
				<div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,240,215,0.16), rgba(0,0,0,0) 45%, rgba(0,0,0,0.12))' }} />
			</div>
		</div>
	);
};

/** Bristle-edged left-to-right brush reveal as a CSS polygon (percent units). */
export const brushClip = (p: number) => {
	if (p >= 1) return 'none';
	if (p <= 0) return 'polygon(0 0, 0 0, 0 100%, 0 100%)';
	const pts: string[] = ['0% 0%'];
	const n = 24;
	const head = p * 118 - 12;
	for (let i = 0; i <= n; i++) {
		const y = (i / n) * 100;
		const jag = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
		const x = Math.max(0, Math.min(100, head - jag * 12 - Math.sin(i * 1.7) * 3));
		pts.push(`${x}% ${y}%`);
	}
	pts.push('0% 100%');
	return `polygon(${pts.join(',')})`;
};

// ---------------------------------------------------------------- measuring (precision layer)
const Svg: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
		{children}
	</svg>
);

/** Four L-brackets that snap onto the painting's corners (on twos, 6% overshoot). */
export const Brackets: React.FC<{ q: Pt[]; f: number; start: number; color?: string; arm?: number }> = ({ q, f, start, color = C.gold, arm = 38 }) => {
	const cx = (q[0][0] + q[2][0]) / 2;
	const cy = (q[0][1] + q[2][1]) / 2;
	const order = [0, 1, 2, 3];
	return (
		<Svg>
			{order.map((i) => {
				const s0 = start + i * 2;
				const tf = twos(f) - s0;
				if (tf < 0) return null;
				const p = Math.min(1, tf / 4);
				const over = tf >= 4 && tf < 6 ? 1.06 : 1;
				const d = (1 - p) * 40 * over;
				const [x, y] = q[i];
				const sx = Math.sign(x - cx) || 1;
				const sy = Math.sign(y - cy) || 1;
				const px = x + sx * (d + (over > 1 ? 3 : 0));
				const py = y + sy * (d + (over > 1 ? 3 : 0));
				return (
					<path
						key={i}
						d={`M ${px - sx * arm} ${py + sy * 6} L ${px + sx * 6} ${py + sy * 6} L ${px + sx * 6} ${py - sy * arm}`.replace(/NaN/g, '0')}
						transform={`rotate(0)`}
						fill="none"
						stroke={color}
						strokeWidth={4}
						strokeLinecap="square"
						opacity={p}
						style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' }}
					/>
				);
			})}
		</Svg>
	);
};

export const LabelPill: React.FC<{ x: number; y: number; text: string; s?: number; dark?: boolean; size?: number }> = ({ x, y, text, s = 1, dark, size = 34 }) => (
	<div
		style={{
			position: 'absolute',
			left: x,
			top: y,
			translate: '-50% -50%',
			scale: String(s),
			background: dark ? C.ink : C.gold,
			color: dark ? C.gold : C.ink,
			fontFamily: SANS,
			fontWeight: 600,
			fontSize: size,
			fontVariantNumeric: 'tabular-nums',
			letterSpacing: 1.5,
			padding: `${size * 0.22}px ${size * 0.5}px ${size * 0.26}px`,
			borderRadius: 8,
			whiteSpace: 'nowrap',
			boxShadow: '0 3px 10px rgba(0,0,0,0.3)',
		}}
	>
		{text}
	</div>
);

/** Architectural dimension line with end ticks + label. mode 'center' grows from the middle, 'ltr' from the left. */
export const DimLine: React.FC<{
	a: Pt;
	b: Pt;
	label: string;
	f: number;
	start: number;
	mode?: 'center' | 'ltr';
	color?: string;
	labelOffset?: Pt;
	dur?: number;
	open?: boolean; // arrows instead of ticks (line runs off-frame)
	labelSize?: number;
}> = ({ a, b, label, f, start, mode = 'center', color = C.gold, labelOffset = [0, 0], dur = 8, open, labelSize }) => {
	const p = prog(f, start, dur);
	if (p <= 0) return null;
	const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	const A: Pt = mode === 'center' ? [m[0] + (a[0] - m[0]) * p, m[1] + (a[1] - m[1]) * p] : a;
	const B: Pt = mode === 'center' ? [m[0] + (b[0] - m[0]) * p, m[1] + (b[1] - m[1]) * p] : [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
	const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
	const nx = -Math.sin(ang) * 14;
	const ny = Math.cos(ang) * 14;
	const done = p >= 1;
	const lp = prog(f, start + dur, 4);
	return (
		<>
			<Svg>
				<g style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.55))' }}>
					<line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke={color} strokeWidth={3} />
					{done && !open && (
						<>
							<line x1={a[0] - nx} y1={a[1] - ny} x2={a[0] + nx} y2={a[1] + ny} stroke={color} strokeWidth={3} />
							<line x1={b[0] - nx} y1={b[1] - ny} x2={b[0] + nx} y2={b[1] + ny} stroke={color} strokeWidth={3} />
						</>
					)}
					{done && open && (
						<>
							<path d={`M ${a[0] + 22} ${a[1] - 12} L ${a[0]} ${a[1]} L ${a[0] + 22} ${a[1] + 12}`} fill="none" stroke={color} strokeWidth={3} />
							<path d={`M ${b[0] - 22} ${b[1] - 12} L ${b[0]} ${b[1]} L ${b[0] - 22} ${b[1] + 12}`} fill="none" stroke={color} strokeWidth={3} />
						</>
					)}
				</g>
			</Svg>
			{lp > 0 && <LabelPill x={m[0] + labelOffset[0]} y={m[1] + labelOffset[1]} text={label} s={0.6 + 0.4 * lp} size={labelSize} />}
		</>
	);
};

/** Laser level: a thin bright line drawn across, smooth (a laser doesn't step). */
export const Laser: React.FC<{ a: Pt; b: Pt; f: number; start: number; dur?: number; hold?: number }> = ({ a, b, f, start, dur = 10, hold = 40 }) => {
	const p = smooth(f, start, dur);
	if (p <= 0) return null;
	const fade = 1 - prog(f, start + dur + hold, 6);
	if (fade <= 0) return null;
	const B: Pt = [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
	return (
		<Svg>
			<g opacity={fade}>
				<line x1={a[0]} y1={a[1]} x2={B[0]} y2={B[1]} stroke={C.orange} strokeWidth={12} opacity={0.3} style={{ filter: 'blur(4px)' }} />
				<line x1={a[0]} y1={a[1]} x2={B[0]} y2={B[1]} stroke="#ff8a5c" strokeWidth={2.5} />
				{p < 1 && <circle cx={B[0]} cy={B[1]} r={7} fill="#fff1e6" style={{ filter: 'drop-shadow(0 0 8px #ff6a3a)' }} />}
			</g>
		</Svg>
	);
};

export const Crosshair: React.FC<{ c: Pt; f: number; start: number; value: number; label?: string }> = ({ c, f, start, value, label = 'CENTRE' }) => {
	const p = prog(f, start, 4);
	if (p <= 0) return null;
	const v = interpolate(twos(f), [start, start + 10], [0, value], { ...clamp, easing: EASE });
	const s = 30 * p;
	return (
		<>
			<Svg>
				<g stroke={C.gold} strokeWidth={3} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))' }}>
					<line x1={c[0] - s} y1={c[1]} x2={c[0] + s} y2={c[1]} />
					<line x1={c[0]} y1={c[1] - s} x2={c[0]} y2={c[1] + s} />
					<circle cx={c[0]} cy={c[1]} r={10 * p} fill="none" />
				</g>
			</Svg>
			<LabelPill x={c[0]} y={c[1] + 64} text={`${label} ${v.toFixed(1)} IN`} dark size={30} />
		</>
	);
};

/** Ratio counter: paint-filled numerals, counts on twos, 1-frame flash on landing. */
export const Ratio: React.FC<{
	f: number;
	start: number;
	from?: number;
	to: number;
	size: number;
	tex?: string;
	fill?: string;
	texPos?: string;
	x: number;
	y: number;
	dur?: number;
	outline?: string;
	panel?: boolean;
	keepOutline?: number;
}> = ({ f, start, from = 0, to, size, tex, fill, texPos, x, y, dur = 14, outline = C.ink, panel, keepOutline = 0 }) => {
	if (f < start) return null;
	const v = Math.round(interpolate(twos(f), [start, start + dur], [from, to], { ...clamp, easing: Easing.out(Easing.cubic) }));
	const flash = f >= start + dur && f < start + dur + 2;
	return (
		<div style={{ position: 'absolute', left: x, top: y, translate: '-50% -50%', ...(panel ? { background: C.ink, padding: `${size * 0.12}px ${size * 0.18}px ${size * 0.16}px`, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.35)' } : {}) }}>
			<PaintWord text={`${v}%`} size={size} tex={tex} fill={fill} texPos={texPos} p={1} outline={outline} font={BLACK} keepOutline={keepOutline} style={{ position: 'relative' }} />
			{flash && (
				<div style={{ position: 'absolute', inset: 0, fontFamily: BLACK, fontWeight: 900, fontSize: size, lineHeight: 1, color: 'rgba(255,255,255,0.6)', textAlign: 'center', letterSpacing: '-0.02em' }}>
					{`${v}%`}
				</div>
			)}
		</div>
	);
};

/** Dashed planned-canvas outline, drawn around its perimeter (p, on twos) then faded. */
export const DashedRect: React.FC<{ x0: number; y0: number; x1: number; y1: number; p: number; fade?: number; id: string }> = ({ x0, y0, x1, y1, p, fade = 1, id }) => {
	if (p <= 0 || fade <= 0) return null;
	const per = 2 * (x1 - x0 + y1 - y0);
	const d = `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`;
	return (
		<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={W} height={H}>
			<defs>
				<mask id={`dm${id}`} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}>
					<path d={d} fill="none" stroke="white" strokeWidth={14} strokeDasharray={`${per * p} ${per + 10}`} />
				</mask>
			</defs>
			<rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={`rgba(200,168,112,${0.12 * p * fade})`} />
			<path d={d} fill="none" stroke={C.gold} strokeWidth={4} strokeDasharray="18 12" opacity={fade} mask={`url(#dm${id})`} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.4))' }} />
		</svg>
	);
};

/** Thin line drawing of a standing person, `hPx` tall, feet at (x, y). p: draw-on 0..1. */
export const Person: React.FC<{ x: number; y: number; hPx: number; p: number; label: string; opacity?: number }> = ({ x, y, hPx, p, label, opacity = 1 }) => {
	if (p <= 0) return null;
	const u = hPx / 64; // 1 inch
	const head = 4.6 * u;
	const d = [
		`M ${x - 4 * u} ${y} L ${x - 3 * u} ${y - 31 * u} L ${x} ${y - 33 * u} L ${x + 3 * u} ${y - 31 * u} L ${x + 4 * u} ${y}`,
		`M ${x - 3.2 * u} ${y - 31 * u} L ${x - 4.2 * u} ${y - 50 * u} Q ${x} ${y - 53.5 * u} ${x + 4.2 * u} ${y - 50 * u} L ${x + 3.2 * u} ${y - 31 * u}`,
		`M ${x - 4.2 * u} ${y - 50 * u} L ${x - 5.6 * u} ${y - 35 * u} L ${x - 5 * u} ${y - 28 * u}`,
		`M ${x + 4.2 * u} ${y - 50 * u} L ${x + 5.6 * u} ${y - 35 * u} L ${x + 5 * u} ${y - 28 * u}`,
	];
	const len = hPx * 1.6;
	return (
		<>
			<Svg>
				<g fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={0.85 * opacity}>
					{d.map((s, i) => (
						<path key={i} d={s} strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
					))}
					<circle cx={x} cy={y - 59.4 * u} r={head} strokeDasharray={head * 6.3} strokeDashoffset={head * 6.3 * (1 - p)} />
					{/* height marker */}
					<line x1={x + 9 * u} y1={y} x2={x + 9 * u} y2={y - 64 * u} stroke={C.gold} strokeDasharray="6 5" opacity={p} />
				</g>
			</Svg>
			{p >= 1 && <LabelPill x={x + 9 * u} y={y - 64 * u - 26} text={label} size={26} dark />}
		</>
	);
};

/** Feathered spotlight: darken everything except a rect. */
export const SpotMask: React.FC<{ x0: number; y0: number; x1: number; y1: number; a: number; id: string }> = ({ x0, y0, x1, y1, a, id }) => {
	if (a <= 0) return null;
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={W} height={H}>
			<defs>
				<filter id={`fb${id}`}>
					<feGaussianBlur stdDeviation={18} />
				</filter>
				<mask id={`m${id}`}>
					<rect width={W} height={H} fill="white" />
					<rect x={x0 - 10} y={y0 - 10} width={x1 - x0 + 20} height={y1 - y0 + 20} fill="black" filter={`url(#fb${id})`} />
				</mask>
			</defs>
			<rect width={W} height={H} fill={`rgba(18,12,8,${0.5 * a})`} mask={`url(#m${id})`} />
		</svg>
	);
};

/** Tape measure blade pulled across the screen. */
export const Tape: React.FC<{ y: number; p: number; pxPerIn?: number }> = ({ y, p, pxPerIn = 20 }) => {
	if (p <= 0) return null;
	const x0 = 40;
	const len = (W - 40) * p;
	const ticks: React.ReactNode[] = [];
	for (let i = 0; i * pxPerIn <= len; i++) {
		const x = x0 + i * pxPerIn;
		const big = i % 12 === 0;
		const mid = i % 6 === 0;
		ticks.push(<line key={i} x1={x} y1={y - 36} x2={x} y2={y - 36 + (big ? 34 : mid ? 24 : 14)} stroke={C.ink} strokeWidth={big ? 3 : 2} />);
		if (i % 4 === 0 && i > 0)
			ticks.push(
				<text key={`t${i}`} x={x} y={y + 28} textAnchor="middle" fontFamily={SANS} fontWeight={600} fontSize={i % 12 === 0 ? 26 : 18} fill={i % 12 === 0 ? C.orange : C.ink}>
					{i}
				</text>,
			);
	}
	return (
		<svg style={{ position: 'absolute', left: 0, top: 0 }} width={W} height={H}>
			<rect x={x0} y={y - 40} width={len} height={80} rx={6} fill="#e3b64a" style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.3))' }} />
			<rect x={x0} y={y - 40} width={len} height={80} rx={6} fill="url(#tapeShade)" />
			<defs>
				<linearGradient id="tapeShade" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="rgba(255,255,255,0.35)" />
					<stop offset="0.5" stopColor="rgba(255,255,255,0)" />
					<stop offset="1" stopColor="rgba(0,0,0,0.18)" />
				</linearGradient>
			</defs>
			{ticks}
			<rect x={x0 + len - 6} y={y - 48} width={14} height={96} rx={3} fill="#8c8f93" />
		</svg>
	);
};

export const Macro: React.FC<{ from: Pt; to: Pt; p: number; text: string }> = ({ from, to, p, text }) => {
	if (p <= 0) return null;
	const B: Pt = [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p];
	return (
		<>
			<Svg>
				<g stroke={C.gold} strokeWidth={3} style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.7))' }}>
					<line x1={from[0] - 18} y1={from[1] - 14} x2={from[0] + 18} y2={from[1] - 14} />
					<line x1={from[0] - 18} y1={from[1] + 14} x2={from[0] + 18} y2={from[1] + 14} />
					<circle cx={from[0]} cy={from[1]} r={5} fill={C.gold} />
					<line x1={from[0]} y1={from[1]} x2={B[0]} y2={B[1]} />
				</g>
			</Svg>
			{p >= 1 && <LabelPill x={to[0]} y={to[1]} text={text} dark size={40} />}
		</>
	);
};
