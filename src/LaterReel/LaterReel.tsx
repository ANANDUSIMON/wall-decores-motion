import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import "../Reel/fonts";
import T from "./timing.json";

// "I'll do that wall later" — vertical reel, 1080x1920 @ 30fps.
export const LR_FPS = 30, LR_W = 1080, LR_H = 1920;
export const LR_FRAMES = Math.round(T.total * LR_FPS);

const SERIF = "Cormorant Garamond, serif", SANS = "Inter, sans-serif";
const INK = "#2A2019", CREAM = "#F6EFE3";
// Calibration: sofa overall 90..953 px = 84 in.
const PPI = 863 / 84, SOFA = { x0: 90, x1: 953, top: 1122 };
const P = { w: 60 * PPI, h: 40 * PPI, bottom: SOFA.top - 8 * PPI };
const PX = 540 - P.w / 2, PY = P.bottom - P.h;
const ART = "tot/img/N10.jpg", ROOM = "tot/img/R4.jpg";

const out = Easing.bezier(0.22, 1, 0.36, 1);
const k = (t: number, a: number, d: number, e = out) =>
  interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const win = (t: number, a: number, b: number, fade = 0.25) => k(t, a, fade) * (1 - k(t, b - fade, fade));

const Painting: React.FC<{ y?: number; o?: number }> = ({ y = 0, o = 1 }) => (
  <Img src={staticFile(ART)} style={{ position: "absolute", left: PX, top: PY + y, width: P.w, height: P.h, opacity: o,
    objectFit: "cover", border: "7px solid #6B4A2E", boxSizing: "border-box", boxShadow: "10px 20px 34px rgba(60,35,15,.38)" }} />
);

// One text band on the upper wall: never touches the painting, far above Instagram's bottom bar.
const Head: React.FC<{ t: number; a: number; b: number; text: string; size?: number; sub?: string }> = ({ t, a, b, text, size = 82, sub }) => {
  if (t < a || t >= b) return null;
  return (
    <div style={{ position: "absolute", top: 380, left: 90, width: 900, textAlign: "center", color: INK,
      opacity: win(t, a, b, 0.18), transform: `translateY(${(1 - k(t, a, 0.35)) * 16}px)` }}>
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 600, fontSize: size, lineHeight: 1.1 }}>{text}</div>
      {sub ? <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 32, marginTop: 18, letterSpacing: 1 }}>{sub}</div> : null}
    </div>
  );
};

// The three things people try. Each pops on and off in the same spot.
const Clock: React.FC = () => (
  <svg width={150} height={150} viewBox="0 0 100 100" style={{ position: "absolute", left: 465, top: 700, filter: "drop-shadow(5px 9px 7px rgba(60,35,15,.3))" }}>
    <circle cx="50" cy="50" r="46" fill="#F4EEE2" stroke="#3A2C20" strokeWidth="6" />
    {Array.from({ length: 12 }).map((_, i) => <line key={i} x1="50" y1="10" x2="50" y2="16" stroke="#3A2C20" strokeWidth="2.5" transform={`rotate(${i * 30} 50 50)`} />)}
    <path d="M50 50 L50 24 M50 50 L68 60" stroke="#3A2C20" strokeWidth="4" strokeLinecap="round" />
  </svg>
);
const SmallFrame: React.FC = () => (
  <div style={{ position: "absolute", left: 540 - 8 * PPI, top: 750, width: 16 * PPI, height: 12 * PPI, background: "#FBF8F1",
    border: "8px solid #2F241B", boxSizing: "border-box", boxShadow: "5px 10px 14px rgba(60,35,15,.3)", padding: 17 }}>
    <div style={{ width: "100%", height: "100%", background: "linear-gradient(170deg,#C9CFC8 55%,#9AA08C 55%)" }} />
  </div>
);
const Print: React.FC = () => (
  <div style={{ position: "absolute", left: 540 - 135, top: 640, width: 270, height: 360, background: "#FAF7F0",
    padding: 20, boxSizing: "border-box", transform: "rotate(-2deg)", boxShadow: "2px 4px 6px rgba(60,35,15,.22)" }}>
    <Img src={staticFile(ART)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "saturate(.45) contrast(.72) brightness(1.12) blur(.8px)" }} />
  </div>
);

const Dim: React.FC<{ x0: number; x1: number; y: number; p: number; label: string }> = ({ x0, x1, y, p, label }) => {
  const m = (x0 + x1) / 2, h = ((x1 - x0) / 2) * p;
  if (p <= 0) return null;
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <path d={`M${m - h} ${y} H${m + h} M${m - h} ${y - 16} v32 M${m + h} ${y - 16} v32`} stroke={INK} strokeWidth={4} fill="none" />
      </svg>
      <div style={{ position: "absolute", left: m - 110, width: 220, top: y - 68, textAlign: "center", opacity: p }}>
        <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 34, color: CREAM, background: INK, borderRadius: 30, padding: "5px 20px" }}>{label}</span>
      </div>
    </>
  );
};

const CHIPS = [
  { from: [548, 1300], x: 390, hex: "#1F5A5C", label: "vase" },
  { from: [800, 1190], x: 540, hex: "#D9C6A3", label: "sofa" },
  { from: [1012, 1280], x: 690, hex: "#D7431E", label: "added" },
];

export const LaterReel: React.FC = () => {
  const t = useCurrentFrame() / LR_FPS;
  const s = T.s;
  const rip = k(t, s.rip, 0.5, Easing.in(Easing.cubic));
  const land = k(t, s.land, 0.9);
  const inCloseUp = t >= s.paint && t < s.land;
  const sweep = k(t, s.land + 0.9, 2.2, Easing.inOut(Easing.cubic));
  const zoom = 1.06 + 0.14 * k(t, s.paint, s.land - s.paint, Easing.linear);

  return (
    <AbsoluteFill style={{ backgroundColor: "#1C1612", overflow: "hidden" }}>
      {!inCloseUp && (
        <AbsoluteFill>
          <Img src={staticFile(ROOM)} style={{ width: 1080, height: 1920 }} />

          {/* opening: finished wall, then the painting is pulled away */}
          {t < s.rip + 0.5 && <Painting y={-rip * 1200} />}

          {t >= s.clock && t < s.frame && <Clock />}
          {t >= s.frame && t < s.print && <SmallFrame />}
          {t >= s.print && t < s.measure && <Print />}

          {t >= s.measure && t < s.paint && (
            <>
              <div style={{ position: "absolute", left: PX, top: PY, width: P.w, height: P.h, border: `4px dashed ${INK}`, boxSizing: "border-box", opacity: 0.75 * k(t, s.measure + 0.6, 0.5) }} />
              {t < s.colour && <Dim x0={SOFA.x0} x1={SOFA.x1} y={1200} p={k(t, s.measure + 0.1, 0.6)} label="sofa 84 in" />}
              {t < s.colour && <Dim x0={PX} x1={PX + P.w} y={PY - 26} p={k(t, s.measure + 0.8, 0.6)} label="art 60 in" />}
            </>
          )}

          {t >= s.colour && t < s.paint && CHIPS.map((c, i) => {
            const p = k(t, s.colour + i * 0.35, 0.6), cy = 835;
            const [fx, fy] = c.from;
            return (
              <React.Fragment key={c.label}>
                <svg width={1080} height={1920} style={{ position: "absolute" }}>
                  {i < 2 && <path d={`M${fx} ${fy} Q${fx} ${cy + 130} ${c.x} ${cy + 52}`} stroke={c.hex === "#D9C6A3" ? "#7A6648" : c.hex} strokeWidth={5} fill="none" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} />}
                </svg>
                <div style={{ position: "absolute", left: c.x - 52, top: cy - 52, width: 104, height: 104, borderRadius: 60, background: c.hex, border: "5px solid #fff", boxSizing: "border-box", transform: `scale(${k(t, s.colour + i * 0.35 + 0.35, 0.3)})` }} />
              </React.Fragment>
            );
          })}

          {t >= s.land && (
            <>
              <Painting y={(1 - land) * -70} o={land} />
              {/* one slow light pass across the painting */}
              <div style={{ position: "absolute", left: PX, top: PY, width: P.w, height: P.h, overflow: "hidden", mixBlendMode: "soft-light" }}>
                <div style={{ position: "absolute", top: -100, bottom: -100, width: 260, left: -340 + sweep * (P.w + 420), transform: "rotate(14deg)", background: "linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)" }} />
              </div>
            </>
          )}
        </AbsoluteFill>
      )}

      {inCloseUp && (
        <AbsoluteFill>
          <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1290, overflow: "hidden" }}>
            <Img src={staticFile(ART)} style={{ width: 1080, height: 1290, objectFit: "cover", transform: `scale(${zoom * 1.25})`, transformOrigin: "62% 42%" }} />
          </div>
          <div style={{ position: "absolute", top: 1345, width: 1080, textAlign: "center", color: CREAM, fontFamily: SERIF, fontStyle: "italic", fontWeight: 600, fontSize: 82 }}>
            Then we paint it by hand.
          </div>
        </AbsoluteFill>
      )}

      <Head t={t} a={s.rip + 0.45} b={s.clock} text="“I’ll do that wall later.”" />
      <Head t={t} a={s.clock} b={s.frame} text="A clock?" />
      <Head t={t} a={s.frame} b={s.print} text="A small frame?" />
      <Head t={t} a={s.print} b={s.measure} text="A print?" />
      <Head t={t} a={s.measure} b={s.colour} text="First, we measure." />
      <Head t={t} a={s.colour} b={s.paint} text="Colours from your room." />
      <Head t={t} a={s.land + 0.2} b={s.cta} text="Made for this wall." />
      {t >= s.cta && (
        <Head t={t} a={s.cta} b={T.total + 1} text="Send us your wall width." size={76} sub="Wall Decores · @wall_decores_artisan" />
      )}
    </AbsoluteFill>
  );
};
