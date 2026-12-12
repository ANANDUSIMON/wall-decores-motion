/**
 * RoomCollection — 40 s vertical reel, 2160x3840 @ 30 fps, silent.
 *
 * Five paintings in two rooms (living room x3 angles, hotel lobby x3 angles), orbit parallax,
 * on-wall dimension callouts drawn in true perspective, a collection swap and an end card.
 *
 * All 3D is pre-solved by scripts/room-collection/bake40.py into geometry.json:
 * per frame, a 3x3 homography for every layer (plate, foreground, canvas, dimension sheet) plus
 * the projected 3D frame faces. This component only composites — so it renders identically
 * on any machine, including the GitHub Actions shards.
 */
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { loadFont as loadCormorant } from '@remotion/google-fonts/CormorantGaramond';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import geoRaw from './geometry.json';

export const RC_FPS = 30;
export const RC_WIDTH = 2160;
export const RC_HEIGHT = 3840;
export const RC_DURATION = 1200;

const { fontFamily: SERIF } = loadCormorant('normal', { weights: ['600'], subsets: ['latin'] });
loadCormorant('italic', { weights: ['500'], subsets: ['latin'] });
const { fontFamily: SANS } = loadMontserrat('normal', { weights: ['300', '500', '600'], subsets: ['latin'] });

type Poly = [number[][], string];
type Frame = {
  seg: string; t: number; view: string; plate: number[]; fg?: number[];
  polys: Poly[]; canvas: number[]; top: [number, number];
  band?: number; dims?: [string, number[], number]; whip?: [number, number];
};
type DimsMeta = { Wt: number; Ht: number; xl: number; xr: number; yt: number; yb: number; layers: string[] };
type Geo = {
  fps: number; frames_total: number; end_start: number; texn: number;
  art: Record<string, string>; sizes: Record<string, string>;
  swap: [string, number][]; swap_dur: number; dims: Record<string, DimsMeta>;
  end_plate: number[]; frames: Frame[];
};
const geo = geoRaw as unknown as Geo;

const OW = 1080;
const OH = 1920;
const SRC_W = 941;
const SRC_H = 1672;
const GOLD = 'rgb(217,185,138)';
const X0 = 84;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
const eo = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const f = (p: string) => staticFile(`room-collection/${p}`);

/** row-major 3x3 homography -> CSS matrix3d (column-major 4x4), used with transform-origin 0 0 */
const mat = (H: number[]) =>
  `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;

const Warp: React.FC<{ H: number[]; w: number; h: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ H, w, h, style, children }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: mat(H), ...style }}>
    {children}
  </div>
);

const fill: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' };

// ------------------------------------------------------------------ text beats
const BEATS: [number, number, string, [string, string], number][] = [
  [0.4, 3.75, 'WALL DECORES', ['Art made for', 'the room it lives in.'], 0.7],
  [4.3, 10.7, 'ONE PIECE  ·  EVERY ANGLE', ['It belongs', 'from every view.'], 1.0],
  [11.3, 15.6, 'SIZED FOR YOUR WALL', ['150 × 150 cm,', '25 cm above the sofa.'], 1.2],
  [16.2, 19.2, 'HANDCRAFTED IN KERALA', ['Layer by layer.', 'By hand.'], 0.9],
  [19.8, 26.7, 'HOTELS  ·  RESORTS  ·  RESIDENCES', ['Statement pieces', 'for grand spaces.'], 1.2],
  [27.3, 31.2, 'LOBBY SCALE', ['180 × 180 cm.', 'Made to hold a wall.'], 1.1],
  [31.8, 34.7, 'THE COLLECTION', ['Same room.', 'Your choice.'], 0.9],
];

const Beats: React.FC<{ t: number }> = ({ t }) => (
  <>
    {BEATS.map(([tin, tout, kick, lines, d2]) => {
      if (t < tin - 0.01 || t > tout + 0.35) return null;
      const fo = t > tout ? 1 - ease((t - tout) / 0.35) : 1;
      const k = eo((t - tin) / 0.55);
      const rw = 46 * eo((t - tin) / 0.5);
      return (
        <React.Fragment key={kick}>
          <div style={{ position: 'absolute', left: X0, top: 1268, width: rw, height: 2, background: GOLD, opacity: fo }} />
          <div style={{
            position: 'absolute', left: X0 + 62 + (1 - k) * 14, top: 1256, fontFamily: SANS, fontWeight: 600,
            fontSize: 23, lineHeight: 1, letterSpacing: '0.32em', color: GOLD, whiteSpace: 'pre', opacity: k * fo,
            textShadow: '0 1px 6px rgba(0,0,0,0.5)',
          }}>{kick}</div>
          {lines.map((ln, i) => {
            const li = eo((t - tin - 0.15 - (i ? d2 : 0)) / 0.6);
            if (li <= 0) return null;
            return (
              <div key={ln} style={{
                position: 'absolute', left: X0, top: 1290 + i * 86 + (1 - li) * 22, fontFamily: SERIF, fontWeight: 600,
                fontSize: 80, lineHeight: 1, color: 'white', whiteSpace: 'pre', opacity: li * fo,
                textShadow: '0 2px 14px rgba(0,0,0,0.55)',
              }}>{ln}</div>
            );
          })}
        </React.Fragment>
      );
    })}
  </>
);

// ------------------------------------------------------------------ on-wall dimension callouts
const Dims: React.FC<{ id: string; H: number[]; t: number }> = ({ id, H, t }) => {
  const m = geo.dims[id];
  const img = (k: string, style: React.CSSProperties) =>
    m.layers.includes(k) ? <Img key={k} src={f(`dims_${id}_${k}.png`)} style={{ ...fill, ...style }} /> : null;
  const po = eo(t / 0.9);
  const ph = eo((t - 0.6) / 0.8);
  const pv = eo((t - 0.9) / 0.8);
  const cx = (m.xl + m.xr) / 2;
  const hh = (m.xr - m.xl) / 2 + 40;
  const cy = (m.yt + m.yb) / 2;
  const hv = (m.yb - m.yt) / 2 + 40;
  const r = po * 1.15 * Math.hypot(m.Wt, m.Ht);
  return (
    <Warp H={H} w={m.Wt} h={m.Ht} style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.35))' }}>
      {po > 0 && img('outline', { clipPath: `circle(${r}px at 0 0)` })}
      {ph > 0 && img('h', { clipPath: `inset(0 ${m.Wt - (cx + ph * hh)}px 0 ${cx - ph * hh}px)` })}
      {pv > 0 && img('v', { clipPath: `inset(${cy - pv * hv}px 0 ${m.Ht - (cy + pv * hv)}px 0)` })}
      {img('gap', { opacity: eo((t - 1.5) / 0.6) })}
      {img('lh', { opacity: eo((t - 1.25) / 0.45) })}
      {img('lv', { opacity: eo((t - 1.55) / 0.45) })}
      {img('lg', { opacity: eo((t - 2.0) / 0.45) })}
    </Warp>
  );
};

// ------------------------------------------------------------------ collection swap
const swapState = (t: number) => {
  const seq = geo.swap;
  let cur = seq[0][0];
  let nxt: string | null = null;
  let pr = 0;
  for (let i = 1; i < seq.length; i++) if (t >= seq[i][1]) cur = seq[i][0];
  for (let i = 1; i < seq.length; i++) {
    const ts = seq[i][1];
    if (t >= ts && t < ts + geo.swap_dur) { nxt = seq[i][0]; cur = seq[i - 1][0]; pr = (t - ts) / geo.swap_dur; }
  }
  return { cur, nxt, pr };
};

// ------------------------------------------------------------------ one room frame
const RoomFrame: React.FC<{ fr: Frame }> = ({ fr }) => {
  const N = geo.texn;
  const art = fr.view.startsWith('B') ? 'B' : 'A';
  const sw = fr.seg === 'SWAP' ? swapState(fr.t) : null;
  const curArt = sw ? sw.cur : art;
  const wipe = sw && sw.nxt ? ease(sw.pr) * 130 - 10 : 0;
  return (
    <AbsoluteFill style={{ background: '#2a2018', overflow: 'hidden' }}>
      <Warp H={fr.plate} w={SRC_W} h={SRC_H}><Img src={f(`${fr.view}_plate.jpg`)} style={fill} /></Warp>
      <svg width={OW} height={OH} style={{ position: 'absolute', left: 0, top: 0 }}>
        {fr.polys.map(([p, c], i) => (
          <polygon key={i} points={p.map((q) => q.join(',')).join(' ')} fill={c} />
        ))}
      </svg>
      <Warp H={fr.canvas} w={N} h={N} style={{ overflow: 'hidden' }}>
        <Img src={f(`art_${curArt}.jpg`)} style={fill} />
        {sw && sw.nxt && (
          <Img src={f(`art_${sw.nxt}.jpg`)} style={{
            ...fill,
            WebkitMaskImage: `linear-gradient(105deg, #000 ${wipe}%, transparent ${wipe + 9}%)`,
            maskImage: `linear-gradient(105deg, #000 ${wipe}%, transparent ${wipe + 9}%)`,
          }} />
        )}
        {fr.band !== undefined && (
          <div style={{
            ...fill, mixBlendMode: 'soft-light',
            background: `linear-gradient(121deg, transparent ${(fr.band / 1.6) * 100 - 14}%, rgba(255,232,196,0.95) ${(fr.band / 1.6) * 100}%, transparent ${(fr.band / 1.6) * 100 + 14}%)`,
          }} />
        )}
      </Warp>
      {fr.fg && <Warp H={fr.fg} w={SRC_W} h={SRC_H}><Img src={f(`${fr.view}_fg.png`)} style={fill} /></Warp>}
      {fr.dims && <Dims id={fr.dims[0]} H={fr.dims[1]} t={fr.dims[2]} />}
      {sw && (() => {
        const name = geo.art[sw.nxt && sw.pr > 0.5 ? sw.nxt : sw.cur];
        return (
          <div style={{
            position: 'absolute', left: fr.top[0] - 400, width: 800, top: fr.top[1] - 58, textAlign: 'center',
            fontFamily: SANS, fontWeight: 600, fontSize: 24, letterSpacing: '0.30em', color: 'white',
            opacity: eo(fr.t / 0.4), textShadow: '0 1px 8px rgba(0,0,0,0.55)', whiteSpace: 'pre',
          }}>{name.toUpperCase()}</div>
        );
      })()}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ end card
const Framed: React.FC<{ k: string; size: number }> = ({ k, size }) => {
  const fw = size * 0.036;
  const gp = size * 0.012;
  return (
    <div style={{
      width: size, height: size, position: 'relative',
      background: 'linear-gradient(135deg, #6b4630 0%, #4d3020 45%, #3a2418 100%)',
      boxShadow: '8px 18px 36px rgba(0,0,0,0.6)',
    }}>
      <div style={{ position: 'absolute', inset: fw, background: 'rgb(13,10,9)' }} />
      <Img src={f(`art_${k}_flat.jpg`)} style={{ position: 'absolute', left: fw + gp, top: fw + gp, width: size - 2 * (fw + gp), height: size - 2 * (fw + gp) }} />
    </div>
  );
};

const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const el = (d: number) => { const k = eo((t - d) / 0.55); return { opacity: k, transform: `translateY(${(1 - k) * 16}px)` }; };
  const center: React.CSSProperties = { position: 'absolute', left: 0, width: OW, textAlign: 'center', whiteSpace: 'pre' };
  const EP = 380;
  return (
    <AbsoluteFill style={{ background: '#100c09', overflow: 'hidden', opacity: eo(t / 0.35) }}>
      <div style={{ ...fill, filter: 'blur(24px) brightness(0.36)' }}>
        <Warp H={geo.end_plate} w={SRC_W} h={SRC_H}><Img src={f('L1_plate.jpg')} style={fill} /></Warp>
      </div>
      {(['A', 'B'] as const).map((k, i) => {
        const a = eo((t - 0.1 - 0.18 * i) / 0.7);
        const c = eo((t - 0.5 - 0.18 * i) / 0.5);
        const x0 = i === 0 ? OW / 2 - EP - 36 : OW / 2 + 36;
        const y0 = 300 + 36 * (1 - a);
        return (
          <React.Fragment key={k}>
            <div style={{ position: 'absolute', left: x0, top: y0, opacity: a }}><Framed k={k} size={EP} /></div>
            <div style={{ position: 'absolute', left: x0 - 60, width: EP + 120, top: y0 + EP + 34, textAlign: 'center', opacity: c }}>
              <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 500, fontSize: 44, color: 'white', lineHeight: 1 }}>{geo.art[k]}</div>
              <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 20, color: GOLD, letterSpacing: '0.3em', marginTop: 18 }}>{geo.sizes[k].toUpperCase()}</div>
            </div>
          </React.Fragment>
        );
      })}
      <div style={{ ...center, top: 880, fontFamily: SANS, fontWeight: 600, fontSize: 50, letterSpacing: '0.36em', color: 'white', ...el(0.9) }}>WALL DECORES</div>
      <div style={{ position: 'absolute', top: 960, left: (OW - 110 * eo((t - 1.15) / 0.5)) / 2, width: 110 * eo((t - 1.15) / 0.5), height: 2, background: GOLD }} />
      <div style={{ ...center, top: 1000, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 500, fontSize: 50, color: 'white', ...el(1.4) }}>Handcrafted for the spaces you love.</div>
      <div style={{ ...center, top: 1105, fontFamily: SANS, fontWeight: 500, fontSize: 20, letterSpacing: '0.32em', color: GOLD, ...el(1.8) }}>CUSTOM SIZES ON REQUEST</div>
      <div style={{ ...center, top: 1172, fontFamily: SANS, fontWeight: 300, fontSize: 26, letterSpacing: '0.06em', color: 'rgb(225,220,210)', ...el(2.1) }}>@wall_decores_artisan   ·   walldecores.com</div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ root
const scrimStops = (s: number) =>
  `linear-gradient(to bottom, rgba(0,0,0,0) 50%, rgba(0,0,0,${0.159 * s}) 62.5%, rgba(0,0,0,${0.366 * s}) 75%, rgba(0,0,0,${0.595 * s}) 87.5%, rgba(0,0,0,${0.84 * s}) 100%)`;

export const RoomCollection: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / RC_FPS;
  const progress = (
    <div style={{ position: 'absolute', left: 0, top: 0, height: 3, width: (OW * frame) / RC_DURATION, background: GOLD, opacity: 0.75 }} />
  );
  let body: React.ReactNode;
  if (frame >= geo.end_start) {
    body = <><EndCard t={(frame - geo.end_start) / RC_FPS} />{progress}</>;
  } else {
    const fr = geo.frames[frame];
    const wp = fr.whip ? fr.whip[0] : 0;
    const wd = fr.whip ? fr.whip[1] : 0;
    const blurPx = wp > 0 ? (5 + 160 * wp) / 3.2 : 0;
    const fade = frame >= geo.end_start - 10 ? 1 - ease((frame - (geo.end_start - 11)) / 10) : 1;
    body = (
      <AbsoluteFill style={{ background: 'black' }}>
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <filter id="rc-whip" x="-20%" y="0" width="140%" height="100%">
            <feGaussianBlur stdDeviation={`${blurPx} 0`} />
          </filter>
        </svg>
        <AbsoluteFill style={{
          opacity: fade,
          transformOrigin: '50% 50%',
          transform: wp > 0 ? `translateX(${wd * 130 * wp}px) scale(${1 + 0.28 * wp})` : undefined,
          filter: `${wp > 0 ? 'url(#rc-whip) ' : ''}sepia(0.05) saturate(1.07) contrast(1.03)`,
        }}>
          <RoomFrame fr={fr} />
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse 78% 72% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.30) 100%)' }} />
          <AbsoluteFill style={{ background: scrimStops(fr.seg === 'MAC' ? 1.12 : 1) }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ opacity: fade }}><Beats t={t} /></AbsoluteFill>
        {progress}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: 'black' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: OW, height: OH, transformOrigin: '0 0', transform: `scale(${RC_WIDTH / OW})` }}>
        {body}
      </div>
    </AbsoluteFill>
  );
};
