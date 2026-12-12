import React from "react";
import { AbsoluteFill, Audio, Easing, Img, random, staticFile, useCurrentFrame } from "remotion";
import "./fonts";
import { C, CAPTIONS, EASE, FPS, H, IMG, INOUT, PALETTE, SAFE_BOTTOM, SCENES, SRC_H, SRC_W, Tr, W } from "./config";

// ── helpers ──────────────────────────────────────────────────
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Progress of t through [a,b]. Clamped — so anything it drives must be gated to its own window. */
const prog = (t: number, a: number, b: number, ease: (x: number) => number = (x) => x) => ease(clamp01((t - a) / (b - a)));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SOFT = Easing.bezier(0.33, 0, 0.25, 1);
const SINE = Easing.inOut(Easing.sin);

type Cam = { cx: number; cy: number; h: number };
type Key = { t: number } & Cam;
const camAt = (keys: Key[], t: number, ease: (x: number) => number = EASE): Cam => {
  if (t <= keys[0].t) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i], k1 = keys[i + 1];
    if (t <= k1.t) {
      const p = ease(clamp01((t - k0.t) / (k1.t - k0.t)));
      return { cx: lerp(k0.cx, k1.cx, p), cy: lerp(k0.cy, k1.cy, p), h: lerp(k0.h, k1.h, p) };
    }
  }
  return keys[keys.length - 1];
};

/** Map a camera (source window of height h, centred on cx,cy) onto a vw×vh viewport. */
const fit = (cam: Cam, vw: number, vh: number) => {
  const h = Math.min(cam.h, SRC_H, (SRC_W * vh) / vw);
  const w = (h * vw) / vh;
  const cx = Math.max(w / 2, Math.min(SRC_W - w / 2, cam.cx));
  const cy = Math.max(h / 2, Math.min(SRC_H - h / 2, cam.cy));
  const s = vh / h;
  return { s, x0: vw / 2 - cx * s, y0: vh / 2 - cy * s };
};
type Fit = ReturnType<typeof fit>;
const pt = (f: Fit, x: number, y: number): [number, number] => [f.x0 + x * f.s, f.y0 + y * f.s];

const Shot: React.FC<{ src: string; cam: Cam; vw?: number; vh?: number; filter?: string }> = ({ src, cam, vw = W, vh = H, filter }) => {
  const f = fit(cam, vw, vh);
  return (
    <Img
      src={staticFile(src)}
      style={{
        position: "absolute", left: 0, top: 0, maxWidth: "none",
        width: SRC_W * f.s, height: SRC_H * f.s,
        transform: `translate(${f.x0}px, ${f.y0}px)`, filter,
      }}
    />
  );
};

/** A soft diagonal band of warm light travelling across the frame. */
const Sweep: React.FC<{ t: number; a: number; b: number; strength?: number }> = ({ t, a, b, strength = 0.5 }) => {
  if (t < a || t > b) return null;
  const p = prog(t, a, b, INOUT);
  const x = lerp(-0.7, 1.7, p) * W;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", left: x - 320, top: -500, width: 640, height: H + 1000,
          transform: "rotate(16deg)", filter: "blur(36px)",
          background: `linear-gradient(90deg, rgba(255,214,150,0) 0%, rgba(255,214,150,${strength}) 50%, rgba(255,214,150,0) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

// ── transitions: the overlap between neighbouring scene windows ──
// The outgoing shot stays fully opaque underneath; only the incoming one fades in
// on top. (Fading both at once dips the frame toward black mid-dissolve.)
const trStyle = (type: Tr, p: number, dir: "in" | "out"): React.CSSProperties => {
  switch (type) {
    case "zoom":
      return dir === "out" ? { transform: `scale(${1 + 0.04 * p})` } : { opacity: p, transform: `scale(${1.04 - 0.04 * p})` };
    case "through":
      return dir === "out"
        ? { transform: `scale(${1 + 0.3 * p})`, filter: `blur(${14 * p}px)` }
        : { transform: `scale(${1.15 - 0.15 * p})`, filter: `blur(${14 * (1 - p)}px)`, opacity: p };
    case "whip": {
      // scale grows faster than the slide, so a frame edge is never exposed
      const q = dir === "out" ? p : 1 - p;
      const x = (dir === "out" ? -1 : 1) * 0.16 * W * q;
      return { transform: `translateX(${x}px) scale(${1 + 0.35 * q})`, filter: `blur(${12 * q}px)`, ...(dir === "in" ? { opacity: p } : {}) };
    }
    case "bloom":
      return dir === "out" ? { filter: `brightness(${1 + 0.35 * p})` } : { opacity: p, filter: `brightness(${1.35 - 0.35 * p})` };
    case "out":
      return dir === "out"
        ? { transform: `scale(${1 + 0.02 * p})`, filter: `blur(${6 * p}px)` }
        : { transform: `scale(${1.12 - 0.12 * p})`, filter: `blur(${8 * (1 - p)}px)`, opacity: p };
    case "split":
      return dir === "out" ? { filter: `brightness(${1 - 0.6 * p}) blur(${8 * p}px)`, transform: `scale(${1 + 0.05 * p})` } : {};
    case "dip":
      return dir === "out" ? { filter: `blur(${20 * p}px) brightness(${1 - 0.7 * p})` } : { opacity: p };
    default:
      return {};
  }
};

// ── scenes ───────────────────────────────────────────────────
// 1a · HOOK: frame 0 is already the painting, macro, under moving light.
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt(
    [
      { t: 0, cx: 547, cy: 406, h: 380 },
      { t: 1.5, cx: 542, cy: 404, h: 350 },
      { t: 3.62, cx: 577, cy: 470, h: 860 },
    ],
    t,
  );
  return (
    <AbsoluteFill>
      <Shot src={IMG.pooja} cam={cam} />
      <Sweep t={t} a={0.1} b={1.8} strength={0.42} />
    </AbsoluteFill>
  );
};

// 1b · "…look above the sofa"
const Sofa: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt([{ t: 3.22, cx: 1190, cy: 490, h: 940 }, { t: 5.75, cx: 1215, cy: 455, h: 840 }], t, SINE);
  return <Shot src={IMG.sofa} cam={cam} />;
};

// 2 · "deep green and gold… a large textured painting" — push in + measured palette
const PalettePanel: React.FC<{ t: number }> = ({ t }) => {
  const pin = prog(t, 5.9, 6.4, EASE);
  const pout = prog(t, 11.15, 11.55, INOUT);
  const o = pin * (1 - pout);
  if (o <= 0.001) return null;
  const pl = prog(t, 6.0, 6.6, EASE);
  const PW = 860;
  return (
    <div
      style={{
        position: "absolute", left: (W - PW) / 2, top: 210 - (1 - pin) * 28, width: PW, height: 236, opacity: o,
        borderRadius: 30, background: "rgba(21,17,14,0.58)", backdropFilter: "blur(14px)",
        border: "1px solid rgba(200,168,112,0.35)", boxShadow: "0 18px 50px rgba(0,0,0,0.25)",
      }}
    >
      <div style={{ position: "absolute", top: 24, width: "100%", textAlign: "center", fontFamily: "Inter", fontWeight: 500, fontSize: 19, letterSpacing: "0.4em", color: C.gold }}>
        PAINTING PALETTE
      </div>
      <div style={{ position: "absolute", top: 112, left: PW / 2 - 330 * pl, width: 660 * pl, height: 1.5, background: "rgba(200,168,112,0.55)" }} />
      {PALETTE.map((c, i) => {
        const at = [6.15, 6.75, 7.35, 7.75][i];
        const pp = prog(t, at, at + 0.5, EASE);
        const cx = (PW * (i + 0.5)) / 4;
        return (
          <div key={c.hex} style={{ position: "absolute", left: cx - 80, top: 72, width: 160, opacity: pp, textAlign: "center" }}>
            <div
              style={{
                margin: "0 auto", width: 80, height: 80, borderRadius: 40, background: c.hex,
                border: "2px solid rgba(247,240,228,0.85)", boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
                transform: `scale(${0.4 + 0.6 * pp})`,
              }}
            />
            <div style={{ marginTop: 12, fontFamily: "Inter", fontWeight: 500, fontSize: 21, letterSpacing: "0.06em", color: C.ivory }}>{c.hex}</div>
            <div style={{ marginTop: 4, fontFamily: "Inter", fontWeight: 400, fontSize: 15, letterSpacing: "0.2em", color: "rgba(232,223,208,0.72)", textTransform: "uppercase" }}>{c.name}</div>
          </div>
        );
      })}
    </div>
  );
};
const PaletteScene: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt([{ t: 5.35, cx: 577, cy: 512, h: 1024 }, { t: 11.95, cx: 577, cy: 440, h: 560 }], t, SOFT);
  return (
    <AbsoluteFill>
      <Shot src={IMG.pooja} cam={cam} />
      <PalettePanel t={t} />
    </AbsoluteFill>
  );
};

// 3 · "cream sofa, light wall — the painting becomes the heart of the room"
// Outer frame corners of the left-wall painting in 01_entrance, measured on a 2× grid.
const PAINT_01: [number, number][] = [[34, 105], [259, 222], [257, 610], [34, 657]];
const PanScene: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt(
    [
      { t: 11.55, cx: 1180, cy: 512, h: 1024 },
      { t: 17.4, cx: 214, cy: 385, h: 760 },
      { t: 18.3, cx: 214, cy: 385, h: 740 },
    ],
    t,
    SINE,
  );
  const f = fit(cam, W, H);
  const pts = PAINT_01.map(([x, y]) => pt(f, x, y));
  const pd = prog(t, 15.3, 16.2, EASE);
  const glow = prog(t, 15.2, 16.6, SINE);
  let per = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 4];
    per += Math.hypot(bx - ax, by - ay);
  }
  const d = `M ${pts.map((p) => p.join(" ")).join(" L ")} Z`;
  const ccx = pts.reduce((s, p) => s + p[0], 0) / 4;
  const ccy = pts.reduce((s, p) => s + p[1], 0) / 4;
  return (
    <AbsoluteFill>
      <Shot src={IMG.entrance} cam={cam} />
      {glow > 0 && (
        <AbsoluteFill
          style={{ opacity: glow * 0.85, background: `radial-gradient(circle at ${ccx}px ${ccy}px, rgba(10,8,6,0) 22%, rgba(10,8,6,0.55) 62%)` }}
        />
      )}
      {pd > 0 && (
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={d} fill="none" stroke={C.goldLight} strokeWidth={10} opacity={0.35} style={{ filter: "blur(6px)" }}
            strokeDasharray={per} strokeDashoffset={per * (1 - pd)} />
          <path d={d} fill="none" stroke={C.gold} strokeWidth={3} strokeDasharray={per} strokeDashoffset={per * (1 - pd)} />
        </svg>
      )}
    </AbsoluteFill>
  );
};

// 4 · "the gold in the brushstrokes glows in the lamplight"
const Dust: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const env = prog(t, a, a + 0.8) * (1 - prog(t, b - 0.6, b));
  if (env <= 0) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {new Array(46).fill(0).map((_, i) => {
        const x0 = random(`dx${i}`) * W;
        const y0 = random(`dy${i}`) * H;
        const sp = 16 + random(`ds${i}`) * 40;
        const sz = 2 + random(`dz${i}`) * 4.5;
        const ph = random(`dp${i}`) * Math.PI * 2;
        const y = ((y0 - (t - a) * sp) % H + H) % H;
        const x = x0 + Math.sin((t - a) * 0.8 + ph) * 22;
        const tw = 0.25 + 0.6 * Math.abs(Math.sin(t * (1.2 + random(`dw${i}`) * 2) + ph));
        return (
          <div key={i} style={{
            position: "absolute", left: x, top: y, width: sz, height: sz, borderRadius: sz,
            background: "#FFE2A8", opacity: tw * env, boxShadow: `0 0 ${sz * 3}px rgba(255,214,150,0.9)`,
          }} />
        );
      })}
    </AbsoluteFill>
  );
};
const GoldScene: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt([{ t: 17.9, cx: 490, cy: 330, h: 330 }, { t: 22.75, cx: 515, cy: 350, h: 300 }], t, SINE);
  const breathe = 0.55 + 0.45 * Math.sin((t - 17.9) * 1.6);
  return (
    <AbsoluteFill>
      <Shot src={IMG.pooja} cam={cam} filter="saturate(1.06) contrast(1.04)" />
      <AbsoluteFill style={{ mixBlendMode: "screen", opacity: 0.32 * breathe, background: "radial-gradient(circle at 18% 8%, rgba(255,186,105,0.9) 0%, rgba(255,186,105,0) 55%)" }} />
      <Sweep t={t} a={18.7} b={20.1} strength={0.48} />
      <Sweep t={t} a={20.55} b={22.0} strength={0.55} />
      <Dust t={t} a={17.9} b={22.75} />
    </AbsoluteFill>
  );
};

// 5 · "the green from the plant in the corner… everything feels chosen"
const GREENS = { plant: [1418, 440], leaf: [1238, 470], cushion: [1096, 588] } as const;
const Marker: React.FC<{ x: number; y: number; p: number; t: number; at: number }> = ({ x, y, p, t, at }) => {
  if (p <= 0) return null;
  const ring = prog(t, at, at + 1.1, EASE);
  return (
    <>
      <div style={{ position: "absolute", left: x - 60 * ring, top: y - 60 * ring, width: 120 * ring, height: 120 * ring, borderRadius: "50%", border: `2px solid ${C.goldLight}`, opacity: (1 - ring) * 0.8 * p }} />
      <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: "50%", border: `2.5px solid ${C.goldLight}`, opacity: p, transform: `scale(${0.5 + 0.5 * p})`, boxShadow: "0 0 18px rgba(0,0,0,0.35)" }} />
      <div style={{ position: "absolute", left: x - 6, top: y - 6, width: 12, height: 12, borderRadius: "50%", background: C.goldLight, opacity: p }} />
    </>
  );
};
const GreensScene: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt([{ t: 22.35, cx: 1335, cy: 520, h: 620 }, { t: 28.4, cx: 1250, cy: 512, h: 1024 }], t, Easing.bezier(0.45, 0, 0.25, 1));
  const f = fit(cam, W, H);
  const fade = 1 - prog(t, 27.9, 28.3);
  const [px, py] = pt(f, GREENS.plant[0], GREENS.plant[1]);
  const [lx, ly] = pt(f, GREENS.leaf[0], GREENS.leaf[1]);
  const [kx, ky] = pt(f, GREENS.cushion[0], GREENS.cushion[1]);
  const mP = prog(t, 23.55, 23.95, EASE) * fade;
  const mL = prog(t, 25.8, 26.2, EASE) * fade;
  const mK = prog(t, 26.15, 26.55, EASE) * fade;
  const l1 = prog(t, 25.85, 26.35, EASE);
  const l2 = prog(t, 26.2, 26.7, EASE);
  const seg = (ax: number, ay: number, bx: number, by: number, p: number) => {
    // inset 26px from each marker so lines meet the rings, not the centres
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    const sx = ax + ux * 26, sy = ay + uy * 26, ex = bx - ux * 26, ey = by - uy * 26;
    return <line x1={sx} y1={sy} x2={lerp(sx, ex, p)} y2={lerp(sy, ey, p)} stroke={C.goldLight} strokeWidth={2.5} strokeDasharray="2 9" strokeLinecap="round" />;
  };
  return (
    <AbsoluteFill>
      <Shot src={IMG.sofa} cam={cam} />
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: fade }}>
        {l1 > 0 && seg(px, py, lx, ly, l1)}
        {l2 > 0 && seg(lx, ly, kx, ky, l2)}
      </svg>
      <Marker x={px} y={py} p={mP} t={t} at={23.55} />
      <Marker x={lx} y={ly} p={mL} t={t} at={25.8} />
      <Marker x={kx} y={ky} p={mK} t={t} at={26.15} />
    </AbsoluteFill>
  );
};

// 6 · "decorating a wall, and building a room around a painting — are two different things"
const TOP_H = 945;
const BOT_Y = 975;
const SplitScene: React.FC<{ t: number }> = ({ t }) => {
  const pin = prog(t, 27.95, 28.55, EASE);
  const pex = prog(t, 33.75, 34.45, INOUT); // bottom panel takes the whole frame
  const dimTop = prog(t, 29.9, 30.2) * (1 - prog(t, 33.15, 33.4));
  const dimBot = prog(t, 28.55, 28.85) * (1 - prog(t, 29.9, 30.2));
  const dim = (d: number) => `brightness(${1 - 0.5 * d}) saturate(${1 - 0.55 * d})`;
  const topCam = camAt([{ t: 27.95, cx: 735, cy: 385, h: 560 }, { t: 34.6, cx: 760, cy: 380, h: 500 }], t, SINE);
  const botTop = lerp(BOT_Y, 0, pex);
  const botH = H - botTop;
  const bc = camAt([{ t: 27.95, cx: 577, cy: 470, h: 600 }, { t: 34.6, cx: 577, cy: 455, h: 540 }], t, SINE);
  const botCam = { ...bc, h: (bc.h * botH) / (H - BOT_Y) };
  const pdiv = prog(t, 28.3, 28.85, EASE) * (1 - pex);
  const pb = prog(t, 33.2, 33.55, EASE) * (1 - prog(t, 33.68, 33.92));
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: TOP_H, overflow: "hidden", transform: `translateY(${-TOP_H * (1 - pin) - TOP_H * pex}px)` }}>
        <Shot src={IMG.entry} cam={topCam} vw={W} vh={TOP_H} filter={dim(dimTop)} />
      </div>
      <div style={{ position: "absolute", left: 0, top: botTop, width: W, height: botH, overflow: "hidden", transform: `translateY(${(H - BOT_Y) * (1 - pin)}px)` }}>
        <Shot src={IMG.pooja} cam={botCam} vw={W} vh={botH} filter={dim(dimBot)} />
      </div>
      {pdiv > 0 && <div style={{ position: "absolute", top: 959, left: W / 2 - (W / 2) * pdiv, width: W * pdiv, height: 2, background: C.gold, boxShadow: "0 0 12px rgba(200,168,112,0.8)" }} />}
      {pb > 0 && (
        <div style={{
          position: "absolute", left: W / 2 - 62, top: 960 - 62, width: 124, height: 124, borderRadius: "50%",
          background: "rgba(21,17,14,0.88)", border: `2px solid ${C.gold}`, opacity: pb, transform: `scale(${0.6 + 0.4 * pb})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: "Cormorant Garamond", fontWeight: 600, fontSize: 84, color: C.goldLight, lineHeight: 1, paddingBottom: 8,
        }}>≠</div>
      )}
    </AbsoluteFill>
  );
};

// 7 · end card — "Wall Decores. Handmade art, for your life."
const WORD = "WALL DECORES";
const EndScene: React.FC<{ t: number }> = ({ t }) => {
  const cam = camAt([{ t: 34.1, cx: 547, cy: 420, h: 520 }, { t: 40, cx: 547, cy: 420, h: 440 }], t, SINE);
  const rule = prog(t, 35.5, 36.1, EASE);
  const sub = prog(t, 35.8, 36.4, EASE);
  const tag = prog(t, 36.4, 37.0, EASE);
  const contact = prog(t, 37.4, 38.0, EASE);
  return (
    <AbsoluteFill>
      <Shot src={IMG.pooja} cam={cam} filter="blur(16px) brightness(0.34) saturate(0.9)" />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(21,17,14,0.15) 0%, rgba(21,17,14,0.7) 75%)" }} />
      <div style={{ position: "absolute", top: 760, width: W, textAlign: "center", whiteSpace: "pre" }}>
        {WORD.split("").map((ch, i) => {
          const p = prog(t, 34.7 + i * 0.06, 35.2 + i * 0.06, EASE);
          return (
            <span key={i} style={{
              display: "inline-block", fontFamily: "Cormorant Garamond", fontWeight: 600, fontSize: 108, letterSpacing: "0.12em",
              color: C.goldLight, opacity: p, transform: `translateY(${22 * (1 - p)}px)`, filter: `blur(${8 * (1 - p)}px)`,
              textShadow: "0 0 30px rgba(200,168,112,0.35)",
            }}>{ch === " " ? " " : ch}</span>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 908, left: W / 2 - 230 * rule, width: 460 * rule, height: 1.5, background: C.gold }} />
      <div style={{ position: "absolute", top: 940, width: W, textAlign: "center", opacity: sub, fontFamily: "Inter", fontWeight: 300, fontSize: 26, letterSpacing: "0.46em", color: C.cream }}>
        ARTISAN · COLLECTIVES
      </div>
      <div style={{ position: "absolute", top: 1060, width: W, textAlign: "center", opacity: tag, transform: `translateY(${16 * (1 - tag)}px)`, fontFamily: "Manjari", fontWeight: 400, fontSize: 50, lineHeight: 1.4, color: C.ivory }}>
        കൈകൊണ്ട് നിർമ്മിച്ച കല,
        <br />
        നിങ്ങളുടെ ജീവിതത്തിന്.
      </div>
      <div style={{ position: "absolute", top: 1350, width: W, textAlign: "center", opacity: contact, fontFamily: "Inter", fontWeight: 400, fontSize: 25, letterSpacing: "0.04em", color: "rgba(232,223,208,0.86)" }}>
        walldecores.com <span style={{ color: C.gold }}>·</span> @wall_decores_artisan <span style={{ color: C.gold }}>·</span> 9037790012
      </div>
    </AbsoluteFill>
  );
};

const SCENE_COMP: Record<string, React.FC<{ t: number }>> = {
  hook: Hook, sofa: Sofa, palette: PaletteScene, pan: PanScene, gold: GoldScene, greens: GreensScene, split: SplitScene, end: EndScene,
};

// ── captions ─────────────────────────────────────────────────
const LEAD = 0.1;
const Captions: React.FC<{ t: number }> = ({ t }) => (
  <>
    {CAPTIONS.map((c, i) => {
      const next = CAPTIONS[i + 1];
      const end = next ? Math.min(c.b + 0.15, next.a - LEAD - 0.02) : c.b + 0.15;
      const a = c.a - LEAD;
      if (t < a || t > end) return null;
      const pin = prog(t, a, a + 0.35, EASE);
      const pout = prog(t, end - 0.22, end);
      const o = pin * (1 - pout);
      return (
        <div key={i} style={{ position: "absolute", left: 90, width: 860, bottom: SAFE_BOTTOM + 60, textAlign: "center", opacity: o, transform: `translateY(${18 * (1 - pin)}px)`, filter: `blur(${5 * (1 - pin)}px)` }}>
          <div style={{ margin: "0 auto 18px", width: 56, height: 3, borderRadius: 2, background: C.gold, boxShadow: "0 0 10px rgba(200,168,112,0.7)" }} />
          <div style={{ fontFamily: "Manjari", fontWeight: 700, fontSize: 50, lineHeight: 1.38, color: C.ivory, textShadow: "0 2px 14px rgba(0,0,0,0.7), 0 0 2px rgba(0,0,0,0.6)" }}>{c.text}</div>
        </div>
      );
    })}
  </>
);

// ── the film ─────────────────────────────────────────────────
export const RoomStoryML: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const capBg = 1 - prog(t, 34.1, 34.6);
  const bloomP = prog(t, 17.9, 18.3);
  const bloom = t >= 17.9 && t <= 18.3 ? Math.sin(Math.PI * bloomP) : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      {SCENES.map((s, i) => {
        if (t < s.a || t > s.b) return null;
        const prev = SCENES[i - 1];
        const next = SCENES[i + 1];
        let style: React.CSSProperties = {};
        if (prev && t <= prev.b) style = trStyle(s.tin, prog(t, s.a, prev.b, INOUT), "in");
        else if (next && t >= next.a) style = trStyle(s.tout, prog(t, next.a, s.b, INOUT), "out");
        const Comp = SCENE_COMP[s.id];
        return (
          <AbsoluteFill key={s.id} style={{ overflow: "hidden", ...style }}>
            <Comp t={t} />
          </AbsoluteFill>
        );
      })}

      {bloom > 0 && (
        <AbsoluteFill style={{ mixBlendMode: "screen", opacity: bloom * 0.6, background: "radial-gradient(circle at 40% 35%, rgba(255,200,130,0.95) 0%, rgba(255,200,130,0.25) 45%, rgba(255,200,130,0) 75%)" }} />
      )}

      {/* legibility floor under the caption band */}
      <AbsoluteFill style={{ opacity: capBg, background: "linear-gradient(180deg, rgba(10,8,6,0) 55%, rgba(10,8,6,0.5) 80%, rgba(10,8,6,0.6) 100%)" }} />
      <Captions t={t} />

      {/* finish: vignette + moving film grain */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.32) 100%)" }} />
      <AbsoluteFill
        style={{
          opacity: 0.07, mixBlendMode: "overlay",
          backgroundImage: `url(${staticFile("reel/img/grain.png")})`, backgroundSize: "512px 512px",
          backgroundPosition: `${Math.floor(random(`gx${frame}`) * 512)}px ${Math.floor(random(`gy${frame}`) * 512)}px`,
        }}
      />
      {withAudio && <Audio src={staticFile("room-ml/audio/vo_master.wav")} />}
    </AbsoluteFill>
  );
};
