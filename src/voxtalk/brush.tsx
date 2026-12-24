// Bristle brush strokes drawn in SVG: every stroke is 20-odd hairs that start, end and shade slightly differently.
import React, { useMemo } from 'react';
import { random } from 'remotion';
const cl = (x: number) => Math.min(1, Math.max(0, x));
const shade = (hex: string, k: number) => {
	const n = parseInt(hex.slice(1), 16); const f = (v: number) => Math.round(Math.min(255, Math.max(0, v + k * 255)));
	return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
// p draws it on (0..1); q wipes it off from its start (0..1)
export const Stroke: React.FC<{ x1: number; y1: number; x2: number; y2: number; w: number; c: string; p: number; q?: number; seed: string; curve?: number; dry?: number }> = ({ x1, y1, x2, y2, w, c, p, q = 0, seed, curve = 0.04, dry = 0.16 }) => {
	const hairs = useMemo(() => {
		const L = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / L, dy = (y2 - y1) / L, nx = -dy, ny = dx, n = Math.max(9, Math.round(w / 11));
		return Array.from({ length: n }).map((_, i) => {
			const s = (i + 0.5) / n - 0.5, r = (k: string) => random(seed + k + i), edge = Math.abs(s) * 2;
			const a = r('a') * L * dry * (0.3 + edge), b = r('b') * L * dry * (0.4 + edge), o = s * w, m = L * curve + (r('m') - 0.5) * 5;
			const P = (d: number, k: number) => `${(x1 + dx * d + nx * (o + k)).toFixed(1)} ${(y1 + dy * d + ny * (o + k)).toFixed(1)}`;
			return { d: `M ${P(a, 0)} Q ${P(L / 2, -m)} ${P(L - b, 0)}`, len: L * 1.08, col: shade(c, (r('c') - 0.5) * 0.15 + (i % 5 === 0 ? 0.05 : 0)), sw: (w / n) * (1.25 + r('w') * 0.75), lag: r('l') * 0.12 };
		});
	}, [x1, y1, x2, y2, w, c, seed, curve, dry]);
	if (p <= 0 || q >= 1) return null;
	return <>{hairs.map((h, i) => {
		const pp = cl(p * 1.12 - h.lag), qq = cl(q * 1.12 - h.lag);
		if (pp <= qq) return null;
		return <path key={i} d={h.d} fill="none" stroke={h.col} strokeWidth={h.sw} strokeLinecap="round" strokeDasharray={`${h.len * (pp - qq)} ${h.len * 3}`} strokeDashoffset={-h.len * qq} />;
	})}</>;
};
// full-screen paint wipe. t: -N..0 covers, 0..N uncovers
export const PaintWipe: React.FC<{ t: number; n: number; cols: string[]; seed: string; dir?: 'h' | 'v' | 'd' }> = ({ t, n, cols, seed, dir = 'h' }) => {
	if (t < -n || t > n) return null;
	const K = dir === 'v' ? 5 : 8, bands = Array.from({ length: K });
	return (
		<svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
			{t === 0 && <rect width={1080} height={1920} fill={cols[0]} />}
			{bands.map((_, i) => {
				const lag = (i / K) * 0.45, k = cl((t + n) / n), z = cl(t / n);
				const p = cl((k - lag) / 0.55), q = cl((z - lag) / 0.55), flip = i % 2 === 1, c = cols[i % cols.length];
				const g = dir === 'v' ? { x1: 216 * (i + 0.5), x2: 216 * (i + 0.5) + 20, y1: -260, y2: 2180, w: 292 } : { x1: -260, x2: 1340, y1: 240 * (i + 0.5) + (dir === 'd' ? 230 : 40), y2: 240 * (i + 0.5) - (dir === 'd' ? 230 : 40), w: dir === 'd' ? 370 : 318 };
				return <Stroke key={i} x1={flip ? g.x2 : g.x1} y1={flip ? g.y2 : g.y1} x2={flip ? g.x1 : g.x2} y2={flip ? g.y1 : g.y2} w={g.w} c={c} p={p} q={q} seed={seed + i} dry={0.07} curve={0.015} />;
			})}
		</svg>
	);
};
