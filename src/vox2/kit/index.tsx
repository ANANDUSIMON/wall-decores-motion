import React from 'react';
import { Img, interpolate, staticFile } from 'remotion';
import { twos } from '../../vox/VoxKit';
import { strokePath } from '../../ToT/brush';
import { SERIF, SERIF_I, SANS } from '../fonts';

export const C = {
	cream: '#e8dfd0',
	creamText: '#f3ece0',
	ink: '#1b1511',
	orange: '#d85a30',
	emerald: '#1d9e75',
	gold: '#c8a870',
	rose: '#d4537e',
	sky: '#378add',
};

const ease = (t: number) => {
	// cubic-bezier(.22,1,.36,1) approximation
	const c = Math.min(1, Math.max(0, t));
	return 1 - Math.pow(1 - c, 3);
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0..1 progress of `frame` across [a,b], optionally sampled on twos. */
export const prog = (frame: number, a: number, b: number, onTwos = true) => {
	const f = onTwos ? twos(frame) : frame;
	return clamp01((f - a) / Math.max(1, b - a));
};

// ---------------------------------------------------------------- CanvasBG
export const CanvasBG: React.FC<{ variant: 'cream' | 'ink'; drift?: number; frame?: number }> = ({ variant, drift = 0, frame = 0 }) => {
	const base = variant === 'cream' ? C.cream : C.ink;
	return (
		<div style={{ position: 'absolute', inset: 0, background: base, overflow: 'hidden' }}>
			<Img
				src={staticFile('tot/img/linen.jpg')}
				style={{
					position: 'absolute',
					left: -40 - drift * frame * 0.015,
					top: -40,
					width: '112%',
					height: '112%',
					objectFit: 'cover',
					mixBlendMode: variant === 'cream' ? 'multiply' : 'soft-light',
					opacity: variant === 'cream' ? 0.55 : 0.35,
				}}
			/>
			<Img
				src={staticFile('weave-noise.png')}
				style={{ position: 'absolute', inset: -20, width: 'calc(100% + 40px)', height: 'calc(100% + 40px)', objectFit: 'cover', mixBlendMode: 'multiply', opacity: 0.12, filter: 'blur(40px)' }}
			/>
			{variant === 'cream' && (
				<>
					<div style={{ position: 'absolute', left: 0, top: 0, width: 26, height: '100%', background: 'rgba(0,0,0,0.08)' }} />
					<div style={{ position: 'absolute', right: 0, top: 0, width: 26, height: '100%', background: 'rgba(0,0,0,0.08)' }} />
				</>
			)}
			<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.18) 100%)' }} />
		</div>
	);
};

// ---------------------------------------------------------------- PaintWord
export const PaintWord: React.FC<{
	text: string;
	size: number;
	x: number;
	y: number;
	texSrc: string;
	texCrop?: { x: number; y: number; w: number; h: number };
	start: number;
	frame: number;
	weight?: number;
}> = ({ text, size, x, y, texSrc, texCrop, start, frame, weight = 900 }) => {
	const pOutline = prog(frame, start, start + 4);
	const pPaint = prog(frame, start + 4, start + 12);
	const pFadeOutline = prog(frame, start + 12, start + 16);
	const scale = interpolate(ease(prog(frame, start, start + 10)), [0, 1], [0.92, 1]);
	const common: React.CSSProperties = {
		position: 'absolute',
		left: x,
		top: y,
		transform: `translate(-50%,-50%) scale(${scale})`,
		fontFamily: SERIF,
		fontWeight: weight,
		fontSize: size,
		textTransform: 'uppercase',
		letterSpacing: -size * 0.02,
		whiteSpace: 'nowrap',
	};
	const bg = texCrop
		? { backgroundImage: `url(${staticFile(texSrc)})`, backgroundSize: `${texCrop.w}px ${texCrop.h}px`, backgroundPosition: `-${texCrop.x}px -${texCrop.y}px` }
		: { backgroundImage: `url(${staticFile(texSrc)})`, backgroundSize: 'cover', backgroundPosition: 'center' };
	return (
		<div style={common}>
			<span
				style={{
					...bg,
					backgroundClip: 'text',
					WebkitBackgroundClip: 'text',
					color: 'transparent',
					filter: 'drop-shadow(2px 3px 0 rgba(0,0,0,0.25))',
					clipPath: `inset(0 ${(1 - pPaint) * 100}% 0 0)`,
				}}
			>
				{text}
			</span>
			{pFadeOutline < 1 && (
				<span
					style={{
						position: 'absolute',
						inset: 0,
						color: 'transparent',
						WebkitTextStroke: `4px rgba(216,90,48,${pOutline * (1 - pFadeOutline)})`,
					}}
				>
					{text}
				</span>
			)}
		</div>
	);
};

// ---------------------------------------------------------------- DepthWord (plain wall text — depth comes from layer order)
export const WallWord: React.FC<{ text: string; size: number; x: number; y: number; color?: string; lines?: string[] }> = ({ text, size, x, y, color = C.creamText, lines }) => (
	<div style={{ position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
		{(lines ?? [text]).map((ln, i) => (
			<div
				key={i}
				style={{
					fontFamily: SERIF,
					fontWeight: 900,
					fontSize: size,
					textTransform: 'uppercase',
					letterSpacing: -size * 0.02,
					color,
					opacity: 0.92,
					whiteSpace: 'nowrap',
					lineHeight: 1.02,
				}}
			>
				{ln}
			</div>
		))}
	</div>
);

// ---------------------------------------------------------------- Measuring kit
export const LaserLevel: React.FC<{ x0: number; x1: number; y: number; start: number; frame: number; vertical?: boolean; y1?: number }> = ({ x0, x1, y, start, frame, vertical, y1 }) => {
	const p = ease(prog(frame, start, start + 10, false));
	const fade = prog(frame, start + 16, start + 22);
	if (vertical && y1 !== undefined) {
		const cy = y + (y1 - y) * p;
		return (
			<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
				<line x1={x0} y1={y} x2={x0} y2={cy} stroke={C.orange} strokeWidth={2} opacity={1 - fade} />
				<circle cx={x0} cy={y} r={5} fill={C.orange} opacity={1 - fade} />
			</svg>
		);
	}
	const cx = x0 + (x1 - x0) * p;
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
			<line x1={x0} y1={y} x2={cx} y2={y} stroke={C.orange} strokeWidth={2} opacity={1 - fade} style={{ filter: `drop-shadow(0 0 6px ${C.orange})` }} />
			<circle cx={cx} cy={y} r={5} fill="#fff" opacity={(1 - fade) * 0.9} />
		</svg>
	);
};

export const CornerBrackets: React.FC<{ x0: number; y0: number; x1: number; y1: number; start: number; frame: number }> = ({ x0, y0, x1, y1, start, frame }) => {
	const arm = 36;
	const corners = [
		{ cx: x0, cy: y0, dx: 1, dy: 1 },
		{ cx: x1, cy: y0, dx: -1, dy: 1 },
		{ cx: x1, cy: y1, dx: -1, dy: -1 },
		{ cx: x0, cy: y1, dx: 1, dy: -1 },
	];
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
			{corners.map((c, i) => {
				const t = ease(prog(frame, start + i * 2, start + i * 2 + 4, false));
				const ox = (1 - t) * 40 * c.dx;
				const oy = (1 - t) * 40 * c.dy;
				return (
					<g key={i} opacity={t} style={{ transform: `translate(${ox}px, ${oy}px)` }}>
						<path d={`M ${c.cx} ${c.cy + arm * c.dy} L ${c.cx} ${c.cy} L ${c.cx + arm * c.dx} ${c.cy}`} fill="none" stroke={C.gold} strokeWidth={3} />
					</g>
				);
			})}
		</svg>
	);
};

export const Crosshair: React.FC<{ x: number; y: number; label: string; start: number; frame: number }> = ({ x, y, label, start, frame }) => {
	const p = ease(prog(frame, start, start + 4));
	return (
		<>
			<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920} opacity={p}>
				<line x1={x - 30} y1={y} x2={x + 30} y2={y} stroke={C.gold} strokeWidth={2} />
				<line x1={x} y1={y - 30} x2={x} y2={y + 30} stroke={C.gold} strokeWidth={2} />
			</svg>
			<div style={{ position: 'absolute', left: x, top: y + 36, transform: 'translateX(-50%)', opacity: p, background: C.gold, color: C.ink, fontFamily: SANS, fontWeight: 600, fontSize: 22, padding: '4px 12px', borderRadius: 20, whiteSpace: 'nowrap' }}>
				{label}
			</div>
		</>
	);
};

export const DimLine: React.FC<{ x0: number; x1: number; y: number; label: string; start: number; frame: number; vertical?: boolean; y1?: number }> = ({ x0, x1, y, label, start, frame, vertical, y1 }) => {
	const p = ease(prog(frame, start, start + 8));
	const labelP = prog(frame, start + 4, start + 8);
	if (vertical && y1 !== undefined) {
		const my = (y + y1) / 2;
		const cy0 = my - ((my - y) * p);
		const cy1 = my + ((y1 - my) * p);
		return (
			<>
				<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
					<line x1={x0} y1={cy0} x2={x0} y2={cy1} stroke={C.gold} strokeWidth={2} />
					<line x1={x0 - 7} y1={cy0} x2={x0 + 7} y2={cy0} stroke={C.gold} strokeWidth={2} />
					<line x1={x0 - 7} y1={cy1} x2={x0 + 7} y2={cy1} stroke={C.gold} strokeWidth={2} />
				</svg>
				<div style={{ position: 'absolute', left: x0 + 14, top: my, transform: `translateY(-50%) scale(${0.6 + 0.4 * labelP})`, opacity: labelP, background: C.ink, color: C.gold, fontFamily: SANS, fontWeight: 600, fontSize: 24, padding: '3px 10px', borderRadius: 16, whiteSpace: 'nowrap' }}>
					{label}
				</div>
			</>
		);
	}
	const mx = (x0 + x1) / 2;
	const cx0 = mx - (mx - x0) * p;
	const cx1 = mx + (x1 - mx) * p;
	return (
		<>
			<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
				<line x1={cx0} y1={y} x2={cx1} y2={y} stroke={C.gold} strokeWidth={2} />
				<line x1={cx0} y1={y - 7} x2={cx0} y2={y + 7} stroke={C.gold} strokeWidth={2} />
				<line x1={cx1} y1={y - 7} x2={cx1} y2={y + 7} stroke={C.gold} strokeWidth={2} />
			</svg>
			<div style={{ position: 'absolute', left: mx, top: y - 18, transform: `translate(-50%,-100%) scale(${0.6 + 0.4 * labelP})`, opacity: labelP, background: C.gold, color: C.ink, fontFamily: SANS, fontWeight: 600, fontSize: 24, padding: '3px 10px', borderRadius: 16, whiteSpace: 'nowrap' }}>
				{label}
			</div>
		</>
	);
};

export const RatioCounter: React.FC<{ x: number; y: number; size: number; from: number; to: number; start: number; frame: number; texSrc: string }> = ({ x, y, size, from, to, start, frame, texSrc }) => {
	const p = ease(prog(frame, start, start + 14));
	const val = Math.round(from + (to - from) * p);
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				transform: 'translate(-50%,-50%)',
				fontFamily: SANS,
				fontWeight: 600,
				fontSize: size,
				fontVariantNumeric: 'tabular-nums',
				backgroundImage: `url(${staticFile(texSrc)})`,
				backgroundSize: 'cover',
				backgroundPosition: 'center',
				backgroundClip: 'text',
				WebkitBackgroundClip: 'text',
				color: 'transparent',
				filter: 'drop-shadow(1px 2px 0 rgba(0,0,0,0.25))',
				whiteSpace: 'nowrap',
			}}
		>
			{val}%
		</div>
	);
};

export const VerdictTag: React.FC<{ x: number; y: number; ok: boolean; start: number; frame: number }> = ({ x, y, ok, start, frame }) => {
	const t = ease(prog(frame, start, start + 6));
	if (t <= 0) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				transform: `translate(-50%,-50%) rotate(${ok ? 2 : -2}deg) scale(${t})`,
				background: ok ? C.emerald : C.orange,
				color: '#fff',
				fontFamily: SANS,
				fontWeight: 600,
				fontSize: 26,
				padding: '8px 18px',
				borderRadius: 4,
				whiteSpace: 'nowrap',
				opacity: t,
			}}
		>
			{ok ? '✓ RIGHT SIZE' : '✕ TOO SMALL'}
		</div>
	);
};

export const TapeMeasure: React.FC<{ y: number; start: number; frame: number; inches?: number }> = ({ y, start, frame, inches = 48 }) => {
	const p = ease(prog(frame, start, start + 18, false));
	const pxPerIn = 20;
	const w = inches * pxPerIn;
	const ticks = [];
	for (let i = 0; i <= inches; i++) {
		ticks.push(
			<line key={i} x1={i * pxPerIn} y1={0} x2={i * pxPerIn} y2={i % 12 === 0 ? 22 : 12} stroke="#1b1511" strokeWidth={i % 12 === 0 ? 2 : 1} />
		);
	}
	return (
		<div style={{ position: 'absolute', left: 40, top: y, width: w, height: 40, overflow: 'visible', clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` }}>
			<svg width={w} height={40}>
				<rect x={0} y={0} width={w} height={30} fill={C.gold} />
				{ticks}
			</svg>
		</div>
	);
};

// ---------------------------------------------------------------- 3D layer spread
export const LayerSpread3D: React.FC<{
	bg: string;
	art?: { src: string; x: number; y: number; w: number; h: number };
	fg: string;
	start: number;
	frame: number;
}> = ({ bg, art, fg, start, frame }) => {
	const spread = ease(prog(frame, start + 2, start + 26, false));
	const collapse = ease(prog(frame, start + 45, start + 59, false));
	const k = spread * (1 - collapse);
	const rotY = -32 * k;
	const rotX = 8 * k;
	const z = (base: number) => base * k;
	const labelP = (a: number) => prog(frame, start + a, start + a + 4);
	return (
		<div style={{ position: 'absolute', inset: 0, perspective: 1800 }}>
			<div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${rotY}deg) rotateX(${rotX}deg)` }}>
				<div style={{ position: 'absolute', inset: 0, transform: `translateZ(${z(-500)}px)` }}>
					<Img src={staticFile(bg)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
				{art && (
					<div style={{ position: 'absolute', left: art.x, top: art.y, width: art.w, height: art.h, transform: `translateZ(${z(0)}px)`, boxShadow: '0 18px 30px rgba(0,0,0,0.35)' }}>
						<Img src={staticFile(art.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
					</div>
				)}
				<div style={{ position: 'absolute', inset: 0, transform: `translateZ(${z(420)}px)` }}>
					<Img src={staticFile(fg)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
				</div>
			</div>
			{[
				{ a: 14, x: 140, y: 420, t: 'the wall' },
				{ a: 20, x: 540, y: 700, t: 'the painting' },
				{ a: 26, x: 820, y: 1300, t: 'your sofa' },
			].map((l, i) => (
				<div key={i} style={{ position: 'absolute', left: l.x, top: l.y, fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 50, color: C.gold, opacity: labelP(l.a) * (1 - collapse) }}>
					{l.t}
				</div>
			))}
		</div>
	);
};

// ---------------------------------------------------------------- Macro callout
export const MacroCallout: React.FC<{ x: number; y: number; label: string; start: number; frame: number }> = ({ x, y, label, start, frame }) => {
	const p = ease(prog(frame, start, start + 8));
	if (p <= 0) return null;
	return (
		<>
			<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920} opacity={p}>
				<line x1={x} y1={y} x2={x + 120} y2={y - 60} stroke={C.gold} strokeWidth={2} />
				<line x1={x - 10} y1={y - 16} x2={x - 10} y2={y + 16} stroke={C.gold} strokeWidth={2} />
				<line x1={x + 10} y1={y - 16} x2={x + 10} y2={y + 16} stroke={C.gold} strokeWidth={2} />
			</svg>
			<div style={{ position: 'absolute', left: x + 130, top: y - 80, opacity: p, background: C.ink, color: C.gold, fontFamily: SANS, fontWeight: 600, fontSize: 24, padding: '6px 14px', borderRadius: 4, whiteSpace: 'nowrap' }}>
				{label}
			</div>
		</>
	);
};

// ---------------------------------------------------------------- Brush reveal (image wipe, reusing ToT bristle path)
export const BrushRevealImg: React.FC<{ src: string; x: number; y: number; w: number; h: number; start: number; frame: number; seed?: number }> = ({ src, x, y, w, h, start, frame, seed = 3 }) => {
	const p = prog(frame, start, start + 20, false);
	const d = strokePath(w, h, p, seed, 'in');
	const id = `brush-${Math.round(x)}-${Math.round(y)}`;
	return (
		<svg style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'visible' }}>
			<defs>
				<clipPath id={id}>
					<path d={d} />
				</clipPath>
			</defs>
			<image href={staticFile(src)} width={w} height={h} clipPath={`url(#${id})`} preserveAspectRatio="xMidYMid slice" />
		</svg>
	);
};

// ---------------------------------------------------------------- Torn label (re-export for convenience)
export { TornLabel, HandArrow, CaptionPill, captionChunks, twos } from '../../vox/VoxKit';
