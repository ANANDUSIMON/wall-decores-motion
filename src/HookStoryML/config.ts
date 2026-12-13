// ─────────────────────────────────────────────────────────────
//  WALL DECORES — "Hook Story" (bold showcase, 4-room reveal) · 40s · 1080×1920 · 30fps
// ─────────────────────────────────────────────────────────────
import { Easing } from "remotion";
import timing from "./timing.json";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const DURATION = 40 * FPS;
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
export const SAFE_BOTTOM = 430;
export const SAFE_TOP = 170;

export const C = { ink: "#120E0B", gold: "#c8a870", goldLight: "#F2D592", cream: "#F6EFE3" };

// These rooms are already-finished, professionally lit renders with their own art
// framed in — unlike ColourStoryML's bare-wall rooms, nothing is composited here.
// `macro` is the standalone painting file (public/art/) used for the close-up
// that cuts to this room; matched by the actual painting already on that wall.
export type RoomId = "bedroom" | "living" | "penthouse" | "dining";
export const ROOMS: Record<RoomId, {
  room: string; roomW: number; roomH: number;
  macro: string; macroW: number; macroH: number;
  artName: string; accent: string;
}> = {
  bedroom: { room: "reel/img/bedroom.jpg", roomW: 1180, roomH: 2612, macro: "art/c4-seascape-silver.jpg", macroW: 1524, macroH: 1012, artName: "Silver Seascape", accent: "#BFE3EA" },
  living: { room: "reel/img/living.jpg", roomW: 1184, roomH: 2612, macro: "art/a1-heliconia-pink.jpg", macroW: 1242, macroH: 1242, artName: "Heliconia Bloom", accent: "#FF7FA6" },
  penthouse: { room: "reel/img/penthouse.jpg", roomW: 1196, roomH: 2612, macro: "art/c2-figures-vermilion.jpg", macroW: 1524, macroH: 1012, artName: "Vermilion Figures", accent: "#5B8DEF" },
  dining: { room: "reel/img/dining.jpg", roomW: 1196, roomH: 2612, macro: "art/c3-strata-rust.jpg", macroW: 1524, macroH: 1012, artName: "Rust Strata", accent: "#FFB347" },
};
export const ROOM_ORDER: RoomId[] = ["bedroom", "living", "penthouse", "dining"];

export const VO_VOICE: string = timing.voice;
export const T = timing.t as Record<string, number>;

export type Beat = { at: string; until: string; lines: string[]; lineAt?: (string | null)[]; color: string; swatch?: string; size?: number; band?: "top" | "mid" | "bottom" };
export const BEATS: Beat[] = [
  { at: "v1", until: "v2", lines: ["നിർത്തൂ", "ഒരു നിമിഷം!"], color: "#F2D592", size: 132 },
  { at: "v2", until: "v3", lines: ["ഈ ചുമര്", "നിങ്ങളുടെ വീടിന്റേതാകാം."], color: "#EDE5D8" },
  { at: "v3", until: "v4", lines: ["ബെഡ്റൂമിന്,", "ശാന്തമായ ഒരു കടൽ."], color: "#BFE3EA", band: "bottom" },
  { at: "v4", until: "v5", lines: ["ലിവിങ്ങ് റൂമിന്,", "ഉഷ്ണമേഖലയുടെ നിറങ്ങൾ!"], color: "#FF7FA6", band: "bottom" },
  { at: "v5", until: "v6", lines: ["പെന്റ്ഹൗസിന്,", "ധൈര്യമുള്ള സ്റ്റേറ്റ്മെന്റ്!"], color: "#5B8DEF", band: "bottom" },
  { at: "v6", until: "v7", lines: ["ഡൈനിങ്ങിന്,", "ഊഷ്മളമായ ഒരു കഥ."], color: "#FFB347", band: "bottom" },
  { at: "v7", until: "v7b", lines: ["ഓരോ ചുമരിനും", "അതിന്റേതായ പെയിന്റിംഗ്."], color: "#F2D592" },
  { at: "v7b", until: "v8", lines: ["കൈകൊണ്ട് വരച്ചത്,", "നിങ്ങൾക്ക് മാത്രം."], color: "#F2D592" },
];

import widths from "./widths.json";
export const TEXT_MAX_W = 820;
export const beatSize = (b: Beat) => {
  const want = b.size ?? 108;
  const widest = Math.max(...b.lines.map((l) => (widths as Record<string, number>)[l] ?? 900));
  return Math.floor(Math.min(want, (TEXT_MAX_W * 100) / widest));
};
