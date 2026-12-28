import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Easing, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import "../Reel/fonts";
import TEN from "./timing.json";
import TML from "./timing-ml.json";
import ENV_EN from "./env.json";
import ENV_ML from "./env-ml.json";
import { Act, CH, CW, FOOT, drawPerson } from "./people";

// "What can we do with this wall?" — client, architect and interior designer. 1080x1920 @ 30fps.
export const M_FPS = 30;
const ML = process.env.REMOTION_LANG === "ml";
const T = ML ? TML : TEN;
const ENV = ML ? ENV_ML : ENV_EN;
const say = (en: string, ml: string) => (ML ? ml : en);
const HEAD = ML ? "Manjari, sans-serif" : "Cormorant Garamond, serif";
const SANS = ML ? "Manjari, sans-serif" : "Inter, sans-serif";
export const M_FRAMES = Math.round(T.total * M_FPS);
const DIST = 3000, Z_ART = -60;
const s = T.s;

const out = Easing.bezier(0.22, 1, 0.36, 1), io = Easing.inOut(Easing.cubic);
const k = (t: number, a: number, d: number, e = out) => interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const sc = (z: number) => (DIST - z) / DIST;
const at = (px: number, py: number, z: number): [number, number, number] => [(px - 540) * sc(z), (960 - py) * sc(z), z];

// square canvas on the sage wall, two thirds of the sofa width
const PW = 600, PH = 600, PX = 552, PY = 880;

const FILES = ["meet/room3.jpg", "meet/heliconia.jpg", "meet/heliconia_n.png"];
const useTex = () => {
  const [tex, setTex] = useState<THREE.Texture[] | null>(null);
  const [h] = useState(() => delayRender("textures"));
  const [fh] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all([["400", "Regular"], ["700", "Bold"]].map(([w, n]) => new FontFace("Manjari", `url(${staticFile(`room-ml/fonts/Manjari-${n}.ttf`)})`, { weight: w }).load().then((f) => document.fonts.add(f)))).then(() => continueRender(fh));
  }, [fh]);
  useEffect(() => {
    const l = new THREE.TextureLoader();
    Promise.all(FILES.map((f) => l.loadAsync(staticFile(f)))).then((list) => {
      list.forEach((x, i) => { x.colorSpace = i === 2 ? THREE.NoColorSpace : THREE.SRGBColorSpace; x.anisotropy = 8; });
      setTex(list);
    });
  }, []);
  useEffect(() => { if (tex) setTimeout(() => continueRender(h), 50); }, [tex, h]);
  return tex;
};

const Cam: React.FC<{ x: number; y: number; z: number }> = ({ x, y, z }) => {
  const { camera } = useThree();
  camera.position.set(x, y, z);
  camera.lookAt(x * 0.3, y * 0.6, 0);
  (camera as THREE.PerspectiveCamera).zoom = 1.06;
  camera.updateProjectionMatrix();
  return null;
};

const Person: React.FC<{ who: string; x: number; y?: number; t: number; act: Act; z?: number; flip?: boolean }> = ({ who, x, y = 1810, t, act, z = 120 }) => {
  const { canvas, map } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = CW; canvas.height = CH;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return { canvas, map };
  }, []);
  drawPerson(canvas, who, act, t);
  map.needsUpdate = true;
  return (
    <mesh position={at(x, y - (FOOT - CH / 2), z)} scale={sc(z)} renderOrder={10 + z}>
      <planeGeometry args={[CW, CH]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

const Painting: React.FC<{ tex: THREE.Texture[]; x: number; y: number; w: number; h: number; relief?: boolean; rotY?: number; scale?: number; z?: number; depth?: number }> = ({ tex, x, y, w, h, relief = true, rotY = 0, scale = 1, z = Z_ART, depth = 1.5 }) => (
  <group position={at(x, y, z)} rotation={[0, rotY, 0]} scale={scale * sc(z)}>
    {[0, 1, 2, 3].map((i) => (
      <mesh key={i} position={[6 + i * 3, -10 - i * 5, -18 - i]} renderOrder={1}>
        <planeGeometry args={[w + i * 9, h + i * 9]} />
        <meshBasicMaterial color="#3a2a08" transparent opacity={0.1} depthWrite={false} />
      </mesh>
    ))}
    <mesh renderOrder={2}>
      <boxGeometry args={[w, h, relief ? 26 : 8]} />
      {[0, 1, 2, 3, 4, 5].map((i) =>
        i === 4 ? (
          relief ? (
            <meshStandardMaterial key={i} attach={`material-${i}`} map={tex[1]} normalMap={tex[2]} normalScale={new THREE.Vector2(depth, depth)} roughness={depth > 2 ? 0.42 : 0.55} />
          ) : (
            <meshStandardMaterial key={i} attach={`material-${i}`} map={tex[1]} roughness={0.9} />
          )
        ) : (
          <meshStandardMaterial key={i} attach={`material-${i}`} color={relief ? "#8a623c" : "#EDE7DC"} roughness={0.8} />
        ),
      )}
    </mesh>
  </group>
);

const Box: React.FC<{ x: number; y: number; w: number; h: number; color: string; z?: number; rot?: number; o?: number; order?: number }> = ({ x, y, w, h, color, z = -100, rot = 0, o = 1, order = 1 }) => (
  <mesh position={at(x, y, z)} rotation={[0, 0, rot]} scale={sc(z)} renderOrder={order}>
    <planeGeometry args={[Math.max(w, 0.001), Math.max(h, 0.001)]} />
    <meshBasicMaterial color={color} transparent opacity={o} toneMapped={false} depthWrite={false} />
  </mesh>
);

// dashed rectangle the architect "draws" on the wall
const Dashes: React.FC<{ p: number; w?: number; h?: number }> = ({ p, w = PW, h = PH }) => {
  const per = 2 * (w + h), n = Math.floor(per / 46);
  return (
    <>
      {Array.from({ length: Math.floor(n * p) }, (_, i) => {
        const d = (i / n) * per;
        const [x, y, v] = d < w ? [d, 0, 0] : d < w + h ? [w, d - w, 1] : d < 2 * w + h ? [w - (d - w - h), h, 0] : [0, h - (d - 2 * w - h), 1];
        return <Box key={i} x={PX - w / 2 + x} y={PY - h / 2 + y} w={v ? 7 : 28} h={v ? 28 : 7} color="#FFFDF6" />;
      })}
    </>
  );
};

const speaking = (t: number, who: string) => T.lines.find((l) => l.who === who && t >= l.at && t < l.at + l.dur);
const mouth = (t: number, who: string, rest = "smile") => {
  const l = speaking(t, who);
  if (!l) return rest;
  const env = (ENV as Record<string, number[]>)[(l as { env?: string }).env ?? who];
  const open = l.file && env ? env[Math.min(env.length - 1, Math.floor((l.from + t - l.at) * 30))] ?? 0 : Math.abs(Math.sin(t * 13)) * (0.45 + 0.4 * Math.abs(Math.sin(t * 5.3)));
  return { open, wide: 0.5 + 0.3 * Math.sin(t * 7), talking: true };
};
// walk in from off screen
const enter = (t: number, a: number, from: number, to: number) => {
  const p = k(t, a, 1.2, Easing.linear);
  return { x: mix(from, to, p), walking: p < 1, phase: (t - a) * 1.7 };
};

const Room: React.FC<{ tex: THREE.Texture[]; t: number }> = ({ tex, t }) => {
  const compare = t >= s.compare && t < s.studio;
  const home = t >= s.home;
  const light = compare ? mix(-1300, 1300, k(t, s.compare + 0.7, 4.6, io)) : -500;

  // ---- Meera ----
  const mX = t < s.nisha ? 540 : mix(540, 215, k(t, s.nisha, 1.0, io));
  let meera: Act = { mouth: mouth(t, "meera"), look: 0.6 };
  if (t < s.nisha) meera = { ...meera, gesture: t < 0.3 || t > 2.5 ? "think" : "shrug", brows: "up", look: Math.sin(t * 1.3) * 0.4, lookY: -0.8 };
  else if (t >= s.print && t < s.compare) meera = { ...meera, gesture: "phone", look: 0.2, lookY: speaking(t, "meera") ? -0.2 : 0.6 };
  else if (home) meera = { mouth: mouth(t, "meera", "grin"), eyes: speaking(t, "meera") || t > s.cta ? "happy" : "normal", lookY: -0.6, gesture: t > s.cta ? "wave" : t > s.home + 1 ? "clap" : null };

  // ---- Nisha ----
  const nE = enter(t, s.nisha, 1400, 855);
  let nisha: Act = { mouth: mouth(t, "nisha"), look: -0.7, prop: "roll" };
  if (speaking(t, "nisha")) nisha = { ...nisha, gesture: null, handR: [150, -440], handL: [-95, -200], lookY: -0.5 };
  if (nE.walking) Object.assign(nisha, { pose: "walk", walk: nE.phase });
  if (home) nisha = { mouth: "smile", look: -0.6, lookY: -0.5, gesture: t > s.home + 2.2 ? "thumbsUp" : null, prop: "roll" };

  // ---- Arjun ----
  const aE = enter(t, s.arjun, -340, 440);
  let arjunX = t < s.print ? aE.x : mix(440, 545, k(t, s.print, 0.8, io));
  let arjun: Act = { mouth: mouth(t, "arjun"), look: speaking(t, "arjun") ? 0 : -0.6, handL: [-118, -262], prop: "swatches" };
  if (aE.walking) Object.assign(arjun, { pose: "walk", walk: aE.phase, handL: undefined });
  if (compare) { arjun = { mouth: mouth(t, "arjun"), gesture: null, handL: t < s.compare + 3 ? [-165, -440] : undefined, handR: t < s.compare + 3 ? undefined : [165, -440], lookY: -0.6, look: t < s.compare + 3 ? -0.6 : 0.6 }; }
  if (home) { arjunX = 545; arjun = { mouth: "grin", look: 0, lookY: -0.8, gesture: t > s.home + 2.6 ? "clap" : null }; }
  if (compare) arjunX = 540;

  const drop = k(t, s.home + 0.1, 0.8);
  // second half of the comparison: move in close on the same patch of both
  const macro = useMemo(() => tex.map((x) => { const c = x.clone(); c.repeat.set(0.34, 0.34); c.offset.set(0.22, 0.4); c.needsUpdate = true; return c; }), [tex]);
  const close = compare && t >= s.compare + 2.6;
  const both = close ? macro : tex;
  return (
    <>
      <Cam x={compare ? 0 : Math.sin(t * 0.35) * 45 * (1 - k(t, T.total - 2, 2, io))} y={0} z={DIST - 150 * k(t, s.home, 4, io)} />
      <ambientLight intensity={compare ? 1.45 : 2.35} />
      <directionalLight position={[light, 420, compare ? 170 : 900]} intensity={compare ? 2.6 : 1.0} color="#fff3df" />
      <mesh position={[0, 0, -120]} scale={sc(-120)} renderOrder={0}>
        <planeGeometry args={[1080, 1920]} />
        <meshBasicMaterial map={tex[0]} toneMapped={false} />
      </mesh>

      {/* architect marks the focus, designer brings the room's colours into it */}
      {t >= s.nisha + 1.4 && t < s.print && <Dashes p={k(t, s.nisha + 1.4, 1.3)} />}
      {t >= s.arjun + 1.2 && t < s.print && ["#1F4A3D", "#D96C5B", "#EFA99C", "#8E9A5B"].map((c, i) => {
        const p = k(t, s.arjun + 1.2 + i * 0.28, 0.9, io);
        return p > 0 ? <Box key={c} x={mix(440 - 90 + i * 20, PX - 210 + i * 140, p)} y={mix(1400, PY, p) - Math.sin(p * Math.PI) * 130} w={mix(36, 126, p)} h={mix(100, 126, p)} color={c} rot={mix(-0.6 + i * 0.3, 0, p)} z={-90} order={3} /> : null;
      })}

      {/* the print she saw online */}
      {t >= s.print + 0.5 && t < s.compare && <Painting tex={tex} relief={false} x={PX} y={PY} w={PW} h={PH} scale={k(t, s.print + 0.5, 0.5)} />}

      {/* same picture, same light: flat print against thick paint */}
      {compare && (
        <>
          <Painting tex={both} relief={false} x={mix(PX, 294, k(t, s.compare, 0.7, io))} y={800} w={456} h={456} />
          <Painting tex={both} x={mix(1400, 786, k(t, s.compare + 0.2, 0.8))} y={800} w={456} h={456} depth={close ? 4.5 : 3.2} />
        </>
      )}

      {home && <Painting tex={tex} x={PX} y={mix(330, PY, drop)} w={PW} h={PH} z={mix(300, Z_ART, drop)} />}

      <Person who="meera" x={compare ? mix(215, 190, k(t, s.compare, 0.5)) : mX} t={t} act={meera} z={130} />
      {t >= s.nisha && <Person who="nisha" x={compare ? 890 : nE.x} t={t} act={compare ? { mouth: "smile", look: -0.3, lookY: -0.7, prop: "roll" } : nisha} z={110} />}
      {t >= s.arjun && <Person who="arjun" x={arjunX} t={t} act={arjun} z={t < s.print ? 140 : 150} />}
    </>
  );
};

// Wall Decores studio: measure, sketch, paint.
const Studio: React.FC<{ tex: THREE.Texture[]; t: number }> = ({ tex, t }) => {
  const a = s.studio;
  const W = 640, H = 640, X = 540, Y = 880;
  const measure = k(t, a + 0.3, 0.9), sketch = k(t, a + 1.3, 1.1, io), paint = k(t, a + 2.4, 2.6, io);
  const rows = 4;
  const row = Math.min(rows - 1, Math.floor(paint * rows)), f = paint * rows - row;
  const dir = row % 2 === 0 ? 1 : -1;
  const brushX = dir > 0 ? X - W / 2 + W * f : X + W / 2 - W * f;
  const brushY = Y - H / 2 + (H / rows) * (row + 0.5);
  const handL: [number, number] = paint > 0 && paint < 1 ? [-170 + Math.sin(t * 7) * 24, -430 + row * 30] : [-120, -200];
  return (
    <>
      <Cam x={Math.sin((t - a) * 0.5) * 120} y={0} z={DIST - 180 * k(t, a, 5, io)} />
      <ambientLight intensity={1.9} />
      <directionalLight position={[mix(-900, 500, k(t, a, 5.4, Easing.linear)), 500, 420]} intensity={1.9} color="#fff1dc" />
      <Box x={540} y={960} w={1500} h={2400} color="#4B3B2E" z={-320} order={0} />
      <Box x={540} y={1900} w={1500} h={460} color="#33271F" z={-300} order={0} />
      {/* easel */}
      {[-1, 1].map((d) => <Box key={d} x={X + d * 250} y={1330} w={30} h={900} color="#A97B4F" rot={d * 0.17} z={-140} />)}
      <Box x={X} y={Y + H / 2 + 22} w={W + 70} h={34} color="#C29262" z={-40} order={4} />
      {/* bare canvas, then the sketch */}
      <Box x={X} y={Y} w={W} h={H} color="#F1EADB" z={-62} order={2} />
      {Array.from({ length: 6 }, (_, i) => {
        const w = k(sketch, i * 0.12, 0.4, Easing.linear);
        return w > 0 ? <Box key={i} x={X - 260 + 260 * w} y={Y + 240 - i * 96} w={520 * w} h={5} color="#8d8273" rot={0.1 + i * 0.03} z={-60} order={3} /> : null;
      })}
      {/* paint arrives stroke by stroke, row by row */}
      {paint > 0 && (
        <group>
          {Array.from({ length: rows }, (_, i) => {
            const p = i < row ? 1 : i === row ? (paint >= 1 ? 1 : f) : 0;
            return p > 0 ? <Strip key={i} tex={tex} i={i} rows={rows} p={p} x={X} y={Y} w={W} h={H} fromRight={i % 2 === 1} /> : null;
          })}
        </group>
      )}
      {paint > 0 && paint < 1 && <Box x={brushX} y={brushY} w={26} h={H / rows} color="#E9F3F1" o={0.55} z={-30} order={6} />}
      {/* size taken from your wall */}
      <Box x={X} y={Y - H / 2 - 46} w={W * measure} h={6} color="#F6EFE3" />
      <Box x={X - W / 2 - 46} y={Y} w={6} h={H * measure} color="#F6EFE3" />
      {measure > 0.98 && [-1, 1].map((d) => <React.Fragment key={d}><Box x={X + (d * W) / 2} y={Y - H / 2 - 46} w={6} h={34} color="#F6EFE3" /><Box x={X - W / 2 - 46} y={Y + (d * H) / 2} w={34} h={6} color="#F6EFE3" /></React.Fragment>)}
      <Person who="artist" x={880} y={1830} t={t} z={140} act={{ mouth: mouth(t, "artist"), look: -0.8, lookY: -0.4, handL, prop: "knife" }} />
    </>
  );
};

const Strip: React.FC<{ tex: THREE.Texture[]; i: number; rows: number; p: number; x: number; y: number; w: number; h: number; fromRight: boolean }> = ({ tex, i, rows, p, x, y, w, h, fromRight }) => {
  const u0 = fromRight ? 1 - p : 0;
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const v1 = 1 - i / rows, v0 = 1 - (i + 1) / rows;
  uv.setXY(0, u0, v1); uv.setXY(1, u0 + p, v1); uv.setXY(2, u0, v0); uv.setXY(3, u0 + p, v0);
  uv.needsUpdate = true;
  const cx = x - w / 2 + w * (u0 + p / 2);
  return (
    <mesh geometry={geo} position={at(cx, y - h / 2 + (h / rows) * (i + 0.5), -50)} scale={[w * p * sc(-50), (h / rows) * sc(-50), 1]} renderOrder={5}>
      <meshStandardMaterial map={tex[1]} normalMap={tex[2]} normalScale={new THREE.Vector2(1.5, 1.5)} roughness={0.55} />
    </mesh>
  );
};

const Caption: React.FC<{ t: number }> = ({ t }) => {
  const i = T.lines.findIndex((l) => l.who !== "cta" && t >= l.at - 0.1 && t < l.at + l.dur + 0.45);
  if (i < 0) return null;
  const l = T.lines[i];
  const dark = l.who === "artist";
  const colour = { meera: "#A32F4B", nisha: "#3E434F", arjun: "#1F575E", artist: "#E9C58B" }[l.who];
  const o = k(t, l.at - 0.1, 0.2) * (1 - k(t, l.at + l.dur + 0.25, 0.2));
  return (
    <div style={{ position: "absolute", top: 250, left: 90, width: 900, textAlign: "center", opacity: o, transform: `translateY(${(1 - k(t, l.at - 0.1, 0.35)) * 16}px)` }}>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 30, letterSpacing: ML ? 0 : 2, color: colour, marginBottom: 14 }}>{l.name}</div>
      <div style={{ fontFamily: HEAD, fontStyle: ML ? "normal" : "italic", fontWeight: ML ? 700 : 600, fontSize: ML ? 56 : 72, lineHeight: ML ? 1.35 : 1.12, textWrap: "balance", color: dark ? "#FFF8EA" : "#2B2014" }}>{l.text}</div>
    </div>
  );
};

const Tag: React.FC<{ x: number; o: number; text: string }> = ({ x, o, text }) => (
  <div style={{ position: "absolute", top: 1070, left: x - 200, width: 400, textAlign: "center", opacity: o, fontFamily: SANS, fontWeight: 600, fontSize: 34, color: "#FFF8EA", textShadow: "0 2px 12px rgba(20,30,10,.7)" }}>{text}</div>
);

export const Meet3D: React.FC = () => {
  const t = useCurrentFrame() / M_FPS;
  const tex = useTex();
  const studio = t >= s.studio && t < s.home;
  const tags = k(t, s.compare + 1.0, 0.3) * (1 - k(t, s.studio - 0.25, 0.2));
  const cta = k(t, s.cta, 0.4);
  return (
    <AbsoluteFill style={{ backgroundColor: "#b9b9a0" }}>
      {tex && (
        <ThreeCanvas width={1080} height={1920} flat camera={{ fov: (2 * Math.atan(960 / DIST) * 180) / Math.PI, position: [0, 0, DIST], near: 10, far: 9000 }}>
          {studio ? <Studio tex={tex} t={t} /> : <Room tex={tex} t={t} />}
        </ThreeCanvas>
      )}
      <Caption t={t} />
      <Tag x={294} o={tags} text={t >= s.compare + 2.6 ? say("Print, close up", "പ്രിന്റ്, അടുത്ത്") : say("Print", "പ്രിന്റ്")} />
      <Tag x={786} o={tags} text={t >= s.compare + 2.6 ? say("Paint, close up", "പെയിന്റ്, അടുത്ത്") : say("Hand painted", "കൈകൊണ്ട് വരച്ചത്")} />
      {cta > 0 && (
        <div style={{ position: "absolute", top: 105, left: 90, width: 900, textAlign: "center", opacity: cta, color: "#2B2014" }}>
          <div style={{ fontFamily: HEAD, fontStyle: ML ? "normal" : "italic", fontWeight: ML ? 700 : 600, fontSize: ML ? 62 : 80, lineHeight: ML ? 1.35 : 1.12, textWrap: "balance" }}>{say("What can we do with your wall?", "നിങ്ങളുടെ ചുമരിൽ നമുക്ക് എന്ത് ചെയ്യാം?")}</div>
          <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 36, marginTop: 30 }}>{say("Send us a photo.", "ഒരു ഫോട്ടോ അയയ്ക്കൂ.")}</div>
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 30, marginTop: 16 }}>Wall Decores · @wall_decores_artisan</div>
        </div>
      )}
    </AbsoluteFill>
  );
};
