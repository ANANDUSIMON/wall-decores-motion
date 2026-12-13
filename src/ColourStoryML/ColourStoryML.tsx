import React from "react";
import { AbsoluteFill, Audio, Easing, random, spring, staticFile, useCurrentFrame } from "remotion";
import "./fonts";
import { BEATS, C, EASE, FPS, H, INOUT, ROOMS, RoomId, SAFE_BOTTOM, SAFE_TOP, T, VO_VOICE, W, beatSize } from "./config";
import glyphsData from "./glyphs.json";

// ── Malayalam text: pre-shaped vector glyphs, not live browser text ──────────
// GitHub Actions' headless-Chromium build shapes this font's Malayalam text
// incorrectly (confirmed against a local build that renders it fine) — a
// renderer-specific text-shaping gap, not a @font-face/loading bug. Shaping it
// ourselves (scripts/colour/shape_glyphs.py, HarfBuzz + fontTools outlines) and
// drawing the result as plain SVG <path> data sidesteps browser text-shaping
// altogether, so it looks identical on any Chromium build.
type GlyphEntry = { glyphs: { d: string; x: number; y: number }[]; width: number; ascent: number; descent: number; upem: number };
const GLYPHS = glyphsData as Record<string, GlyphEntry>;
const Gly: React.FC<{ text: string; weight: 700 | 800; size: number; color: string; style?: React.CSSProperties }> = ({ text, weight, size, color, style }) => {
  const g = GLYPHS[`${text}|${weight}`];
  if (!g) return null;
  const scale = size / g.upem;
  return (
    <svg
      width={g.width * scale}
      height={(g.ascent - g.descent) * scale}
      viewBox={`0 ${-g.ascent} ${g.width} ${g.ascent - g.descent}`}
      style={{ display: "inline-block", overflow: "visible", ...style }}
    >
      <g fill={color}>
        {g.glyphs.map((gl, i) => (
          <path key={i} d={gl.d} transform={`translate(${gl.x} ${gl.y})`} />
        ))}
      </g>
    </svg>
  );
};

// ── helpers ──────────────────────────────────────────────────
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Progress through [a,b]. Clamped — anything it drives is gated to its own window. */
const prog = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => e(clamp01((t - a) / (b - a)));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SINE = Easing.inOut(Easing.sin);
const M = (f: string) => staticFile(`colour-ml/matte/${f}.png`);

/**
 * Luma-matte threshold. A grayscale matte (Revoy's scanned paint, rank-equalised)
 * becomes a soft-edged reveal: visible where matte < th. p 0→1 sweeps th so the
 * reveal starts empty and ends fully covered. `ahead` pushes the front forward
 * (used for the band of wet colour that runs ahead of the image).
 */
const K = 7;
const Thr: React.FC<{ id: string; p: number; ahead?: number }> = ({ id, p, ahead = 0 }) => {
  const th = p * (1 + 1 / K) + ahead;
  return (
    <filter id={id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope={-K} intercept={K * th} />
        <feFuncG type="linear" slope={-K} intercept={K * th} />
        <feFuncB type="linear" slope={-K} intercept={K * th} />
      </feComponentTransfer>
    </filter>
  );
};
/** A mask made from a matte image laid over a rectangle. */
const MatteMask: React.FC<{ id: string; matte: string; p: number; x: number; y: number; w: number; h: number; ahead?: number }> = ({ id, matte, p, x, y, w, h, ahead }) => (
  <>
    <Thr id={`${id}-f`} p={p} ahead={ahead} />
    <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h}>
      <image href={M(matte)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" filter={`url(#${id}-f)`} />
    </mask>
  </>
);

// Camera over a 2160×3840 room shown in a 1080×1920 frame: scale s ≥ 1 about a focus point.
const roomCam = (s: number, fx: number, fy: number, vw = W, vh = H, base = 0.5) => {
  const k = base * s;
  const hw = vw / 2 / k, hh = vh / 2 / k;
  const cx = Math.max(hw, Math.min(2160 - hw, fx));
  const cy = Math.max(hh, Math.min(3840 - hh, fy));
  return `translate(${vw / 2} ${vh / 2}) scale(${k}) translate(${-cx} ${-cy})`;
};

// ── room with a painting brushed onto the wall ───────────────
const Room: React.FC<{ id: RoomId; t: number; a: number; b: number; reveal: number; uid: string; vw?: number; vh?: number; base?: number; camScale?: [number, number]; onArt?: boolean }> = ({
  id, t, a, b, reveal, uid, vw = W, vh = H, base = 0.5, camScale = [1.0, 1.1], onArt = false,
}) => {
  const r = ROOMS[id];
  const pcx = r.x + r.w / 2, pcy = r.y + r.h / 2;
  const cp = prog(t, a, b, SINE);
  const s = lerp(camScale[0], camScale[1], cp);
  const fx = onArt ? pcx : lerp(1080, pcx, cp), fy = onArt ? pcy : lerp(1920, pcy, cp);
  const rp = prog(t, reveal, reveal + 1.15, Easing.bezier(0.3, 0.1, 0.3, 1));
  const done = t >= reveal + 1.15;
  const settle = prog(t, reveal + 0.7, reveal + 1.5, EASE);
  const sheen = prog(t, reveal + 1.0, reveal + 2.0, INOUT);
  return (
    <g transform={roomCam(s, fx, fy, vw, vh, base)}>
      <image href={staticFile(r.img)} x={0} y={0} width={2160} height={3840} />
      {rp > 0 && (
        <>
          <defs>
            <MatteMask id={`${uid}-pm`} matte="paint_lr" p={rp} x={r.x} y={r.y} w={r.w} h={r.h} />
            <MatteMask id={`${uid}-pf`} matte="paint_lr" p={rp} ahead={0.16} x={r.x} y={r.y} w={r.w} h={r.h} />
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16" /></filter>
            <clipPath id={`${uid}-cl`}><rect x={r.x} y={r.y} width={r.w} height={r.h} /></clipPath>
            <linearGradient id={`${uid}-sg`} x1="0" y1="0" x2="1" y2="0.35">
              <stop offset={lerp(-0.3, 1.0, sheen)} stopColor="#fff" stopOpacity="0" />
              <stop offset={lerp(-0.15, 1.15, sheen)} stopColor="#fff" stopOpacity="0.45" />
              <stop offset={lerp(0.0, 1.3, sheen)} stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* cast shadow + float frame arrive as the paint settles */}
          <rect x={r.x + 14} y={r.y + 26} width={r.w} height={r.h} fill="#1a0f08" opacity={0.42 * settle} filter={`url(#${uid}-sh)`} />
          <rect x={r.x - 12} y={r.y - 12} width={r.w + 24} height={r.h + 24} fill="#2b1d13" opacity={settle} />
          {/* wet colour runs just ahead of the image */}
          {!done && <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.front} mask={`url(#${uid}-pf)`} />}
          <image href={staticFile(r.art)} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="xMidYMid slice"
            mask={done ? undefined : `url(#${uid}-pm)`} />
          {/* room light falls across the canvas too */}
          <image href={staticFile(r.light)} x={0} y={0} width={2160} height={3840} preserveAspectRatio="none"
            clipPath={`url(#${uid}-cl)`} opacity={0.28 * rp} style={{ mixBlendMode: "multiply" }} />
          {sheen > 0 && sheen < 1 && <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={`url(#${uid}-sg)`} style={{ mixBlendMode: "screen" }} />}
        </>
      )}
    </g>
  );
};

// ── macro scenes (full-frame painting texture) ───────────────
const Macro: React.FC<{ t: number; a: number; b: number; src: string; iw: number; ih: number; from: [number, number, number]; to: [number, number, number]; sweep?: [number, number] }> = ({
  t, a, b, src, iw, ih, from, to, sweep,
}) => {
  // [cx, cy, zoom] in image px; zoom 1 = image height fills the frame
  const p = prog(t, a, b, Easing.bezier(0.2, 0.6, 0.3, 1));
  const cx = lerp(from[0], to[0], p), cy = lerp(from[1], to[1], p), z = lerp(from[2], to[2], p);
  const k = (H / ih) * z;
  const sp = sweep ? prog(t, sweep[0], sweep[1], INOUT) : 0;
  return (
    <g>
      <image href={staticFile(src)} x={0} y={0} width={iw} height={ih} transform={`translate(${W / 2} ${H / 2}) scale(${k}) translate(${-cx} ${-cy})`} />
      {sweep && sp > 0 && sp < 1 && (
        <g style={{ mixBlendMode: "screen" }} opacity={0.55}>
          <defs>
            <linearGradient id={`sw-${src}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFE0A8" stopOpacity="0" />
              <stop offset="0.5" stopColor="#FFE0A8" stopOpacity="0.9" />
              <stop offset="1" stopColor="#FFE0A8" stopOpacity="0" />
            </linearGradient>
            <filter id={`swb-${src}`}><feGaussianBlur stdDeviation="30" /></filter>
          </defs>
          <rect x={lerp(-900, W + 300, sp)} y={-400} width={600} height={H + 800} fill={`url(#sw-${src})`} transform={`rotate(16 ${W / 2} ${H / 2})`} filter={`url(#swb-${src})`} />
        </g>
      )}
    </g>
  );
};

// ── the four finished rooms, brushed on tile by tile ─────────
const Grid: React.FC<{ t: number; a: number }> = ({ t, a }) => {
  const order: RoomId[] = ["R4", "R2", "R3", "R1"];
  const lines = prog(t, a + 0.75, a + 1.25, EASE);
  return (
    <g>
      <rect width={W} height={H} fill={C.ink} />
      {order.map((id, i) => {
        const tx = (i % 2) * (W / 2), ty = Math.floor(i / 2) * (H / 2);
        const at = a + 0.05 + i * 0.16;
        const p = prog(t, at, at + 0.75, Easing.bezier(0.3, 0.1, 0.3, 1));
        const uid = `g${i}`;
        return (
          <g key={id} transform={`translate(${tx} ${ty})`}>
            <defs>
              <MatteMask id={`${uid}-m`} matte="bloom" p={p} x={0} y={0} w={W / 2} h={H / 2} />
              <MatteMask id={`${uid}-f`} matte="bloom" p={p} ahead={0.14} x={0} y={0} w={W / 2} h={H / 2} />
              <clipPath id={`${uid}-c`}><rect width={W / 2} height={H / 2} /></clipPath>
            </defs>
            <g clipPath={`url(#${uid}-c)`}>
              {p < 1 && <rect width={W / 2} height={H / 2} fill={ROOMS[id].front} mask={`url(#${uid}-f)`} />}
              <g mask={p < 1 ? `url(#${uid}-m)` : undefined}>
                {/* already-finished room: reveal time far in the past */}
                <Room id={id} t={t} a={a} b={a + 6} reveal={-10} uid={`${uid}-r`} vw={W / 2} vh={H / 2} base={0.5} camScale={[1.04, 1.12]} onArt />
              </g>
            </g>
          </g>
        );
      })}
      <rect x={W / 2 - 3} y={H / 2 - (H / 2) * lines} width={6} height={H * lines} fill={C.gold} />
      <rect x={W / 2 - (W / 2) * lines} y={H / 2 - 3} width={W * lines} height={6} fill={C.gold} />
    </g>
  );
};

// ── end card: brand colours brushed across, then the wordmark ─
// Strokes frame the type (top and bottom); the middle stays clear ink so gold and colour read.
const STROKES = [
  { y: 30, h: 170, c: "#D57A27", at: 0.0, flip: true },
  { y: 205, h: 220, c: "#D7431E", at: 0.12, flip: false },
  { y: 1345, h: 200, c: "#0C6B5E", at: 0.26, flip: true },
  { y: 1560, h: 230, c: "#C84210", at: 0.4, flip: false },
];
const End: React.FC<{ t: number; a: number }> = ({ t, a }) => (
  <g>
    <rect width={W} height={H} fill={C.ink} />
    {STROKES.map((s, i) => {
      const p = prog(t, a + s.at, a + s.at + 0.7, Easing.bezier(0.3, 0.1, 0.3, 1));
      const drift = (t - a) * 8 * (s.flip ? -1 : 1);
      const uid = `es${i}`;
      return (
        <g key={i} transform={`translate(${(s.flip ? W + 80 : -80) + drift} ${s.y}) scale(${s.flip ? -1 : 1} 1)`} opacity={0.92}>
          <defs>
            <MatteMask id={`${uid}-p`} matte="swatch_prog" p={p} x={0} y={0} w={W + 160} h={s.h} />
            <mask id={`${uid}-s`} maskUnits="userSpaceOnUse" x={0} y={0} width={W + 160} height={s.h}>
              <image href={M("swatch_shape")} width={W + 160} height={s.h} preserveAspectRatio="none" />
            </mask>
          </defs>
          <g mask={`url(#${uid}-s)`}>
            <g mask={`url(#${uid}-p)`}>
              <rect width={W + 160} height={s.h} fill={s.c} />
              <image href={staticFile("brush/revoy/texture-traditional_1DryStroke_deevad.png")} x={0} y={-s.h * 2} width={W + 160} height={(W + 160) * 1.53} preserveAspectRatio="none" opacity={0.22} />
            </g>
          </g>
        </g>
      );
    })}
  </g>
);

// ── scene list. Overlaps are the fluid / wet-smear transitions. ──
type Scene = { id: string; a: number; b: number; tr?: { matte: string; front: string; dur: number } };
const SCENES: Scene[] = [
  { id: "hook", a: 0, b: T.v2 + 0.35 },
  { id: "macro", a: T.v2 - 0.35, b: T.v3 + 0.35, tr: { matte: "wet_tb", front: "#C84210", dur: 0.7 } },
  { id: "R4", a: T.v3 - 0.4, b: T.v5 + 0.35, tr: { matte: "bloom", front: "#E8D2B6", dur: 0.75 } },
  { id: "R2", a: T.v5 - 0.4, b: T.v6 + 0.35, tr: { matte: "bloom", front: "#D57A27", dur: 0.75 } },
  { id: "R3", a: T.v6 - 0.4, b: T.v7 + 0.35, tr: { matte: "wet_tb", front: "#0C6B5E", dur: 0.7 } },
  { id: "R1", a: T.v7 - 0.4, b: T.v8 + 0.35, tr: { matte: "bloom", front: "#C84210", dur: 0.75 } },
  { id: "grid", a: T.v8 - 0.35, b: T.v9 + 0.35, tr: { matte: "wet_tb", front: C.gold, dur: 0.6 } },
  { id: "end", a: T.v9 - 0.35, b: 40, tr: { matte: "bloom", front: "#D7431E", dur: 0.7 } },
];

const SceneBody: React.FC<{ s: Scene; t: number }> = ({ s, t }) => {
  switch (s.id) {
    case "hook":
      return <Macro t={t} a={0} b={s.b} src="tot/img/N10.jpg" iw={1536} ih={1024} from={[760, 470, 2.4]} to={[700, 500, 1.7]} sweep={[0.15, 1.6]} />;
    case "macro":
      return <Macro t={t} a={s.a} b={s.b} src="tot/img/P5.jpg" iw={2304} ih={1792} from={[1250, 820, 1.35]} to={[1050, 900, 1.15]} sweep={[s.a + 0.6, s.a + 2.2]} />;
    case "R4": return <Room id="R4" t={t} a={s.a} b={s.b} reveal={T.v4 - 0.05} uid="r4" />;
    case "R2": return <Room id="R2" t={t} a={s.a} b={s.b} reveal={T.v5b - 0.1} uid="r2" />;
    case "R3": return <Room id="R3" t={t} a={s.a} b={s.b} reveal={T.v6b - 0.1} uid="r3" camScale={[1.0, 1.05]} />;
    case "R1": return <Room id="R1" t={t} a={s.a} b={s.b} reveal={T.v7b - 0.1} uid="r1" />;
    case "grid": return <Grid t={t} a={s.a} />;
    case "end": return <End t={t} a={s.a + 0.2} />;
    default: return null;
  }
};

const SceneLayer: React.FC<{ s: Scene; t: number }> = ({ s, t }) => {
  const tr = s.tr;
  const p = tr ? prog(t, s.a, s.a + tr.dur, Easing.bezier(0.35, 0, 0.25, 1)) : 1;
  const uid = `tr-${s.id}`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      {tr && p < 1 && (
        <defs>
          <MatteMask id={`${uid}-m`} matte={tr.matte} p={p} x={0} y={0} w={W} h={H} />
          <MatteMask id={`${uid}-f`} matte={tr.matte} p={p} ahead={0.12} x={0} y={0} w={W} h={H} />
        </defs>
      )}
      {tr && p < 1 && <rect width={W} height={H} fill={tr.front} mask={`url(#${uid}-f)`} />}
      <g mask={tr && p < 1 ? `url(#${uid}-m)` : undefined}>
        <SceneBody s={s} t={t} />
      </g>
    </svg>
  );
};

// ── big coloured headlines on a painted swatch ───────────────
const LEAD = 0.1;
// Revoy's 5 real scanned textures, one per beat (cycled) instead of always the same
// file — each swatch's grain is genuinely different, not a repeated single asset.
const REVOY = [
  "1DryStroke", "2Chaos", "3Watercolortexture", "4Weteffect", "5watercoloreffects",
].map((n) => `brush/revoy/texture-traditional_${n}_deevad.png`);

/** Swatch base tone: a dark, desaturated version of the headline's own color (same
 * hue family), not one flat near-black for every beat — the paint reads as mixed
 * *from* that color rather than an unrelated backdrop behind it. */
const swatchTone = (hex: string, lightness = 0.14) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, bch = (n & 255) / 255;
  const max = Math.max(r, g, bch), min = Math.min(r, g, bch);
  let h = 0; const d = max - min;
  if (d) {
    if (max === r) h = ((g - bch) / d) % 6;
    else if (max === g) h = (bch - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const s = 0.5; const l = lightness;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r2, g2, b2] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to255 = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to255(r2)}${to255(g2)}${to255(b2)}`;
};

const Headline: React.FC<{ t: number; frame: number }> = ({ t, frame }) => (
  <>
    {BEATS.map((b, i) => {
      const a = T[b.at] - LEAD;
      const end = T[b.until] - LEAD - 0.04;
      if (t < a - 0.05 || t > end) return null;
      const out = prog(t, end - 0.16, end, INOUT);
      const size = beatSize(b);
      const lh = size * 1.32;
      const PAD_X = 80, PAD_Y = 60;
      // Swatch width measured from the actual shaped glyph widths (glyphs.json), not guessed —
      // this was the bug: every beat used a fixed 1010px bar regardless of how short its text was.
      const textW = Math.max(...b.lines.map((ln) => {
        const g = GLYPHS[`${ln}|800`];
        return g ? (g.width / g.upem) * size : 0;
      }));
      const sw = Math.round(Math.min(1010, Math.max(420, textW + PAD_X * 2)));
      const sh = b.lines.length * lh + PAD_Y * 2;
      const sp = prog(t, a - 0.04, a + 0.32, Easing.bezier(0.3, 0.1, 0.3, 1));
      const uid = `hl${i}`;
      const top = b.band === "bottom" ? H - SAFE_BOTTOM - 30 - sh : b.band === "mid" ? H / 2 - sh / 2 : SAFE_TOP + 70;
      const swatchColor = b.swatch ?? swatchTone(b.color);
      return (
        <div key={i} style={{ position: "absolute", left: (W - sw) / 2, top, width: sw, height: sh, opacity: 1 - out, transform: `translateY(${-30 * out}px)` }}>
          <svg width={sw} height={sh} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <defs>
              <MatteMask id={`${uid}-p`} matte="swatch_prog" p={sp} x={0} y={0} w={sw} h={sh} />
              <mask id={`${uid}-s`} maskUnits="userSpaceOnUse" x={0} y={0} width={sw} height={sh}>
                <image href={M("swatch_shape")} width={sw} height={sh} preserveAspectRatio="none" />
              </mask>
            </defs>
            <g mask={`url(#${uid}-s)`}>
              <g mask={`url(#${uid}-p)`}>
                <rect width={sw} height={sh} fill={swatchColor} opacity={0.93} />
                {/* Revoy's dry-brush streaks show through the swatch paint — a different real scan per beat */}
                <image href={staticFile(REVOY[i % REVOY.length])} x={0} y={-sh} width={sw} height={sw * 1.53} preserveAspectRatio="none" opacity={0.13} />
              </g>
            </g>
          </svg>
          <div style={{ position: "absolute", left: 0, top: PAD_Y - 2, width: sw, textAlign: "center" }}>
            {b.lines.map((ln, j) => {
              const la = b.lineAt?.[j] ? T[b.lineAt[j] as string] - LEAD : a + 0.06 + j * 0.1;
              const sprg = spring({ frame: frame - Math.round(la * FPS), fps: FPS, config: { damping: 11, stiffness: 170, mass: 0.6 } });
              return (
                <div key={j} style={{
                  lineHeight: `${lh}px`,
                  transform: `translateY(${(1 - sprg) * 46}px) scale(${0.55 + 0.45 * sprg})`, opacity: clamp01(sprg * 1.6),
                  filter: `drop-shadow(0 4px 0 rgba(0,0,0,0.35)) drop-shadow(0 0 17px ${b.color}66)`,
                }}>
                  <Gly text={ln} weight={800} size={size} color={b.color} />
                </div>
              );
            })}
          </div>
        </div>
      );
    })}
  </>
);

// ── end card type (over the End scene) ───────────────────────
const EndType: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const a = T.v9 - LEAD;
  if (t < a) return null;
  const word = "WALL DECORES";
  const l1 = prog(t, T.v9b - LEAD, T.v9b + 0.3, EASE);
  const l2 = spring({ frame: frame - Math.round((T.v9c - LEAD) * FPS), fps: FPS, config: { damping: 10, stiffness: 160, mass: 0.6 } });
  const pulse = 1 + 0.04 * Math.max(0, Math.sin((t - T.v9c) * 6));
  const contact = prog(t, T.v9c + 0.6, T.v9c + 1.2, EASE);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 455, width: W, textAlign: "center", whiteSpace: "pre" }}>
        {word.split("").map((ch, i) => {
          const s = spring({ frame: frame - Math.round((a + i * 0.035) * FPS), fps: FPS, config: { damping: 12, stiffness: 180, mass: 0.5 } });
          return (
            <span key={i} style={{
              display: "inline-block", fontFamily: "Cormorant Garamond", fontWeight: 600, fontSize: 124, letterSpacing: "0.08em",
              color: C.goldLight, opacity: clamp01(s * 1.5), transform: `translateY(${(1 - s) * 60}px) scale(${0.6 + 0.4 * s})`,
              textShadow: "0 6px 0 rgba(0,0,0,0.4), 0 0 40px rgba(242,213,146,0.45)",
            }}>{ch === " " ? " " : ch}</span>
          );
        })}
        <div style={{ marginTop: 6, fontFamily: "Inter", fontWeight: 400, fontSize: 28, letterSpacing: "0.5em", color: C.cream, opacity: prog(t, a + 0.5, a + 1.0) }}>ARTISAN · COLLECTIVES</div>
      </div>
      <div style={{ position: "absolute", top: 735, width: W, textAlign: "center", opacity: l1, transform: `translateY(${24 * (1 - l1)}px)`,
        filter: "drop-shadow(0 3px 0 rgba(0,0,0,0.45))" }}>
        <div style={{ display: "flex", justifyContent: "center" }}><Gly text="നിങ്ങളുടെ ചുമരിന്" weight={700} size={64} color={C.cream} /></div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}><Gly text="ജീവൻ നൽകാൻ," weight={800} size={84} color="#FFB44A" /></div>
      </div>
      <div style={{ position: "absolute", top: 1000, left: W / 2 - 460, width: 920, height: 140, borderRadius: 80, background: "linear-gradient(90deg,#FF7A52,#FFB44A)",
        display: "flex", alignItems: "center", justifyContent: "center", opacity: clamp01(l2 * 1.5), transform: `scale(${(0.5 + 0.5 * l2) * pulse})`,
        boxShadow: "0 14px 40px rgba(255,122,82,0.45)" }}>
        <Gly text="ഇന്നുതന്നെ മെസ്സേജ് ചെയ്യൂ!" weight={800} size={56} color={C.ink} />
      </div>
      <div style={{ position: "absolute", top: 1190, width: W, textAlign: "center", opacity: contact, fontFamily: "Inter", fontWeight: 500, fontSize: 30, color: C.cream, letterSpacing: "0.03em" }}>
        @wall_decores_artisan <span style={{ color: C.gold }}>·</span> 9037790012
        <div style={{ fontSize: 26, marginTop: 8, color: "rgba(246,239,227,0.75)" }}>walldecores.com</div>
      </div>
    </AbsoluteFill>
  );
};

export const ColourStoryML: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      {SCENES.map((s) => (t >= s.a && t <= s.b ? <SceneLayer key={s.id} s={s} t={t} /> : null))}
      {/* soft top shade so the headline band always reads */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,8,6,0.35) 0%, rgba(10,8,6,0) 32%)", opacity: t < T.v9 - 0.35 ? 1 : 0 }} />
      <Headline t={t} frame={frame} />
      <EndType t={t} frame={frame} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.3) 100%)" }} />
      <AbsoluteFill style={{
        opacity: 0.06, mixBlendMode: "overlay", backgroundImage: `url(${staticFile("reel/img/grain.png")})`, backgroundSize: "512px 512px",
        backgroundPosition: `${Math.floor(random(`gx${frame}`) * 512)}px ${Math.floor(random(`gy${frame}`) * 512)}px`,
      }} />
      {withAudio && <Audio src={staticFile(`colour-ml/audio/vo_master.wav`)} />}
      <div style={{ display: "none" }}>{VO_VOICE}</div>
    </AbsoluteFill>
  );
};
