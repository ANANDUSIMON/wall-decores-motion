import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import './fonts';
import { SERIF, SERIF_I, SANS } from './fonts';
import {
	C,
	CanvasBG,
	PaintWord,
	WallWord,
	LaserLevel,
	CornerBrackets,
	Crosshair,
	DimLine,
	RatioCounter,
	VerdictTag,
	TapeMeasure,
	LayerSpread3D,
	MacroCallout,
	BrushRevealImg,
	TornLabel,
	HandArrow,
	CaptionPill,
	captionChunks,
	prog,
} from './kit';
import { VOX2_TIMELINE } from './timeline';
import * as R from './rooms';

export const VOX2_FPS = 30;
export const VOX2_W = 1080;
export const VOX2_H = 1920;
const SEC = (s: number) => Math.round(s * VOX2_FPS);
export const VOX2_DURATION = SEC(VOX2_TIMELINE.end);

const L = (id: string) => {
	const l = VOX2_TIMELINE.lines.find((x) => x.id === id)!;
	return { start: SEC(l.start), end: SEC(l.end) };
};

// Shot boundaries: each shot runs from its own start to the start of the next
// shot, so cuts land in the natural gap after a line (or, for S01/S02 and
// S08/S09/S11/S12, split a beat's two lines into two shots).
const SHOT = {
	S01: { f0: 0, f1: L('l01').start + Math.round((L('l01').end - L('l01').start) * 0.6) },
	get S02() {
		return { f0: this.S01.f1, f1: L('l02').start };
	},
	get S03() {
		return { f0: this.S02.f1, f1: L('l03').start };
	},
	get S04() {
		return { f0: this.S03.f1, f1: L('l04').start };
	},
	get S05() {
		return { f0: this.S04.f1, f1: L('l05').start };
	},
	get S06() {
		return { f0: this.S05.f1, f1: L('l06').start };
	},
	get S07() {
		return { f0: this.S06.f1, f1: L('l07').start };
	},
	get S08() {
		return { f0: this.S07.f1, f1: L('l08').start };
	},
	get S09() {
		return { f0: this.S08.f1, f1: L('l09').start };
	},
	get S10() {
		return { f0: this.S09.f1, f1: L('l10').start };
	},
	get S11() {
		return { f0: this.S10.f1, f1: L('l11').start };
	},
	get S12() {
		return { f0: this.S11.f1, f1: L('l12').start };
	},
	get S13() {
		return { f0: this.S12.f1, f1: L('l13').start };
	},
	get S14() {
		return { f0: this.S13.f1, f1: L('l14').start };
	},
	get S15() {
		return { f0: this.S14.f1, f1: L('l15').start };
	},
	get S16() {
		return { f0: this.S15.f1, f1: L('l16').start };
	},
	get S17() {
		return { f0: this.S16.f1, f1: Math.round((L('l16').start + L('l16').end) / 2) + 20 };
	},
	get S18() {
		return { f0: this.S17.f1, f1: VOX2_DURATION };
	},
};

const CHUNKS = captionChunks(VOX2_TIMELINE.lines as any);
const t = (f: number) => f / VOX2_FPS;

// ------------------------------------------------------------- 3-layer parallax room
const ParallaxRoom: React.FC<{
	bg: string;
	art?: { src: string; x: number; y: number; w: number; h: number };
	fg: string;
	frame: number;
	shotStart: number;
	dir?: number; // 1 = down-right drift (spec default)
	slow?: boolean;
}> = ({ bg, art, fg, frame, shotStart, dir = 1, slow }) => {
	const el = frame - shotStart;
	const speedBg = slow ? 14 : 20;
	const driftX = el * speedBg * 0.33 * dir * 0.02;
	const driftY = el * speedBg * 0.02;
	const scaleBg = interpolate(el, [0, 90], [1.0, slow ? 1.03 : 1.04], { extrapolateRight: 'clamp' });
	const scaleArt = interpolate(el, [0, 90], [1.0, slow ? 1.045 : 1.05], { extrapolateRight: 'clamp' });
	const scaleFg = interpolate(el, [0, 90], [1.0, slow ? 1.07 : 1.07], { extrapolateRight: 'clamp' });
	return (
		<AbsoluteFill style={{ overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `translate(${driftX}px,${driftY}px) scale(${scaleBg})` }}>
				<Img src={staticFile(`vox2/${bg}`)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
			</div>
			{art && (
				<div style={{ position: 'absolute', left: art.x, top: art.y, width: art.w, height: art.h, transform: `translate(${driftX * 1.6}px,${driftY * 1.6}px) scale(${scaleArt})`, boxShadow: '6px 10px 18px rgba(0,0,0,0.22)' }}>
					<Img src={art.src} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
			)}
			<div style={{ position: 'absolute', inset: 0, transform: `translate(${driftX * 2.6}px,${driftY * 2.6}px) scale(${scaleFg})` }}>
				<Img src={staticFile(`vox2/${fg}`)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
			</div>
		</AbsoluteFill>
	);
};

const PushPhoto: React.FC<{ src: string; frame: number; shotStart: number; shotEnd: number; originX?: number; originY?: number; toScale?: number; spotRect?: [number, number, number, number]; spotStart?: number }> = ({
	src,
	frame,
	shotStart,
	shotEnd,
	originX = 50,
	originY = 50,
	toScale = 1.06,
	spotRect,
	spotStart,
}) => {
	const scale = interpolate(frame, [shotStart, shotEnd], [1.0, toScale], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
	return (
		<AbsoluteFill style={{ overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${scale})`, transformOrigin: `${originX}% ${originY}%` }}>
				<Img src={staticFile(`vox2/${src}`)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
			</div>
			{spotRect && spotStart !== undefined && <SpotMask rect={spotRect} start={spotStart} frame={frame} />}
		</AbsoluteFill>
	);
};

const SpotMask: React.FC<{ rect: [number, number, number, number]; start: number; frame: number }> = ({ rect, start, frame }) => {
	const p = prog(frame, start, start + 4);
	if (p <= 0) return null;
	const [x0, y0, x1, y1] = rect;
	const id = 'spot-' + x0 + '-' + y0;
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
			<defs>
				<mask id={id}>
					<rect x={0} y={0} width={1080} height={1920} fill="white" />
					<rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="black" />
				</mask>
			</defs>
			<rect x={0} y={0} width={1080} height={1920} fill={`rgba(10,8,6,${0.45 * p})`} mask={`url(#${id})`} />
		</svg>
	);
};

const DashedOutline: React.FC<{ x0: number; y0: number; x1: number; y1: number; start: number; frame: number; color?: string }> = ({ x0, y0, x1, y1, start, frame, color = C.gold }) => {
	const p = prog(frame, start, start + 18, false);
	const fadeOut = prog(frame, start + 30, start + 50);
	const perim = 2 * (x1 - x0 + y1 - y0);
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920} opacity={1 - fadeOut}>
			<rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={color} strokeWidth={3} strokeDasharray="18 12" strokeDashoffset={perim * (1 - p)} />
		</svg>
	);
};

const ScalePerson: React.FC<{ x: number; floorY: number; ppi: number; start: number; frame: number }> = ({ x, floorY, ppi, start, frame }) => {
	const p = prog(frame, start, start + 14, false);
	const h = 64 * ppi;
	return (
		<svg style={{ position: 'absolute', left: x - 30, top: floorY - h, width: 60, height: h, opacity: p }} viewBox="0 0 60 200" preserveAspectRatio="none">
			<circle cx={30} cy={18} r={14} fill="none" stroke={C.gold} strokeWidth={2} />
			<line x1={30} y1={32} x2={30} y2={130} stroke={C.gold} strokeWidth={2} />
			<line x1={30} y1={60} x2={6} y2={95} stroke={C.gold} strokeWidth={2} />
			<line x1={30} y1={60} x2={54} y2={95} stroke={C.gold} strokeWidth={2} />
			<line x1={30} y1={130} x2={10} y2={198} stroke={C.gold} strokeWidth={2} />
			<line x1={30} y1={130} x2={50} y2={198} stroke={C.gold} strokeWidth={2} />
		</svg>
	);
};

// ------------------------------------------------------------- the film
export const VoxScaleRule: React.FC = () => {
	const frame = useCurrentFrame();
	const chunk = <CaptionPill t={t(frame)} chunks={CHUNKS as any} font={SANS} bg={C.orange} fg="#fff" top={1370} />;

	let content: React.ReactNode = null;

	if (frame < SHOT.S02.f0) {
		// S01 — HOTELS behind the sofa (living room), thumbnail frame
		content = (
			<>
				<ParallaxRoom bg="living-bg.jpg" art={{ src: staticFile('vox2/living-art.png'), x: R.LIVING.painting.x0, y: R.LIVING.painting.y0, w: R.rectW(R.LIVING.painting), h: R.rectH(R.LIVING.painting) }} fg="living-fg.png" frame={frame} shotStart={SHOT.S01.f0} />
				<WallWord text="HOTELS" size={190} x={540} y={1180} />
			</>
		);
	} else if (frame < SHOT.S03.f0) {
		// S02 — YOU behind the small (wrong-size) painting, home room
		content = (
			<>
				<ParallaxRoom
					bg="oat-bg.jpg"
					art={{ src: staticFile(R.HELICONIA_TEX), x: R.HOME_OAT.wrong.x0, y: R.HOME_OAT.wrong.y0, w: R.rectW(R.HOME_OAT.wrong), h: R.rectH(R.HOME_OAT.wrong) }}
					fg="oat-fg.png"
					frame={frame}
					shotStart={SHOT.S02.f0}
				/>
				<WallWord text="YOU" size={210} x={540} y={1200} color={C.rose} />
			</>
		);
	} else if (frame < SHOT.S04.f0) {
		// S03 — "BIGGER." paint-filled word on canvas card
		content = (
			<>
				<CanvasBG variant="cream" />
				<PaintWord text="Bigger." size={160} x={540} y={880} texSrc={R.HELICONIA_TEX} start={SHOT.S03.f0} frame={frame} />
				<DimLine x0={340} x1={740} y={1010} label="54 IN → 60 IN" start={SHOT.S03.f0 + 15} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S05.f0) {
		// S04 — measuring the resort painting (54 in)
		const rm = R.LIVING;
		content = (
			<>
				<PushPhoto src="living-scene.jpg" frame={frame} shotStart={SHOT.S04.f0} shotEnd={SHOT.S04.f1} originX={(R.rectCx(rm.painting) / 1080) * 100} originY={(R.rectCy(rm.painting) / 1920) * 100} spotRect={[rm.painting.x0 - 20, rm.painting.y0 - 20, rm.painting.x1 + 20, rm.painting.y1 + 20]} spotStart={SHOT.S04.f0 + 2} />
				<LaserLevel x0={rm.painting.x0 - 60} x1={rm.painting.x1 + 60} y={rm.painting.y1 + 10} start={SHOT.S04.f0 + 10} frame={frame} />
				<CornerBrackets {...rm.painting} start={SHOT.S04.f0 + 20} frame={frame} />
				<Crosshair x={R.rectCx(rm.painting)} y={R.rectCy(rm.painting)} label="CENTRE" start={SHOT.S04.f0 + 32} frame={frame} />
				<DimLine x0={rm.painting.x0} x1={rm.painting.x1} y={rm.painting.y0 - 20} label={`${rm.paintingWidthIn} IN`} start={SHOT.S04.f0 + 55} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S06.f0) {
		// S05 — measuring the sofa (84 in), motion carry
		const rm = R.LIVING;
		content = (
			<>
				<PushPhoto src="living-scene.jpg" frame={frame} shotStart={SHOT.S05.f0} shotEnd={SHOT.S05.f1} originX={50} originY={65} toScale={1.03} />
				<DimLine x0={rm.painting.x0} x1={rm.painting.x1} y={rm.painting.y0 - 20} label={`${rm.paintingWidthIn} IN`} start={SHOT.S05.f0} frame={frame} />
				<DimLine x0={rectSofaX0(rm)} x1={rectSofaX1(rm)} y={rm.furnitureTopY} label={`${rm.furnitureWidthIn} IN`} start={SHOT.S05.f0 + 10} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S07.f0) {
		// S06 — "64%" + bar diagram
		const rm = R.LIVING;
		const pctVal = R.pct(rm.paintingWidthIn, rm.furnitureWidthIn);
		content = (
			<>
				<CanvasBG variant="cream" />
				<RatioCounter x={540} y={760} size={190} from={0} to={pctVal} start={SHOT.S06.f0 + 2} frame={frame} texSrc={R.BANANA_TEX} />
				<Bars sofaIn={rm.furnitureWidthIn} paintIn={rm.paintingWidthIn} y={1080} start={SHOT.S06.f0 + 3} frame={frame} />
				<div style={{ position: 'absolute', left: 540, top: 980, transform: 'translateX(-50%)', fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 44, color: C.emerald, opacity: prog(frame, SHOT.S06.f0 + 17, SHOT.S06.f0 + 21) }}>of the sofa</div>
			</>
		);
	} else if (frame < SHOT.S08.f0) {
		// S07 — home room, "too small", 43%
		const wrongPct = R.pct(R.HOME_OAT.wrongWidthIn, R.HOME_OAT.furnitureWidthIn);
		content = (
			<>
				<ParallaxRoom bg="oat-bg.jpg" art={{ src: staticFile(R.HELICONIA_TEX), x: R.HOME_OAT.wrong.x0, y: R.HOME_OAT.wrong.y0, w: R.rectW(R.HOME_OAT.wrong), h: R.rectH(R.HOME_OAT.wrong) }} fg="oat-fg.png" frame={frame} shotStart={SHOT.S07.f0} slow />
				<SpotMask rect={[R.HOME_OAT.wrong.x0 - 40, R.HOME_OAT.wrong.y0 - 40, R.HOME_OAT.wrong.x1 + 40, R.HOME_OAT.wrong.y1 + 220]} start={SHOT.S07.f0 + 20} frame={frame} />
				<CornerBrackets {...R.HOME_OAT.wrong} start={SHOT.S07.f0 + 4} frame={frame} />
				<DimLine x0={R.HOME_OAT.wrong.x0} x1={R.HOME_OAT.wrong.x1} y={R.HOME_OAT.wrong.y0 - 16} label="36 IN" start={SHOT.S07.f0 + 12} frame={frame} />
				<DimLine x0={R.HOME_OAT.sofaX0} x1={R.HOME_OAT.sofaX1} y={R.HOME_OAT.sofaTopY} label="84 IN" start={SHOT.S07.f0 + 20} frame={frame} />
				<RatioCounter x={840} y={920} size={90} from={0} to={wrongPct} start={SHOT.S07.f0 + 28} frame={frame} texSrc={R.HELICONIA_TEX} />
				<VerdictTag x={R.rectCx(R.HOME_OAT.wrong) + 160} y={R.HOME_OAT.wrong.y1 + 40} ok={false} start={SHOT.S07.f0 + 44} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S09.f0) {
		// S08 — dark canvas, "⅔ – ¾"
		content = (
			<>
				<CanvasBG variant="ink" />
				<TornLabel x={180} y={520} w={720} h={90} p={prog(frame, SHOT.S08.f0 + 4, SHOT.S08.f0 + 10)} bg={C.orange} rot={-1}>
					<span style={{ fontFamily: SERIF, fontWeight: 700, color: '#fff', fontSize: 34, textTransform: 'uppercase', letterSpacing: 1 }}>The designer&apos;s rule</span>
				</TornLabel>
				<PaintWord text="⅔ – ¾" size={170} x={540} y={900} texSrc={R.GOLD_TEX} start={SHOT.S08.f0 + 12} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S10.f0) {
		// S09 — the rule diagram: sofa line + growing painting rect inside the band
		const el = frame - SHOT.S09.f0;
		const growP = prog(frame, SHOT.S09.f0 + 45, SHOT.S09.f0 + 85, false);
		const wIn = interpolate(growP, [0, 1], [36, 60]);
		const pctLive = Math.round(R.pct(wIn, 84));
		const wPx = wIn * 10;
		const hPx = (wPx * 2) / 3;
		const sofaW = 840;
		content = (
			<>
				<CanvasBG variant="cream" />
				<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
					<rect x={540 - 280} y={720} width={560} height={420} fill={C.gold} opacity={0.22 * prog(frame, SHOT.S09.f0 + 25, SHOT.S09.f0 + 37)} />
					<rect x={540 - 315} y={720} width={630} height={420} fill={C.gold} opacity={0.12 * prog(frame, SHOT.S09.f0 + 25, SHOT.S09.f0 + 37)} />
					<line x1={540 - sofaW / 2} y1={1260} x2={540 + sofaW / 2} y2={1260} stroke={C.ink} strokeWidth={5} opacity={prog(frame, SHOT.S09.f0 + 3, SHOT.S09.f0 + 21)} />
					<line x1={540 - sofaW / 2} y1={1100} x2={540 - sofaW / 2} y2={1260} stroke={C.ink} strokeWidth={5} opacity={prog(frame, SHOT.S09.f0 + 3, SHOT.S09.f0 + 21)} />
					<line x1={540 + sofaW / 2} y1={1100} x2={540 + sofaW / 2} y2={1260} stroke={C.ink} strokeWidth={5} opacity={prog(frame, SHOT.S09.f0 + 3, SHOT.S09.f0 + 21)} />
					<rect x={540 - wPx / 2} y={1140 - hPx} width={wPx} height={hPx} fill="none" stroke={wIn >= 56 ? C.emerald : C.orange} strokeWidth={4} opacity={el >= 45 ? 1 : 0} />
				</svg>
				<div style={{ position: 'absolute', left: 540 - 280, top: 660, fontFamily: SANS, fontWeight: 600, fontSize: 26, color: C.ink, background: C.gold, padding: '4px 12px', borderRadius: 16, opacity: prog(frame, SHOT.S09.f0 + 38, SHOT.S09.f0 + 42) }}>⅔ = 56 IN</div>
				<div style={{ position: 'absolute', left: 540 + 60, top: 660, fontFamily: SANS, fontWeight: 600, fontSize: 26, color: C.ink, background: C.gold, padding: '4px 12px', borderRadius: 16, opacity: prog(frame, SHOT.S09.f0 + 38, SHOT.S09.f0 + 42) }}>¾ = 63 IN</div>
				<RatioCounter x={840} y={1040} size={70} from={43} to={pctLive} start={SHOT.S09.f0 + 44} frame={frame} texSrc={R.GOLD_TEX} />
			</>
		);
	} else if (frame < SHOT.S11.f0) {
		// S10 — resort montage: bedroom → spa → penthouse, rolling counter
		const third = Math.round((SHOT.S10.f1 - SHOT.S10.f0) / 3);
		const a = SHOT.S10.f0;
		const b = a + third;
		const c = a + third * 2;
		const rooms: [string, typeof R.BEDROOM, number][] = [
			['bedroom', R.BEDROOM, a],
			['spa', R.SPA, b],
			['penthouse', R.PENTHOUSE, c],
		];
		let active = rooms[0];
		for (const r of rooms) if (frame >= r[2]) active = r;
		const [name, rm, segStart] = active;
		const pctVal = R.pct(rm.paintingWidthIn, rm.furnitureWidthIn);
		const prevVal = name === 'bedroom' ? 0 : name === 'spa' ? R.pct(R.BEDROOM.paintingWidthIn, R.BEDROOM.furnitureWidthIn) : R.pct(R.SPA.paintingWidthIn, R.SPA.furnitureWidthIn);
		content = (
			<>
				<PushPhoto src={`${name}-scene.jpg`} frame={frame} shotStart={segStart} shotEnd={segStart + third} originX={(R.rectCx(rm.painting) / 1080) * 100} originY={(R.rectCy(rm.painting) / 1920) * 100} toScale={1.05} />
				<CornerBrackets {...rm.painting} start={segStart + 1} frame={frame} />
				<RatioCounter x={800} y={280} size={110} from={prevVal} to={pctVal} start={segStart + 3} frame={frame} texSrc={R.TEAL_TEX} />
				<div style={{ position: 'absolute', left: 800, top: 360, transform: 'translateX(-50%)', textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 24, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.6)', opacity: prog(frame, segStart + 6, segStart + 10) }}>
					{rm.paintingWidthIn}×{rm.paintingHeightIn} IN · OVER {rm.furnitureWidthIn} IN {rm.furnitureLabel}
				</div>
				{name === 'penthouse' && (
					<TornLabel x={260} y={860} w={560} h={100} p={prog(frame, c + 9, c + 13)} bg={C.orange}>
						<span style={{ fontFamily: SERIF, fontWeight: 700, color: '#fff', fontSize: 36, textTransform: 'uppercase' }}>Same rule.</span>
					</TornLabel>
				)}
			</>
		);
	} else if (frame < SHOT.S12.f0) {
		// S11 — home room, empty wall, planning the canvas
		content = (
			<>
				<ParallaxRoom bg="oat-bg.jpg" fg="oat-fg.png" frame={frame} shotStart={SHOT.S11.f0} slow />
				<LaserLevel x0={R.HOME_OAT.right.x0} x1={R.HOME_OAT.right.x1} y={R.HOME_OAT.right.y1} start={SHOT.S11.f0 + 3} frame={frame} />
				<LaserLevel x0={R.HOME_OAT.cx} x1={0} y={R.HOME_OAT.right.y0} y1={R.HOME_OAT.right.y1} start={SHOT.S11.f0 + 13} frame={frame} vertical />
				<DashedOutline {...R.HOME_OAT.right} start={SHOT.S11.f0 + 25} frame={frame} />
				<DimLine x0={R.HOME_OAT.right.x0} x1={R.HOME_OAT.right.x1} y={R.HOME_OAT.right.y0 - 20} label="60 IN" start={SHOT.S11.f0 + 45} frame={frame} />
				<DimLine x0={R.HOME_OAT.right.x1 + 20} x1={0} y={R.HOME_OAT.right.y0} y1={R.HOME_OAT.right.y1} label="40 IN" start={SHOT.S11.f0 + 45} frame={frame} vertical />
				<DimLine x0={R.HOME_OAT.right.x0 - 40} x1={0} y={R.HOME_OAT.right.y1} y1={R.HOME_OAT.sofaTopY} label="8 IN" start={SHOT.S11.f0 + 61} frame={frame} vertical />
				<ScalePerson x={120} floorY={R.HOME_OAT.floorY} ppi={R.HOME_OAT.ppi} start={SHOT.S11.f0 + 71} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S13.f0) {
		// S12 — the painting arrives (60x40, brush reveal), 71%
		const rightPct = R.pct(R.HOME_OAT.rightWidthIn, R.HOME_OAT.furnitureWidthIn);
		content = (
			<>
				<ParallaxRoom bg="oat-bg.jpg" fg="oat-fg.png" frame={frame} shotStart={SHOT.S12.f0} slow />
				<DashedOutline {...R.HOME_OAT.right} start={SHOT.S12.f0} frame={frame} color="rgba(200,168,112,0.4)" />
				<BrushRevealImg src={R.HELICONIA_TEX} x={R.HOME_OAT.right.x0} y={R.HOME_OAT.right.y0} w={R.rectW(R.HOME_OAT.right)} h={R.rectH(R.HOME_OAT.right)} start={SHOT.S12.f0} frame={frame} />
				<RatioCounter x={850} y={560} size={130} from={43} to={rightPct} start={SHOT.S12.f0 + 26} frame={frame} texSrc={R.TEAL_TEX} />
				<VerdictTag x={850} y={660} ok start={SHOT.S12.f0 + 42} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S14.f0) {
		// S13 — 3D layer spread
		content = (
			<>
				<CanvasBG variant="ink" />
				<LayerSpread3D bg="vox2/oat-bg.jpg" art={{ src: R.HELICONIA_TEX, x: R.HOME_OAT.right.x0, y: R.HOME_OAT.right.y0, w: R.rectW(R.HOME_OAT.right), h: R.rectH(R.HOME_OAT.right) }} fg="vox2/oat-fg.png" start={SHOT.S13.f0} frame={frame} />
			</>
		);
	} else if (frame < SHOT.S15.f0) {
		// S14 — parallax hold, "PART OF IT." revealed only by parallax
		content = (
			<AbsoluteFill style={{ overflow: 'hidden' }}>
				<div style={{ position: 'absolute', inset: 0 }}>
					<Img src={staticFile('vox2/oat-bg.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
					<WallWord text="PART OF IT." size={110} x={R.HOME_OAT.cx} y={R.HOME_OAT.right.y1 + 70} color="#f3ece0" />
				</div>
				<div style={{ position: 'absolute', left: R.HOME_OAT.right.x0, top: R.HOME_OAT.right.y0, width: R.rectW(R.HOME_OAT.right), height: R.rectH(R.HOME_OAT.right) }}>
					<Img src={staticFile(R.HELICONIA_TEX)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
				<div
					style={{
						position: 'absolute',
						inset: 0,
						transform: `translate(${(frame - SHOT.S14.f0) * 2.0}px, ${(frame - SHOT.S14.f0) * 1.2}px) scale(${1 + (frame - SHOT.S14.f0) * 0.0007})`,
					}}
				>
					<Img src={staticFile('vox2/oat-fg.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
			</AbsoluteFill>
		);
	} else if (frame < SHOT.S16.f0) {
		// S15 — macro on the paint
		const el = frame - SHOT.S15.f0;
		content = (
			<AbsoluteFill style={{ overflow: 'hidden', background: '#140d08' }}>
				<div style={{ position: 'absolute', left: -2200 - el * 0.6, top: -4200, width: 1536 * 6, height: 1024 * 6, transform: 'rotate(8deg)' }}>
					<Img src={staticFile(R.HELICONIA_TEX)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
				</div>
				<div
					style={{
						position: 'absolute',
						inset: 0,
						background: 'linear-gradient(120deg, transparent 40%, rgba(255,255,255,0.18) 50%, transparent 60%)',
						transform: `translateX(${interpolate(el, [8, 68], [-900, 900], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}px)`,
						mixBlendMode: 'screen',
					}}
				/>
				<MacroCallout x={560} y={960} label="≈ 4 MM OF PAINT" start={SHOT.S15.f0 + 38} frame={frame} />
			</AbsoluteFill>
		);
	} else if (frame < SHOT.S17.f0) {
		// S16 — resort lobby, "HAND-PAINTED" + "KERALA"
		content = (
			<>
				<ParallaxRoom bg="lobby-bg.jpg" art={{ src: staticFile('vox2/lobby-art.png'), x: R.LOBBY.painting.x0, y: R.LOBBY.painting.y0, w: R.rectW(R.LOBBY.painting), h: R.rectH(R.LOBBY.painting) }} fg="lobby-fg.png" frame={frame} shotStart={SHOT.S16.f0} />
				<WallWord text="HAND-PAINTED" lines={['HAND-', 'PAINTED']} size={96} x={540} y={1180} />
				<PaintWord text="Kerala" size={100} x={540} y={320} texSrc={R.SEASCAPE_TEX} start={SHOT.S16.f0 + 28} frame={frame} />
				<div style={{ position: 'absolute', left: 540, top: 460, transform: 'translateX(-50%)', fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 42, color: C.emerald, opacity: prog(frame, SHOT.S16.f0 + 53, SHOT.S16.f0 + 57) }}>for homes &amp; resorts</div>
			</>
		);
	} else if (frame < SHOT.S18.f0) {
		// S17 — tape measure CTA
		content = (
			<>
				<CanvasBG variant="cream" />
				<TapeMeasure y={760} start={SHOT.S17.f0 + 3} frame={frame} />
				<div style={{ position: 'absolute', left: 540, top: 560, transform: 'translateX(-50%)', fontFamily: SERIF, fontWeight: 900, fontSize: 108, color: C.ink, textTransform: 'uppercase', opacity: prog(frame, SHOT.S17.f0 + 25, SHOT.S17.f0 + 29) }}>Your wall</div>
				<TornLabel x={660} y={860} w={300} h={90} p={prog(frame, SHOT.S17.f0 + 28, SHOT.S17.f0 + 32)} bg={C.orange} rot={2}>
					<span style={{ fontFamily: SANS, fontWeight: 600, color: '#fff', fontSize: 28 }}>WIDTH →</span>
				</TornLabel>
				<div style={{ position: 'absolute', left: 540, top: 1060, transform: 'translateX(-50%)', background: C.gold, color: C.ink, fontFamily: SANS, fontWeight: 600, fontSize: 40, padding: '10px 24px', borderRadius: 30, opacity: prog(frame, SHOT.S17.f0 + 57, SHOT.S17.f0 + 61) }}>→ 60 × 40 IN</div>
				<div style={{ position: 'absolute', left: 540, top: 1200, transform: 'translateX(-50%)', fontFamily: SANS, fontWeight: 600, fontSize: 36, color: C.ink, opacity: prog(frame, SHOT.S17.f0 + 74, SHOT.S17.f0 + 78) }}>WhatsApp 90377 90012</div>
			</>
		);
	} else {
		// S18 — end card
		const el = frame - SHOT.S18.f0;
		content = (
			<>
				<CanvasBG variant="ink" />
				<div style={{ position: 'absolute', left: 540, top: 860, transform: 'translateX(-50%)', textAlign: 'center' }}>
					<div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 80, color: C.creamText, textTransform: 'uppercase', letterSpacing: 6, opacity: prog(frame, SHOT.S18.f0, SHOT.S18.f0 + 6) }}>Wall Decores</div>
					<div style={{ fontFamily: SERIF_I, fontStyle: 'italic', fontSize: 38, color: C.gold, marginTop: 10, opacity: prog(frame, SHOT.S18.f0 + 6, SHOT.S18.f0 + 10) }}>Artisan · Collectives</div>
					<div style={{ width: Math.min(420, el * 10), height: 1, background: C.rose, margin: '26px auto 0', opacity: 0.8 }} />
					<div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 30, color: 'rgba(243,236,224,0.8)', marginTop: 32, opacity: prog(frame, SHOT.S18.f0 + 19, SHOT.S18.f0 + 23) }}>walldecores.com · @wall_decores_artisan · 9037790012</div>
				</div>
			</>
		);
	}

	return (
		<AbsoluteFill style={{ background: '#000' }}>
			{content}
			{frame < SHOT.S18.f0 && chunk}
			<Audio src={staticFile(VOX2_TIMELINE.audio)} />
		</AbsoluteFill>
	);
};

function rectSofaX0(rm: R.ResortRoom) {
	const cx = R.rectCx(rm.painting);
	return cx - (rm.furnitureWidthIn / rm.paintingWidthIn) * R.rectW(rm.painting) * 0.5;
}
function rectSofaX1(rm: R.ResortRoom) {
	const cx = R.rectCx(rm.painting);
	return cx + (rm.furnitureWidthIn / rm.paintingWidthIn) * R.rectW(rm.painting) * 0.5;
}

const Bars: React.FC<{ sofaIn: number; paintIn: number; y: number; start: number; frame: number }> = ({ sofaIn, paintIn, y, start, frame }) => {
	const p = prog(frame, start, start + 10, false);
	const pxPerIn = 10;
	const sofaW = sofaIn * pxPerIn * p;
	const paintW = paintIn * pxPerIn * p;
	return (
		<svg style={{ position: 'absolute', inset: 0 }} width={1080} height={1920}>
			<rect x={540 - sofaW / 2} y={y} width={sofaW} height={26} fill={C.ink} opacity={0.75} />
			<rect x={540 - paintW / 2} y={y - 30} width={paintW} height={26} fill={C.gold} />
		</svg>
	);
};
