import React from 'react';

// Vox-style overlay kit (docs/VOX-STYLE-REVERSE-ENGINEERING.md §7).
// Overlays animate "on twos" (held every 2nd frame); photography stays smooth.

/** Hold every 2nd frame: 15fps feel inside a 30fps timeline. */
export const twos = (frame: number) => frame - (frame % 2);

type TimedLine = { id: string; text: string; start: number; end: number };
export type Chunk = { text: string; start: number; end: number };

/** Split each spoken line into 1-3 word caption chunks, timed by character share inside the line. */
export const captionChunks = (lines: readonly TimedLine[]): Chunk[] => {
	const out: Chunk[] = [];
	for (const l of lines) {
		const words = l.text.replace(/…/g, '').split(/\s+/).filter(Boolean);
		const groups: string[][] = [];
		let cur: string[] = [];
		for (const w of words) {
			const len = [...cur, w].join(' ').length;
			if (cur.length && (cur.length >= 3 || len > 18)) {
				groups.push(cur);
				cur = [];
			}
			cur.push(w);
			if (/[.,:!?]$/.test(w) && cur.length >= 1) {
				groups.push(cur);
				cur = [];
			}
		}
		if (cur.length) groups.push(cur);
		// never end a chunk on a small word ("we read the" / "room"): carry it to the next chunk
		const small = /^(the|a|an|of|to|and|is|it's|its|our|your|this|that|with|on|in|for|but|or|more|a)$/i;
		for (let i = 0; i < groups.length - 1; i++) {
			const g = groups[i];
			while (g.length > 1 && small.test(g[g.length - 1]) && !/[.,:!?]$/.test(g[g.length - 1])) {
				groups[i + 1].unshift(g.pop() as string);
			}
		}
		const total = groups.reduce((a, g) => a + g.join(' ').length + 2, 0);
		let t = l.start;
		for (const g of groups) {
			const d = ((g.join(' ').length + 2) / total) * (l.end - l.start);
			out.push({ text: g.join(' ').replace(/[.,:]$/, ''), start: t, end: t + d });
			t += d;
		}
	}
	return out;
};

/** Fixed bottom-centre pill. Hard text switches (no animation), never moves between shots.
 *  A chunk holds through short pauses so the pill does not blink between sentences. */
export const CaptionPill: React.FC<{
	t: number;
	chunks: Chunk[];
	font: string;
	bg: string;
	fg: string;
	top?: number;
	holdGap?: number;
	size?: number;
}> = ({ t, chunks, font, bg, fg, top = 1612, holdGap = 0.7, size = 46 }) => {
	let cur: Chunk | undefined;
	for (let i = 0; i < chunks.length; i++) {
		const c = chunks[i];
		const next = chunks[i + 1];
		const until = next && next.start - c.end <= holdGap ? next.start : c.end + 0.12;
		if (t >= c.start && t < until) {
			cur = c;
			break;
		}
	}
	if (!cur) return null;
	return (
		<div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center' }}>
			<div
				style={{
					background: bg,
					color: fg,
					fontFamily: font,
					fontWeight: 600,
					fontSize: size,
					letterSpacing: 1,
					textTransform: 'uppercase',
					padding: '12px 30px 14px',
					borderRadius: 40,
					whiteSpace: 'nowrap',
					boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
				}}
			>
				{cur.text}
			</div>
		</div>
	);
};

/** Ragged-edge paper label with a small notch. `p` 0..1 is a stepped entrance. */
export const TornLabel: React.FC<{
	x: number;
	y: number;
	w: number;
	h: number;
	p: number;
	bg: string;
	rot?: number;
	children: React.ReactNode;
}> = ({ x, y, w, h, p, bg, rot = -2, children }) => {
	if (p <= 0) return null;
	// deterministic ragged outline
	const pts: string[] = [];
	const n = 18;
	const jag = (i: number, s: number) => ((Math.sin(i * 12.9898 + s * 78.233) * 43758.5453) % 1 + 1) % 1;
	for (let i = 0; i <= n; i++) pts.push(`${(i / n) * w},${jag(i, 1) * 7}`);
	for (let i = 0; i <= n; i++) pts.push(`${w - jag(i, 2) * 6},${(i / n) * h}`);
	for (let i = n; i >= 0; i--) pts.push(`${(i / n) * w},${h - jag(i, 3) * 7}`);
	for (let i = n; i >= 0; i--) pts.push(`${jag(i, 4) * 6},${(i / n) * h}`);
	const s = 0.9 + 0.1 * p + (p < 1 ? 0.06 * Math.sin(p * Math.PI) : 0);
	return (
		<div style={{ position: 'absolute', left: x, top: y, width: w, height: h, rotate: `${rot}deg`, scale: String(s), opacity: p > 0 ? 1 : 0 }}>
			<svg width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<polygon points={pts.join(' ')} fill={bg} />
				<polygon points={`${w * 0.72},0 ${w * 0.75},${h * 0.18} ${w * 0.78},0`} fill="rgba(0,0,0,0.12)" />
			</svg>
			<div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
		</div>
	);
};

/** Hand-drawn curved arrow, drawn on in held steps. `p` 0..1. */
export const HandArrow: React.FC<{
	from: { x: number; y: number };
	to: { x: number; y: number };
	bend?: number;
	p: number;
	color: string;
	width?: number;
}> = ({ from, to, bend = 0.35, p, color, width = 6 }) => {
	if (p <= 0) return null;
	const mx = (from.x + to.x) / 2;
	const my = (from.y + to.y) / 2;
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const cx = mx - dy * bend;
	const cy = my + dx * bend;
	const len = Math.hypot(dx, dy) * 1.3;
	// arrowhead direction = tangent at the end
	const tx = to.x - cx;
	const ty = to.y - cy;
	const a = Math.atan2(ty, tx);
	const hl = 30;
	const head = `M ${to.x - hl * Math.cos(a - 0.5)} ${to.y - hl * Math.sin(a - 0.5)} L ${to.x} ${to.y} L ${to.x - hl * Math.cos(a + 0.5)} ${to.y - hl * Math.sin(a + 0.5)}`;
	return (
		<svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
			<path
				d={`M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`}
				fill="none"
				stroke={color}
				strokeWidth={width}
				strokeLinecap="round"
				strokeDasharray={len}
				strokeDashoffset={len * (1 - Math.min(1, p / 0.8))}
			/>
			{p >= 1 && <path d={head} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
		</svg>
	);
};
