// VOX-04 · "The Shadow Test — Kinetic Cut" · 60 s · spec: claude/vox-04-kinetic-shadow-60s-spec.md
// Every cut is anchored to a spoken part (P(id,k)) from the measured voice timeline, so cuts follow speech.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { V4_FRAMES, V4_LINES, V4_NOMINAL } from './timeline';
import { CanvasBG } from '../vox2/kit';
import { HandArrow } from '../vox/VoxKit';
import { SANS, SERIF } from '../vox2/fonts';
import { sweep } from './Relief';
import {
	Bookmark, C, MOODS, Mood, Scrim, Tag, Cam, Dark, Dial, FPS, PAINT, Phone, Pill, Plate, Profile, Room, SUBPX, SlamWord, easeOut, lerp, onTwos, shadowRatio,
} from './kit';

export const V4_W = 1080;
export const V4_H = 1920;
export { V4_FRAMES, FPS as V4_FPS };

type LineId = (typeof V4_LINES)[number]['id'];
const LINE = Object.fromEntries(V4_LINES.map((l) => [l.id, l])) as Record<string, (typeof V4_LINES)[number]>;
const fr = (s: number) => Math.round(s * FPS);
/** frame where line `id` starts / ends */
const LS = (id: LineId) => fr(LINE[id].s);
const LE = (id: LineId) => fr(LINE[id].e);
/** frame where part k of line `id` starts (the word onset) */
const P = (id: LineId, k: number) => fr(LINE[id].parts[k].s);

const N10 = { color: 'vox4/N10.jpg', height: 'vox4/N10-h.png', w: 1536, h: 1024 };
const N5 = { color: 'vox4/N5.jpg', height: 'vox4/N5-h.png', w: 1536, h: 1024 };
const knife = (i: number) => ({ color: `vox4/knife/c${String(i).padStart(2, '0')}.jpg`, height: `vox4/knife/h${String(i).padStart(2, '0')}.png`, w: 1080, h: 1080 });

/** exposure match for relief plates vs the flat print, measured in a still (spec §8 check 2) */
const EXPO = 1.34;
const prog = (f: number, a: number, b: number) => Math.min(1, Math.max(0, (f - a) / Math.max(1, b - a)));
/** camera push: scale grows a→b over the shot, plus hard punch-ins (×1.08 each) at the given frames */
const push = (f: number, a: number, b: number, s0: number, s1: number, punches: number[] = []) =>
	lerp(s0, s1, easeOut(prog(f, a, b))) * Math.pow(1.08, punches.filter((p) => f >= p).length);

type Shot = { from: number; render: (f: number, a: number, b: number) => React.ReactNode };

// ------------------------------------------------------------------ the shot list (spec §6)
const SHOTS: Shot[] = [
	// ===== Beat 1 · hook: unidentifiable macro, no text on frame 0 =====
	{ from: 0, render: (f, a, b) => ( // S01 macro of N5 strata, raking torch already crossing
		<Plate id="s01" {...N5} relief={14} ambient={0.3} spec={0.4} torch={sweep(0.35 + 0.4 * prog(f, a, b + 40), 1536, 1024, 260, 0.45)}
			cam={{ cx: 520, cy: 520, s: push(f, a, b, 2.05, 2.15) }} />) },
	{ from: P('u01', 1), render: (f, a, b) => ( // S02 second macro, sweep carries on; the joke in type
		<>
			<Plate id="s02" {...N5} relief={14} ambient={0.3} spec={0.4} torch={sweep(0.5 + 0.35 * prog(f, a, b), 1536, 1024, 260, 0.6)}
				cam={{ cx: 1050, cy: 640, s: push(f, a, b, 2.3, 2.4) }} />
			<Scrim />
			<SlamWord lines={['MOUNTAIN', 'RANGE?']} at={a + 9} frame={f} size={158} color={PAINT.cream} y={440} />
		</>) },
	{ from: LS('u02'), render: (f, a) => ( // S03 NOPE. card
		<>
			<CanvasBG variant="ink" />
			<SlamWord lines={['NOPE.']} at={a} frame={f} size={330} color={C.orange} y={820} />
		</>) },
	{ from: P('u02', 1), render: (f, a, b) => { // S04 zoom-out ladder 1.4× → 1× then hold the whole painting
		const step = f < a + 4 ? 1.35 : f < a + 8 ? 1.0 : 0.66;
		return (
			<>
				<CanvasBG variant="cream" />
				{step < 1 && <div style={{ position: 'absolute', left: 540 - 507, top: 960 - 338 + 60, width: 1014, height: 676, boxShadow: '0 30px 60px rgba(0,0,0,0.35)' }} />}
				<Plate id="s04" {...N5} relief={12} ambient={0.42} spec={0.3} torch={sweep(0.3 + 0.5 * prog(f, a, b), 1536, 1024, 900)}
					cam={{ cx: 768, cy: 512, s: step * push(f, a + 8, b, 1, 1.03) }} frameBox={step < 1 ? { x: 33, y: 682, w: 1014, h: 676 } : undefined} />
				{step < 1 && <SlamWord lines={["IT'S PAINT."]} at={a + 8} frame={f} size={150} color={PAINT.orange} y={470} />}
			</>);
	} },
	// ===== Beat 2 · promise =====
	{ from: LS('u03'), render: (f, a, b) => ( // S05 two identical images: print or painting?
		<>
			<CanvasBG variant="ink" />
			{[0, 1].map((i) => (
				<React.Fragment key={i}>
					<Plate id={`s05${i}`} {...N10} relief={0} ambient={1} spec={0} torch={{ x: 768, y: 512, z: 4000 }}
						cam={{ cx: 768, cy: 512, s: 0.31 * push(f, a, b, 1, 1.04, [P('u03', 1), P('u03', 2)]) }} frameBox={{ x: 40 + i * 520, y: 700, w: 480, h: 320 }} />
				</React.Fragment>
			))}
			<Tag x={280} y={1110} w={400} h={104} p={prog(onTwos(f), P('u03', 1), P('u03', 1) + 6)} bg={C.emerald} rot={-3}>
				<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 54, letterSpacing: 4, color: C.creamText }}>PAINTING?</span>
			</Tag>
			<Tag x={800} y={1110} w={300} h={104} p={prog(onTwos(f), P('u03', 2), P('u03', 2) + 6)} bg={C.orange} rot={2}>
				<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 54, letterSpacing: 4, color: C.creamText }}>PRINT?</span>
			</Tag>
			<SlamWord lines={['HOW DO', 'YOU TELL?']} at={a + 2} frame={f} size={150} color={C.creamText} y={420} />
		</>) },
	{ from: LS('u04'), render: (f, a) => ( // S06 ONE TEST.
		<>
			<CanvasBG variant="ink" />
			<SlamWord lines={['ONE', 'TEST.']} at={a} frame={f} size={290} color={C.gold} y={880} />
		</>) },
	{ from: P('u04', 1), render: (f, a, b) => { // S07 TEN SECONDS + ring
		const r = prog(f, a, b);
		return (
			<>
				<CanvasBG variant="ink" />
				<svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
					<circle cx={540} cy={900} r={330} fill="none" stroke="rgba(243,236,224,0.12)" strokeWidth={22} />
					<circle cx={540} cy={900} r={330} fill="none" stroke={C.gold} strokeWidth={22} strokeLinecap="round" strokeDasharray={2 * Math.PI * 330}
						strokeDashoffset={2 * Math.PI * 330 * (1 - r)} transform="rotate(-90 540 900)" />
				</svg>
				<SlamWord lines={['10']} at={a} frame={f} size={300} color={C.creamText} y={870} />
				<SlamWord lines={['SECONDS']} at={a + 3} frame={f} size={70} color={C.gold} y={1070} font="sans" />
			</>);
	} },
	// ===== Beat 3 · the test =====
	{ from: LS('u05'), render: (f, a) => ( // S08 phone draws on, torch switches on at "phone torch"
		<>
			<CanvasBG variant="cream" />
			<Phone cx={400} cy={960} p={prog(f, a, a + 18)} beam={easeOut(prog(f, P('u05', 1) + 6, P('u05', 1) + 14))} />
			<SlamWord lines={['ANY', 'LIGHT.']} at={a + 2} frame={f} size={170} color={C.ink} y={430} />
		</>) },
	{ from: LS('u06'), render: (f, a, b) => { // S09 ACROSS: the arrow carries the L→R direction every sweep uses
		const p = easeOut(prog(f, a, a + 16));
		return (
			<>
				<CanvasBG variant="ink" />
				<HandArrow from={{ x: 90, y: 1000 }} to={{ x: 90 + 900 * p, y: 960 - 60 * p }} bend={0.2} p={p > 0.02 ? 1 : 0} color={C.gold} width={14} />
				<SlamWord lines={['ACROSS', 'IT.']} at={a + 4} frame={f} size={200} color={C.creamText} y={620} />
			</>);
	} },
	// ===== Beat 4 · test A: the flat print (same image, relief 0) =====
	{ from: LS('u07'), render: (f, a, b) => {
		const end = LS('u08');
		return (
			<Dark>
				<Plate id="s10" {...N10} relief={0} ambient={0.08} spec={0.45} torch={sweep(prog(f, a, end), 1536, 1024, 420)}
					cam={{ cx: 768, cy: 512, s: push(f, a, end, 1.25, 1.32, [P('u07', 1)]) }} />
				<Tag x={540} y={330} w={f >= P('u07', 2) ? 640 : 520} h={116} p={prog(onTwos(f), a + 2, a + 8)} bg={f >= P('u07', 2) ? C.ink : C.orange} rot={-2}>
					<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 60, letterSpacing: 6, color: f >= P('u07', 2) ? C.orange : C.creamText }}>{f >= P('u07', 2) ? '✕ NO SHADOWS' : 'FLAT PRINT'}</span>
				</Tag>
				<SlamWord lines={['DEAD.']} at={P('u07', 1)} frame={f} size={230} color={C.orange} y={1160} />
			</Dark>);
	} },
	// ===== Beat 5 · test B: the real painting, same light path =====
	{ from: LS('u08'), render: (f, a) => {
		const end = LS('u09');
		return (
			<Dark>
				<Plate id="s11" {...N10} relief={12} ambient={0.08} spec={0.45} gain={EXPO} torch={sweep(prog(f, a, end), 1536, 1024, 420)}
					cam={{ cx: 768, cy: 512, s: push(f, a, end, 1.25, 1.32) }} />
				<Tag x={540} y={330} w={640} h={116} p={prog(onTwos(f), a + 2, a + 8)} bg={C.emerald} rot={2}>
					<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 60, letterSpacing: 6, color: C.creamText }}>REAL PAINTING</span>
				</Tag>
			</Dark>);
	} },
	{ from: P('u08', 1), render: (f, a) => { // S12 WHOA: hard punch-in on petal ridges, torch moving faster
		const end = LS('u09');
		return (
			<Dark>
				<Plate id="s12" {...N10} relief={13} ambient={0.08} spec={0.45} gain={EXPO} torch={sweep(prog(f, LS('u08'), end), 1536, 1024, 420)}
					cam={{ cx: 980, cy: 330, s: 3.0 }} />
				<SlamWord lines={['WHOA.']} at={a} frame={f} size={260} color={PAINT.cream} y={1150} />
			</Dark>);
	} },
	{ from: P('u08', 2), render: (f, a) => { // S13 wide again; shadows crawl; hold for the long look
		const end = LS('u09');
		return (
			<Dark>
				<Plate id="s13" {...N10} relief={12} ambient={0.08} spec={0.45} gain={EXPO} torch={sweep(prog(f, LS('u08'), end), 1536, 1024, 420)}
					cam={{ cx: 768, cy: 512, s: push(f, a, end, 1.32, 1.4, [a + 30]) }} />
				<Tag x={540} y={330} w={820} h={116} p={prog(onTwos(f), a + 4, a + 10)} bg={C.emerald} rot={-1}>
					<span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 56, letterSpacing: 5, color: C.creamText }}>✓ THE SHADOWS MOVE</span>
				</Tag>
				<HandArrow from={{ x: 860, y: 1260 }} to={{ x: 640, y: 1010 }} p={prog(onTwos(f), a + 12, a + 22)} color={C.emerald} width={9} />
			</Dark>);
	} },
	// ===== Beat 6 · why: paintscript knife strokes, lit by the same relief light =====
	{ from: LS('u09'), render: (f, a, b) => { // S14 one knife stroke dragged across (paintscript frames 0..13, on twos)
		const dp = prog(onTwos(f), a, a + 26);
		const i = Math.min(13, Math.floor(dp * 13.99));
		return (
			<Dark>
				<Plate id="s14" {...knife(i)} relief={14} ambient={0.18} spec={0.5} torch={{ x: -200, y: 140, z: 260 }}
					cam={{ cx: lerp(170, 760, easeOut(dp)), cy: 150, s: push(f, a, b, 2.2, 2.3) }} />
				<Scrim />
			<SlamWord lines={['ONE RIDGE']} at={a + 2} frame={f} size={150} color={C.creamText} y={420} />
				<SlamWord lines={['= ONE KNIFE STROKE']} at={a + 14} frame={f} size={64} color={C.gold} y={1230} font="sans" />
			</Dark>);
	} },
	{ from: LS('u10'), render: (f, a, b) => { // S15 strokes 2..9 land (stepped), then the torch sweeps the finished passage
		const land = Math.min(21, 14 + Math.floor((onTwos(f) - a) / 3));
		const sweepP = prog(f, a + 26, b + 10);
		return (
			<Dark>
				<Plate id="s15" {...knife(land)} relief={14} ambient={0.12} spec={0.5} torch={sweep(sweepP, 1080, 1080, 300, 0.5)}
					cam={{ cx: 560, cy: 470, s: push(f, a, b, 1.18, 1.24, [a + 26]) }} />
				<Scrim />
			<SlamWord lines={['ITS OWN', 'SHADOW.']} at={a + 26} frame={f} size={150} color={C.creamText} y={330} />
			</Dark>);
	} },
	{ from: LS('u11'), render: (f, a, b) => { // S16 the real cross-section; light lowers 60° → 30° → 15°
		const p1 = P('u11', 1);
		const p2 = p1 + Math.round((b - p1) * 0.5);
		const deg = f < p1 ? 60 : f < p2 ? 30 : 15;
		return (
			<>
				<CanvasBG variant="cream" />
				<Dial deg={deg} x={110} y={720} />
				<Profile deg={deg} frame={f} drawP={prog(f, a, a + 14)} />
				<SlamWord lines={[`${shadowRatio(deg).toFixed(2)}×`]} at={deg === 60 ? a + 6 : deg === 30 ? p1 : p2} frame={f} size={190} color={C.ink} x={720} y={560} />
				<div style={{ position: 'absolute', left: 720, top: 680, transform: 'translate(-50%,0)', fontFamily: SANS, fontWeight: 600, fontSize: 34, letterSpacing: 4, color: C.emerald, whiteSpace: 'nowrap' }}>SHADOW LENGTH</div>
				<div style={{ position: 'absolute', left: 540, top: 1300, transform: 'translate(-50%,-50%)', fontFamily: SANS, fontWeight: 600, fontSize: 40, letterSpacing: 4, color: C.ink, whiteSpace: 'nowrap' }}>
					SHADOW = HEIGHT ÷ tan {deg}°
				</div>
				<div style={{ position: 'absolute', left: 540, top: 1205, transform: 'translate(-50%,0)', fontFamily: SERIF, fontStyle: 'italic', fontSize: 28, color: 'rgba(27,21,17,0.6)', whiteSpace: 'nowrap' }}>
					real cross-section of the knife strokes · height exaggerated
				</div>
			</>);
	} },
	// ===== Beat 7 · on your wall: same painting, three lights =====
	{ from: LS('u12'), render: (f, a) => (
		<>
			<Room mood="day" reveal={easeOut(prog(f, a + 3, a + 15))} zoom={push(f, a, LS('u13'), 1.0, 1.04)} />
			<SlamWord lines={['YOUR WALL.']} at={a + 2} frame={f} size={130} color={C.ink} y={420} />
		</>) },
	{ from: LS('u13'), render: (f, a) => (<><Room mood="morning" zoom={push(f, a, a + 30, 1.04, 1.07)} /><SlamWord lines={['MORNING']} at={a} frame={f} size={140} color={C.ink} y={430} /></>) },
	{ from: P('u13', 1), render: (f, a) => (<><Room mood="evening" zoom={push(f, a, a + 30, 1.55, 1.62)} /><SlamWord lines={['EVENING']} at={a} frame={f} size={140} color={C.creamText} y={430} /></>) },
	{ from: P('u13', 2), render: (f, a) => (<><Room mood="lamp" zoom={push(f, a, a + 30, 1.1, 1.14)} /><SlamWord lines={['LAMP']} at={a} frame={f} size={160} color={PAINT.coral} y={430} /></>) },
	{ from: LS('u14'), render: (f, a, b) => { // S17 triptych: the same painting under all three lights
		const names: Mood[] = ['morning', 'evening', 'lamp'];
		return (
			<>
				<CanvasBG variant="ink" />
				{names.map((nm, i) => {
					const m = MOODS[nm];
					const box = { x: 40 + i * 340, y: 620, w: 320, h: 640 };
					const br = 0.92 + 0.08 * Math.sin(f / 9 + i);
					return (
						<React.Fragment key={i}>
							<div style={{ position: 'absolute', inset: 0, filter: m.art }}>
								<Plate id={`s17${i}`} {...N10} relief={12} spec={0.55} torch={{ ...m.torch, x: m.torch.x + Math.sin(f / 22) * 160 }} ambient={m.ambient} warm={m.warm} gain={m.gain}
									cam={{ cx: 768, cy: 512, s: 0.72 }} frameBox={box} />
							</div>
							<div style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, background: m.pool, mixBlendMode: 'screen', opacity: br }} />
						</React.Fragment>
					);
				})}
				<SlamWord lines={['SAME', 'PAINTING.']} at={a} frame={f} size={140} color={C.creamText} y={390} />
				{f >= P('u14', 1) && <div style={{ position: 'absolute', left: 0, top: 230, width: 1080, height: 330, background: C.ink }} />}
				<SlamWord lines={['NEW MOOD.']} at={P('u14', 1)} frame={f} size={140} color={PAINT.coral} y={390} />
			</>);
	} },
	// ===== Beat 8 · value =====
	{ from: LS('u15'), render: (f, a) => ( // S18 callback: the print under the torch
		<Dark>
			<Plate id="s18" {...N10} relief={0} ambient={0.08} spec={0.45} torch={sweep(prog(f, a, P('u15', 1)), 1536, 1024, 420)} cam={{ cx: 768, cy: 512, s: 1.3 }} />
			<Scrim />
			<SlamWord lines={["A PRINT", "CAN'T."]} at={a + 2} frame={f} size={180} color={C.orange} y={420} />
		</Dark>) },
	{ from: P('u15', 1), render: (f, a) => (<><CanvasBG variant="ink" /><SlamWord lines={['EVER.']} at={a} frame={f} size={340} color={C.orange} y={900} /></>) },
	{ from: LS('u16'), render: (f, a) => (
		<>
			<CanvasBG variant="ink" />
			<SlamWord lines={['TEXTURE']} at={a} frame={f} size={165} color={PAINT.red} y={780} />
			<SlamWord lines={['COSTS MORE']} at={a + 10} frame={f} size={84} color={C.creamText} y={960} font="sans" />
		</>) },
	{ from: P('u16', 1), render: (f, a, b) => (
		<Dark>
			<Plate id="s21" {...N10} relief={12} ambient={0.12} spec={0.45} torch={sweep(prog(f, a, b + 20), 1536, 1024, 380)} cam={{ cx: 520, cy: 600, s: push(f, a, b, 2.2, 2.3) }} />
			<Scrim />
			<SlamWord lines={['AND LASTS', 'LONGER.']} at={a} frame={f} size={140} color={PAINT.cream} y={420} />
		</Dark>) },
	// ===== Beat 9 · the ask =====
	{ from: LS('u17'), render: (f, a) => (
		<>
			<CanvasBG variant="cream" />
			<Bookmark p={prog(f, a, a + 14)} x={540} y={900} color={C.emerald} />
			<SlamWord lines={['SAVE THIS', 'TEST.']} at={a + 2} frame={f} size={150} color={C.ink} y={430} />
		</>) },
	{ from: P('u17', 1), render: (f, a, b) => (
		<>
			<Room mood="lamp" zoom={1.5} />
			<SlamWord lines={['TONIGHT.']} at={a + 6} frame={f} size={170} color={C.creamText} y={430} />
		</>) },
	{ from: LS('u18'), render: (f, a, b) => ( // S25 the painting doing it, full bleed
		<Dark>
			<Plate id="s25" {...N10} relief={12} ambient={0.1} spec={0.45} torch={sweep(prog(f, a, b + 10), 1536, 1024, 330)} cam={{ cx: 768, cy: 512, s: push(f, a, b, 1.88, 1.95) }} />
			<Scrim />
			<SlamWord lines={['WANT ONE', 'THAT DOES', 'THIS?']} at={a + 3} frame={f} size={120} color={PAINT.cream} y={440} />
		</Dark>) },
	{ from: P('u18', 1), render: (f, a) => { // S26 end card, held to the end
		const rule = easeOut(prog(f, a + 6, a + 26));
		return (
			<>
				<CanvasBG variant="cream" />
				<SlamWord lines={['WALL', 'DECORES']} at={a} frame={f} size={170} color={C.ink} y={760} />
				<div style={{ position: 'absolute', left: 540 - 300, top: 950, width: 600 * rule, height: 6, background: C.gold }} />
				<div style={{ position: 'absolute', left: 540, top: 1010, transform: 'translate(-50%,0)', fontFamily: SANS, fontWeight: 500, fontSize: 32, letterSpacing: 12, color: C.ink, opacity: prog(f, a + 10, a + 16), whiteSpace: 'nowrap' }}>
					ARTISAN · COLLECTIVES
				</div>
				<SlamWord lines={['MESSAGE US']} at={P('u18', 2)} frame={f} size={64} color={C.emerald} y={1130} font="sans" />
				<div style={{ position: 'absolute', left: 540, top: 1230, transform: 'translate(-50%,0)', textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 34, letterSpacing: 2, color: C.ink, opacity: prog(f, P('u18', 2) + 6, P('u18', 2) + 12), whiteSpace: 'nowrap', lineHeight: 1.6 }}>
					walldecores.com · @wall_decores_artisan<br />WhatsApp 90377 90012
				</div>
			</>);
	} },
];
// close the list
const CUTS = SHOTS.map((s) => s.from);

/** Kinetic punch-ins (spec §2): inside a shot, a hard jump of ×1.07 every PUNCH frames, never in the last 8 frames
 *  of a shot; resets at every cut. Not on the hook frame-0 shot or the end card (those hold). */
const PUNCH = 22;
const punchCount = (f: number, a: number, b: number) => Math.max(0, Math.min(2, Math.floor((f - a) / PUNCH), Math.floor((b - 8 - a) / PUNCH)));
const punchScale = (f: number, a: number, b: number, hold: boolean) => (hold ? 1 : Math.pow(1.07, punchCount(f, a, b)));
export const V4_PUNCHES = SHOTS.reduce((n, s, i) => {
	if (i === 0 || i === SHOTS.length - 1) return n;
	const b = (i + 1 < SHOTS.length ? SHOTS[i + 1].from : V4_FRAMES) - 1;
	return n + punchCount(b, s.from, b);
}, 0);

// ------------------------------------------------------------------ captions: current spoken part, held to the next part
const PARTS = V4_LINES.flatMap((l) => l.parts.map((p, i) => ({ text: p.text, s: p.s, e: i + 1 < l.parts.length ? l.parts[i + 1].s : l.e + 0.25 })));
const captionAt = (t: number) => PARTS.find((p) => t >= p.s - 1 / 30 && t < p.e)?.text ?? null; // caption leads by one frame

// ------------------------------------------------------------------ sound: recorded CC0 kit only (no synthesis), voice > SFX > music
type Cue = { f: number; sfx: 'whoosh' | 'click' | 'pop' | 'riser' | 'impact' | 'tick'; vol: number };
const CUES: Cue[] = [
	{ f: 0, sfx: 'impact', vol: 0.12 },
	{ f: P('u01', 1) + 9, sfx: 'pop', vol: 0.1 },
	{ f: LS('u02'), sfx: 'impact', vol: 0.16 },
	{ f: P('u02', 1) + 8, sfx: 'pop', vol: 0.1 },
	{ f: P('u03', 1), sfx: 'tick', vol: 0.12 },
	{ f: P('u03', 2), sfx: 'tick', vol: 0.12 },
	{ f: LS('u04'), sfx: 'impact', vol: 0.13 },
	{ f: P('u04', 1), sfx: 'pop', vol: 0.1 },
	{ f: P('u05', 1) + 6, sfx: 'click', vol: 0.18 },
	{ f: LS('u06') - 2, sfx: 'whoosh', vol: 0.12 },
	{ f: P('u07', 1), sfx: 'impact', vol: 0.12 },
	{ f: LS('u09') - 30, sfx: 'riser', vol: 0.08 },
	{ f: P('u08', 1), sfx: 'pop', vol: 0.12 },
	{ f: LS('u09'), sfx: 'whoosh', vol: 0.1 },
	{ f: LS('u10') + 26, sfx: 'tick', vol: 0.12 },
	{ f: LS('u11'), sfx: 'tick', vol: 0.1 },
	{ f: P('u11', 1), sfx: 'tick', vol: 0.1 },
	{ f: LS('u13'), sfx: 'pop', vol: 0.08 },
	{ f: P('u13', 1), sfx: 'pop', vol: 0.08 },
	{ f: P('u13', 2), sfx: 'pop', vol: 0.08 },
	{ f: P('u15', 1), sfx: 'impact', vol: 0.16 },
	{ f: LS('u16'), sfx: 'pop', vol: 0.1 },
	{ f: LS('u17'), sfx: 'click', vol: 0.14 },
	{ f: P('u18', 1), sfx: 'impact', vol: 0.12 },
];
const speaking = (f: number) => V4_LINES.some((l) => f >= fr(l.s) - 6 && f <= fr(l.e) + 6);

export const VoxKineticShadow: React.FC<{ music?: boolean; vo?: boolean }> = ({ music = false, vo = !V4_NOMINAL }) => {
	const frame = useCurrentFrame();
	let i = 0;
	while (i + 1 < SHOTS.length && frame >= SHOTS[i + 1].from) i++;
	const a = SHOTS[i].from;
	const b = (i + 1 < SHOTS.length ? SHOTS[i + 1].from : V4_FRAMES) - 1;
	const cap = captionAt(frame / FPS);
	const onEnd = i === SHOTS.length - 1;
	return (
		<AbsoluteFill style={{ background: C.ink }}>
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${punchScale(frame, a, b, onEnd || i === 0)})`, transformOrigin: '540px 900px' }}>
				{SHOTS[i].render(frame, a, b)}
			</div>
			{!onEnd && <Pill text={cap} />}
			{vo && <Audio src={staticFile('vox4/vo.wav')} />}
			{music && (
				<Audio src={staticFile('vox4/music.mp3')} volume={(f) => interpolate(f, [0, 6, V4_FRAMES - 45, V4_FRAMES - 1], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) * (speaking(f) ? 0.07 : 0.17)} />
			)}
			{CUES.map((c, k) => (
				<Sequence key={k} from={Math.max(0, c.f)} durationInFrames={90} layout="none">
					<Audio src={staticFile(`vox4/sfx/${c.sfx}.ogg`)} volume={c.vol} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};

export const V4_CUTS = CUTS;
