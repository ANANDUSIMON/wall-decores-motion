import React from "react";
import { AbsoluteFill, Audio, Easing, random, spring, staticFile, useCurrentFrame } from "remotion";
import "./fonts";
import { BEATS, C, EASE, FPS, H, INOUT, ROOMS, ROOM_ORDER, RoomId, SAFE_BOTTOM, SAFE_TOP, T, VO_VOICE, W, beatSize } from "./config";
import glyphsData from "./glyphs.json";

// ── Malayalam text: pre-shaped vector glyphs, not live browser text ──────────
// Same reasoning as ColourStoryML: GitHub Actions' headless-Chromium build does
// not shape this font's Malayalam text correctly, independent of the renderer
// build it was previously confirmed to render in; drawing pre-shaped SVG <path>
// data sidesteps browser text-shaping entirely.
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
const prog = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => e(clamp01((t - a) / (b - a)));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SINE = Easing.inOut(Easing.sin);
const M = (f: string) => staticFile(`colour-ml/matte/${f}.png`);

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
const MatteMask: React.FC<{ id: string; matte: string; p: number; x: number; y: number; w: number; h: number; ahead?: number }> = ({ id, matte, p, x, y, w, h, ahead }) => (
  <>
    <Thr id={`${id}-f`} p={p} ahead={ahead} />
    <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h}>
      <image href={M(matte)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" filter={`url(#${id}-f)`} />
    </mask>
  </>
);

// A photographic still with a slow Ken Burns push between two [cx,cy,zoom] keyframes
// (zoom 1 = image height fills the frame). Used for both the painting macro close-ups
// and the already-finished room photos — neither needs compositing, unlike
// ColourStoryML's bare-wall rooms, so one generic camera component covers both.
const Photo: React.FC<{ t: number; a: number; b: number; src: string; iw: number; ih: number; from: [number, number, number]; to: [number, number, number]; vw?: number; vh?: number; sweep?: [number, number] }> = ({
  t, a, b, src, iw, ih, from, to, vw = W, vh = H, sweep,
}) => {
  const p = prog(t, a, b, Easing.bezier(0.2, 0.6, 0.3, 1));
  const cx = lerp(from[0], to[0], p), cy = lerp(from[1], to[1], p), z = lerp(from[2], to[2], p);
  const k = (vh / ih) * z;
  const sp = sweep ? prog(t, sweep[0], sweep[1], INOUT) : 0;
  return (
    <g>
      <image href={staticFile(src)} x={0} y={0} width={iw} height={ih} transform={`translate(${vw / 2} ${vh / 2}) scale(${k}) translate(${-cx} ${-cy})`} />
      {sweep && sp > 0 && sp < 1 && (
        <g style={{ mixBlendMode: "screen" }} opacity={0.5}>
          <defs>
            <linearGradient id={`sw-${src}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFE0A8" stopOpacity="0" />
              <stop offset="0.5" stopColor="#FFE0A8" stopOpacity="0.9" />
              <stop offset="1" stopColor="#FFE0A8" stopOpacity="0" />
            </linearGradient>
            <filter id={`swb-${src}`}><feGaussianBlur stdDeviation="30" /></filter>
          </defs>
          <rect x={lerp(-vw, vw * 2, sp)} y={-vh * 0.3} width={vw * 0.5} height={vh * 1.6} fill={`url(#sw-${src})`} transform={`rotate(16 ${vw / 2} ${vh / 2})`} filter={`url(#swb-${src})`} />
        </g>
      )}
    </g>
  );
};

// ── four finished rooms, brushed in tile by tile ─────────────
const Grid: React.FC<{ t: number; a: number }> = ({ t, a }) => {
  const lines = prog(t, a + 0.75, a + 1.25, EASE);
  return (
    <g>
      <rect width={W} height={H} fill={C.ink} />
      {ROOM_ORDER.map((id, i) => {
        const r = ROOMS[id];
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
              {p < 1 && <rect width={W / 2} height={H / 2} fill={r.accent} mask={`url(#${uid}-f)`} />}
              <g mask={p < 1 ? `url(#${uid}-m)` : undefined}>
                <Photo t={t} a={a} b={a + 6} src={r.room} iw={r.roomW} ih={r.roomH} from={[r.roomW / 2, r.roomH * 0.42, 1.0]} to={[r.roomW / 2, r.roomH * 0.42, 1.0]} vw={W / 2} vh={H / 2} />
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

// ── end card: brand colour bands, then the wordmark ───────────
const STROKES = [
  { y: 30, h: 170, c: "#5B8DEF", at: 0.0, flip: true },
  { y: 205, h: 220, c: "#D7431E", at: 0.12, flip: false },
  { y: 1345, h: 200, c: "#FFB347", at: 0.26, flip: true },
  { y: 1560, h: 230, c: "#FF7FA6", at: 0.4, flip: false },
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
              <image href={staticFile("brush/revoy/texture-traditional_2Chaos_deevad.png")} x={0} y={-s.h * 2} width={W + 160} height={(W + 160) * 1.53} preserveAspectRatio="none" opacity={0.2} />
            </g>
          </g>
        </g>
      );
    })}
  </g>
);

// ── scene list. Overlaps are the brush-stroke wipe transitions. ──
type Scene = { id: string; a: number; b: number; tr?: { matte: string; front: string; dur: number } };
const SCENES: Scene[] = [
  { id: "hook", a: 0, b: T.v3 + 0.35 },
  { id: "bedroom", a: T.v3 - 0.4, b: T.v4 + 0.35, tr: { matte: "wet_tb", front: "#17324A", dur: 0.7 } },
  { id: "living", a: T.v4 - 0.4, b: T.v5 + 0.35, tr: { matte: "bloom", front: "#7A2E42", dur: 0.75 } },
  { id: "penthouse", a: T.v5 - 0.4, b: T.v6 + 0.35, tr: { matte: "bloom", front: "#1F3A6B", dur: 0.75 } },
  { id: "dining", a: T.v6 - 0.4, b: T.v7 + 0.35, tr: { matte: "wet_tb", front: "#7A4514", dur: 0.7 } },
  { id: "grid", a: T.v7 - 0.4, b: T.v8 + 0.35, tr: { matte: "wet_tb", front: C.gold, dur: 0.6 } },
  { id: "end", a: T.v8 - 0.4, b: 40, tr: { matte: "bloom", front: "#D7431E", dur: 0.7 } },
];

// Each room scene: a tight macro pan across its painting, holding as the headline
// pops in, then a slow pull-back to the finished, fully-lit room.
const RoomScene: React.FC<{ id: RoomId; t: number; a: number; b: number }> = ({ id, t, a, b }) => {
  const r = ROOMS[id];
  const cut = a + 1.15; // macro -> room cut, brushed via the scene's own entry wipe + a quick cross-fade here
  const inMacro = t < cut;
  const fade = prog(t, cut - 0.1, cut + 0.18, EASE);
  return (
    <g>
      {fade < 1 && (
        <g opacity={1 - fade}>
          <Photo t={t} a={a} b={cut} src={r.macro} iw={r.macroW} ih={r.macroH}
            from={[r.macroW * 0.3, r.macroH * 0.6, 1.5]} to={[r.macroW * 0.62, r.macroH * 0.42, 1.15]}
            sweep={[a + 0.25, a + 1.0]} />
        </g>
      )}
      {fade > 0 && (
        <g opacity={fade}>
          <Photo t={t} a={cut} b={b + 0.5} src={r.room} iw={r.roomW} ih={r.roomH}
            from={[r.roomW / 2, r.roomH * 0.46, 1.02]} to={[r.roomW / 2, r.roomH * 0.4, 0.92]} />
        </g>
      )}
    </g>
  );
};

const SceneBody: React.FC<{ s: Scene; t: number }> = ({ s, t }) => {
  switch (s.id) {
    case "hook":
      return <Photo t={t} a={0} b={s.b} src={ROOMS.penthouse.room} iw={ROOMS.penthouse.roomW} ih={ROOMS.penthouse.roomH}
        from={[ROOMS.penthouse.roomW * 0.5, ROOMS.penthouse.roomH * 0.3, 1.5]} to={[ROOMS.penthouse.roomW * 0.5, ROOMS.penthouse.roomH * 0.5, 1.75]} />;
    case "bedroom": case "living": case "penthouse": case "dining":
      return <RoomScene id={s.id as RoomId} t={t} a={s.a} b={s.b} />;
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
const REVOY = [
  "1DryStroke", "2Chaos", "3Watercolortexture", "4Weteffect", "5watercoloreffects",
].map((n) => `brush/revoy/texture-traditional_${n}_deevad.png`);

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
  const a = T.v8 - LEAD;
  if (t < a) return null;
  const word = "WALL DECORES";
  const l1 = prog(t, T.v8b - LEAD, T.v8b + 0.3, EASE);
  const l2 = spring({ frame: frame - Math.round((T.v8b - LEAD + 0.15) * FPS), fps: FPS, config: { damping: 10, stiffness: 160, mass: 0.6 } });
  const pulse = 1 + 0.04 * Math.max(0, Math.sin((t - T.v8b) * 6));
  const contact = prog(t, T.v8b + 0.9, T.v8b + 1.5, EASE);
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
            }}>{ch === " " ? " " : ch}</span>
          );
        })}
        <div style={{ marginTop: 6, fontFamily: "Inter", fontWeight: 400, fontSize: 28, letterSpacing: "0.5em", color: C.cream, opacity: prog(t, a + 0.5, a + 1.0) }}>ARTISAN · COLLECTIVES</div>
      </div>
      <div style={{ position: "absolute", top: 735, width: W, textAlign: "center", opacity: l1, transform: `translateY(${24 * (1 - l1)}px)`,
        filter: "drop-shadow(0 3px 0 rgba(0,0,0,0.45))" }}>
        <div style={{ display: "flex", justifyContent: "center" }}><Gly text="നിങ്ങളുടെ ചുമരിന്" weight={700} size={64} color={C.cream} /></div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}><Gly text="ജീവൻ നൽകാൻ," weight={800} size={84} color="#FFB347" /></div>
      </div>
      <div style={{ position: "absolute", top: 1000, left: W / 2 - 460, width: 920, height: 140, borderRadius: 80, background: "linear-gradient(90deg,#5B8DEF,#FF7FA6)",
        display: "flex", alignItems: "center", justifyContent: "center", opacity: clamp01(l2 * 1.5), transform: `scale(${(0.5 + 0.5 * l2) * pulse})`,
        boxShadow: "0 14px 40px rgba(91,141,239,0.4)" }}>
        <Gly text="ഇന്നുതന്നെ മെസ്സേജ് ചെയ്യൂ!" weight={800} size={56} color={C.ink} />
      </div>
      <div style={{ position: "absolute", top: 1190, width: W, textAlign: "center", opacity: contact, fontFamily: "Inter", fontWeight: 500, fontSize: 30, color: C.cream, letterSpacing: "0.03em" }}>
        @wall_decores_artisan <span style={{ color: C.gold }}>·</span> 9037790012
        <div style={{ fontSize: 26, marginTop: 8, color: "rgba(246,239,227,0.75)" }}>walldecores.com</div>
      </div>
    </AbsoluteFill>
  );
};

export const HookStoryML: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      {SCENES.map((s) => (t >= s.a && t <= s.b ? <SceneLayer key={s.id} s={s} t={t} /> : null))}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,8,6,0.4) 0%, rgba(10,8,6,0) 34%)", opacity: t < T.v8 - 0.35 ? 1 : 0 }} />
      <Headline t={t} frame={frame} />
      <EndType t={t} frame={frame} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.3) 100%)" }} />
      <AbsoluteFill style={{
        opacity: 0.06, mixBlendMode: "overlay", backgroundImage: `url(${staticFile("reel/img/grain.png")})`, backgroundSize: "512px 512px",
        backgroundPosition: `${Math.floor(random(`gx${frame}`) * 512)}px ${Math.floor(random(`gy${frame}`) * 512)}px`,
      }} />
      {withAudio && <Audio src={staticFile(`hook-ml/audio/vo_master.wav`)} />}
      <div style={{ display: "none" }}>{VO_VOICE}</div>
    </AbsoluteFill>
  );
};
