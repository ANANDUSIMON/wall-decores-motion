import React, { useEffect, useState } from "react";
import { AbsoluteFill, Easing, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import "../Reel/fonts";
import T from "./timing.json";

// "Will it look right?" — home owner story, 1080x1920 @ 30fps.
// World units are screen pixels on the z=0 plane, so photo layers line up exactly at rest.
export const S3_FPS = 30, S3_W = 1080, S3_H = 1920;
export const S3_FRAMES = Math.round(T.total * S3_FPS);

const DIST = 3000;
const SOFA = T.room; // px in the 1080x1920 room photo
const PPI = (SOFA.right - SOFA.left) / 84;
const PW = 60 * PPI, PH = 40 * PPI;
const PCX = (SOFA.left + SOFA.right) / 2, PCY = SOFA.top - 8 * PPI - PH / 2;
const Z_BG = -120, Z_ART = -100;

const out = Easing.bezier(0.22, 1, 0.36, 1), io = Easing.inOut(Easing.cubic);
const k = (t: number, a: number, d: number, e = out) =>
  interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

// place a px position at depth z so that it lands on the same screen pixel at rest
const at = (px: number, py: number, z: number): [number, number, number] => {
  const s = (DIST - z) / DIST;
  return [(px - 540) * s, (960 - py) * s, z];
};
const sc = (z: number) => (DIST - z) / DIST;

const FILES = ["story2/room_bg.jpg", "story2/fg.png", "tot/img/N2.jpg", "tot/img/N8.jpg", "tot/img/N3.jpg", "story2/N2_n.png", "story2/N8_n.png", "story2/N3_n.png"];
type Tex = Record<string, THREE.Texture>;
const useTextures = () => {
  const [tex, setTex] = useState<Tex | null>(null);
  const [handle] = useState(() => delayRender("textures"));
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    Promise.all(FILES.map((f) => loader.loadAsync(staticFile(f)))).then((list) => {
      const m: Tex = {};
      list.forEach((x, i) => {
        x.colorSpace = FILES[i].endsWith("_n.png") ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        x.anisotropy = 8;
        m[FILES[i]] = x;
      });
      setTex(m);
    });
  }, []);
  useEffect(() => { if (tex) setTimeout(() => continueRender(handle), 50); }, [tex, handle]);
  return tex;
};

const Flat: React.FC<{ map: THREE.Texture; z: number; order: number; alpha?: boolean }> = ({ map, z, order, alpha }) => (
  <mesh position={[0, 0, z]} scale={sc(z)} renderOrder={order}>
    <planeGeometry args={[1080, 1920]} />
    <meshBasicMaterial map={map} transparent={alpha} toneMapped={false} />
  </mesh>
);

// A real 3D stretched canvas: front with relief, wooden sides, soft shadow behind.
const Canvas3D: React.FC<{ tex: Tex; id: string; pos?: [number, number, number]; rotY?: number; scale?: number; opacity?: number }> = ({ tex, id, pos, rotY = 0, scale = 1, opacity = 1 }) => {
  const p = pos ?? at(PCX, PCY, Z_ART);
  return (
    <group position={p} rotation={[0, rotY, 0]} scale={scale * sc(Z_ART)}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[10 + i * 3, -16 - i * 5, -16 - i]}>
          <planeGeometry args={[PW + i * 10, PH + i * 10]} />
          <meshBasicMaterial color="#1d1a0e" transparent opacity={0.11 * opacity} depthWrite={false} />
        </mesh>
      ))}
      <mesh>
        <boxGeometry args={[PW, PH, 26]} />
        {[0, 1, 2, 3, 4, 5].map((i) =>
          i === 4 ? (
            <meshStandardMaterial key={i} attach={`material-${i}`} map={tex[`tot/img/${id}.jpg`]} normalMap={tex[`story2/${id}_n.png`]} normalScale={new THREE.Vector2(1.3, 1.3)} roughness={0.62} transparent opacity={opacity} />
          ) : (
            <meshStandardMaterial key={i} attach={`material-${i}`} color="#8a623c" roughness={0.8} transparent opacity={opacity} />
          ),
        )}
      </mesh>
    </group>
  );
};

// Her phone, held up to the wall, trying paintings on the screen.
const Phone: React.FC<{ tex: Tex; t: number; a: number; b: number }> = ({ tex, t, a, b }) => {
  const up = k(t, a, 0.9) * (1 - k(t, b - 0.8, 0.8, io));
  const art = ["N8", "N3", "N2"][Math.floor(Math.max(0, t - a) / 0.85) % 3];
  const bg = tex["story2/room_bg.jpg"].clone();
  bg.repeat.set(1, 0.72); bg.offset.set(0, 0.14); bg.needsUpdate = true;
  return (
    <group position={[mix(330, 30, up), mix(-1500, -230, up), 420]} rotation={[-0.08, mix(-0.5, -0.17, up), mix(0.3, 0.04, up)]}>
      <mesh><boxGeometry args={[420, 790, 30]} /><meshStandardMaterial color="#23201d" roughness={0.35} metalness={0.4} /></mesh>
      <mesh position={[0, 0, 16]}><planeGeometry args={[390, 750]} /><meshBasicMaterial map={bg} toneMapped={false} /></mesh>
      <mesh position={[-4, 42, 17]}><planeGeometry args={[PW * 0.36, PH * 0.36]} /><meshBasicMaterial map={tex[`tot/img/${art}.jpg`]} toneMapped={false} transparent opacity={0.88} /></mesh>
    </group>
  );
};

// The photo she sends: her wall as a floating card.
const PhotoCard: React.FC<{ tex: Tex; t: number; a: number; b: number }> = ({ tex, t, a, b }) => {
  const p = k(t, a, 0.9), away = k(t, b - 0.6, 0.6, Easing.in(Easing.cubic));
  return (
    <group position={[away * 900, mix(-1300, -250, p) + away * 500, 500]} rotation={[0.05, mix(0.9, -0.22, p) + away * 1.1, mix(-0.2, -0.03, p)]} scale={0.86 - away * 0.45}>
      <mesh position={[0, -18, -3]}><planeGeometry args={[560, 900]} /><meshBasicMaterial color="#FBF8F1" toneMapped={false} /></mesh>
      <mesh><planeGeometry args={[520, 820]} /><meshBasicMaterial map={tex["story2/room_bg.jpg"]} toneMapped={false} /></mesh>
      <mesh position={[0, 75, 3]}><planeGeometry args={[430 * k(t, a + 0.8, 0.7), 5]} /><meshBasicMaterial color="#FBF8F1" toneMapped={false} /></mesh>
      {[-215, 215].map((x) => <mesh key={x} position={[x, 75, 3]}><planeGeometry args={[6, 40 * k(t, a + 1.3, 0.3)]} /><meshBasicMaterial color="#FBF8F1" toneMapped={false} /></mesh>)}
    </group>
  );
};

// Colour threads flying from things in the room into the painting.
const Thread: React.FC<{ from: number[]; to: number[]; color: string; p: number }> = ({ from, to, color, p }) => {
  if (p <= 0.01) return null;
  const a = new THREE.Vector3(...at(from[0], from[1], 10));
  const b = new THREE.Vector3(...at(to[0], to[1], -60));
  const c = a.clone().lerp(b, 0.5).add(new THREE.Vector3((a.x - b.x) * 0.4, 40, 330));
  const curve = new THREE.QuadraticBezierCurve3(a, c, b);
  const pts = Array.from({ length: 41 }, (_, i) => curve.getPoint((i / 40) * p));
  return (
    <group>
      <mesh><tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 40, 5, 8, false]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      <mesh position={pts[40]}><sphereGeometry args={[20, 20, 20]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      <mesh position={pts[0]}><sphereGeometry args={[14, 16, 16]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    </group>
  );
};

const Rig: React.FC<{ t: number }> = ({ t }) => {
  const s = T.s;
  // gentle dolly for depth; close orbit on the canvas during the paint beat
  const near = k(t, s.paint, 1.4, io) * (1 - k(t, s.done, 1.3, io));
  const drift = k(t, s.paint + 1.0, s.done - s.paint - 1.0, Easing.linear);
  const art = at(PCX, PCY, Z_ART);
  const restX = Math.sin(t * 0.45) * 55 * (1 - k(t, T.total - 1.5, 1.5, io)) * k(t, 0, 1);
  const push = k(t, s.colour, 1.5, io) * (1 - near) * (1 - k(t, s.done, 1.0, io));
  const px = mix(restX + push * 140, art[0] - 420 + drift * 300, near);
  const py = mix(0, art[1] - 120, near);
  const pz = mix(DIST - push * 160, Z_ART + 1080, near);
  return (
    <CameraSet pos={[px, py, pz]} look={[mix(restX * 0.25, art[0] + 60, near), mix(0, art[1], near), mix(0, Z_ART, near)]} />
  );
};
const CameraSet: React.FC<{ pos: number[]; look: number[] }> = ({ pos, look }) => {
  const { camera } = useThree();
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(look[0], look[1], look[2]);
  (camera as THREE.PerspectiveCamera).zoom = 1.08;
  camera.updateProjectionMatrix();
  return null;
};

const Scene: React.FC<{ tex: Tex; t: number }> = ({ tex, t }) => {
  const s = T.s;
  const leave = k(t, s.lift, 0.8, Easing.in(Easing.cubic));
  const lightX = mix(-1400, 1400, t >= s.paint && t < s.done ? k(t, s.paint + 0.3, s.done - s.paint, Easing.linear) : 0.25);
  const rake = t >= s.paint && t < s.done;
  return (
    <>
      <Rig t={t} />
      <ambientLight intensity={rake ? 1.5 : 2.3} />
      <directionalLight position={[lightX, 500, rake ? 260 : 900]} intensity={rake ? 2.4 : 1.1} color="#fff1dc" />
      <Flat map={tex["story2/room_bg.jpg"]} z={Z_BG} order={0} />
      <Flat map={tex["story2/fg.png"]} z={0} order={2} alpha />

      {/* hook: the finished room, then the painting lifts off toward us */}
      {t < s.lift + 0.8 && (
        <Canvas3D tex={tex} id="N2" pos={at(PCX + leave * 900, PCY - leave * 500, Z_ART + leave * 700)} rotY={leave * 1.2} />
      )}

      {t >= s.phone && t < s.send && <Phone tex={tex} t={t} a={s.phone} b={s.send} />}
      {t >= s.send && t < s.choose && <PhotoCard tex={tex} t={t} a={s.send} b={s.choose} />}

      {/* three choices turn in on her own wall */}
      {t >= s.choose && t < s.colour && ["N8", "N3", "N2"].map((id, i) => {
        const len = (s.colour - s.choose) / 3, a = s.choose + i * len;
        if (t < a || t >= a + len) return null;
        const inP = k(t, a, 0.45), outP = i < 2 ? k(t, a + len - 0.25, 0.25, Easing.in(Easing.cubic)) : 0;
        return <Canvas3D key={id} tex={tex} id={id} rotY={mix(1.45, 0, inP) - outP * 1.45} />;
      })}

      {t >= s.colour && <Canvas3D tex={tex} id="N2" />}
      {t >= s.colour && t < s.paint && (
        <>
          <Thread from={SOFA.cushion} to={[PCX + 150, PCY + 40]} color="#C9603F" p={k(t, s.colour + 0.2, 0.9)} />
          <Thread from={SOFA.book} to={[PCX + 20, PCY + 100]} color="#E2784F" p={k(t, s.colour + 0.55, 0.9)} />
          <Thread from={SOFA.fabric} to={[PCX - 190, PCY + 30]} color="#E8DCC3" p={k(t, s.colour + 0.9, 0.9)} />
        </>
      )}
    </>
  );
};

const Line: React.FC<{ t: number; a: number; b: number; text: string; top?: number; color?: string; size?: number; sub?: string }> = ({ t, a, b, text, top = 530, color = "#FFF9EE", size = 80, sub }) => {
  if (t < a || t >= b) return null;
  const o = k(t, a, 0.25) * (1 - k(t, b - 0.2, 0.2));
  return (
    <div style={{ position: "absolute", top, left: 90, width: 900, textAlign: "center", color, opacity: o, textShadow: "0 2px 18px rgba(30,25,10,.55)", transform: `translateY(${(1 - k(t, a, 0.4)) * 18}px)` }}>
      <div style={{ fontFamily: "Cormorant Garamond, serif", fontStyle: "italic", fontWeight: 600, fontSize: size, lineHeight: 1.12 }}>{text}</div>
      {sub ? <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 500, fontSize: 32, marginTop: 20 }}>{sub}</div> : null}
    </div>
  );
};

export const Story3D: React.FC = () => {
  const t = useCurrentFrame() / S3_FPS;
  const tex = useTextures();
  const s = T.s;
  const paintBand = k(t, s.paint + 0.3, 0.6) * (1 - k(t, s.done - 0.3, 0.3));
  return (
    <AbsoluteFill style={{ backgroundColor: "#2a271c" }}>
      {tex && (
        <ThreeCanvas width={S3_W} height={S3_H} flat camera={{ fov: (2 * Math.atan(960 / DIST) * 180) / Math.PI, position: [0, 0, DIST], near: 10, far: 9000 }}>
          <Scene tex={tex} t={t} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ opacity: paintBand, background: "linear-gradient(180deg, transparent 62%, rgba(20,16,10,.9) 72%, rgba(20,16,10,.95))" }} />
      {/* text sits on bare wall (above the painting) and never on the artwork */}
      <Line t={t} a={s.empty} b={s.phone} text="Two years. Still empty." />
      <Line t={t} a={s.phone} b={s.send} text="Will it look right here?" />
      <Line t={t} a={s.send} b={s.choose} text="So, send us your wall." />
      <Line t={t} a={s.choose} b={s.colour} text="We help you choose." />
      <Line t={t} a={s.colour} b={s.paint} text="Your size. Your colours." />
      <Line t={t} a={s.paint + 0.3} b={s.done} text="Then we paint it by hand." top={1400} />
      <Line t={t} a={s.done + 0.5} b={s.cta} text="Now it’s finished." />
      <Line t={t} a={s.cta} b={T.total + 1} text="Send us your wall photo." size={76} sub="Wall Decores · @wall_decores_artisan" />
    </AbsoluteFill>
  );
};
