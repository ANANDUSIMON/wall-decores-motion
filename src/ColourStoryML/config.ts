// ─────────────────────────────────────────────────────────────
//  WALL DECORES — "Colour Story" (exciting Malayalam VO) · 40s · 1080×1920 · 30fps
//  Every timing lives in this file. Times are seconds.
// ─────────────────────────────────────────────────────────────
import { Easing } from "remotion";
import timing from "./timing.json";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const DURATION = 40 * FPS;
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
export const SAFE_BOTTOM = 430; // Instagram caption/audio UI
export const SAFE_TOP = 170; // "Reels" label + camera icon

export const C = { ink: "#17110D", gold: "#c8a870", goldLight: "#F2D592", cream: "#F6EFE3" };

// Rooms are 2160×3840 renders (shown at 0.5). Painting rectangles come from the
// This-or-This calibration (ppi measured from an 84" sofa / 38" table in frame):
//   x = cx ± wIn·ppi/2,  bottom = floorY − bottomIn·ppi,  top = bottom − hIn·ppi
export type RoomId = "R4" | "R2" | "R3" | "R1";
export const ROOMS: Record<RoomId, {
  img: string; light: string; art: string; artName: string; accent: string; front: string;
  x: number; y: number; w: number; h: number; // painting, room px
}> = {
  // oat living · Coral Hibiscus 60×40 in, 40 in off the floor (ppi 15.94)
  R4: { img: "tot/img/R4.jpg", light: "tot/img/R4_light.png", art: "tot/img/N10.jpg", artName: "Coral Hibiscus", accent: "#FF7A52", front: "#D7431E", x: 580, y: 1472, w: 956, h: 638 },
  // sage-olive living · Krishna in Saffron 60×40 in, 38 in off the floor (ppi 18.64)
  R2: { img: "tot/img/R2.jpg", light: "tot/img/R2_light.png", art: "tot/img/N3.jpg", artName: "Krishna in Saffron", accent: "#FFB44A", front: "#D57A27", x: 538, y: 1672, w: 1118, h: 746 },
  // terracotta dining · Heliconia 54×36 in, 44 in off the floor (ppi 22.5)
  R3: { img: "tot/img/R3.jpg", light: "tot/img/R3_light.png", art: "tot/img/N2.jpg", artName: "Heliconia", accent: "#3FD6C6", front: "#0C6B5E", x: 465, y: 1088, w: 1215, h: 810 },
  // golden living · Ember Bloom 60×44 in, 36 in off the floor (ppi 16.33)
  R1: { img: "tot/img/R1.jpg", light: "tot/img/R1_light.png", art: "tot/img/P3.jpg", artName: "Ember Bloom", accent: "#FF8A3D", front: "#C84210", x: 574, y: 1600, w: 980, h: 718 },
};

// Voice: Gemini TTS run c1, measured line starts + word onsets (see timing.json,
// built by scripts/voiceover/colour_timing.py from silencedetect).
export const VO_VOICE: string = timing.voice;
export const T = timing.t as Record<string, number>;

// Headline beats — the voice line, set big and coloured. Each starts on its word onset.
export type Beat = { at: string; until: string; lines: string[]; lineAt?: (string | null)[]; color: string; swatch?: string; size?: number; band?: "top" | "mid" | "bottom" };
export const BEATS: Beat[] = [
  { at: "v1", until: "v2", lines: ["ഇതൊരു", "വെറും ചിത്രമല്ല!"], color: "#FF7A52" },
  { at: "v2", until: "v3", lines: ["ഓരോ സ്ട്രോക്കിലും", "ജീവനുണ്ട്!"], color: "#FFC95C" },
  { at: "v3", until: "v3b", lines: ["ശൂന്യമായ ചുമര്…"], color: "#EDE5D8", swatch: "#4A433C" },
  { at: "v3b", until: "v4", lines: ["ബോറടിക്കുന്നില്ലേ?"], color: "#CFC6B8", swatch: "#4A433C" },
  // "ഒരൊറ്റ ചിത്രം —" lasts 0.55 s before the turn, too short alone: the turn pops in on its own word
  { at: "v4", until: "v5", lines: ["ഒരൊറ്റ ചിത്രം —", "മുറി മുഴുവൻ മാറി!"], lineAt: [null, "v4b"], color: "#FF7A52", size: 112 },
  { at: "v5", until: "v5b", lines: ["ഒലീവ് പച്ചയിൽ,"], color: "#C9E07A" },
  { at: "v5b", until: "v6", lines: ["കുങ്കുമത്തിന്റെ", "തിളക്കം!"], color: "#FFB44A" },
  { at: "v6", until: "v6b", lines: ["ടെറാക്കോട്ട ചുമരിൽ,"], color: "#FF9A6B" },
  { at: "v6b", until: "v7", lines: ["ടീലിന്റെ മാജിക്!"], color: "#3FD6C6", size: 128 },
  { at: "v7", until: "v7b", lines: ["തെളിഞ്ഞ മുറിക്ക്,"], color: "#FFE08A" },
  { at: "v7b", until: "v8", lines: ["ആഴമുള്ള", "നിറം!"], color: "#FF8A3D", size: 128 },
  { at: "v8", until: "v8b", lines: ["ഓരോന്നും", "കൈകൊണ്ട് വരച്ചത്."], color: "#F2D592", band: "mid" },
  { at: "v8b", until: "v9", lines: ["ഓരോന്നും", "നിങ്ങൾക്കായി!"], color: "#FF8FB8", band: "mid" },
];

// Shaped line widths at 100px (scripts/colour/measure_lines.py). A beat's lines share one size,
// the largest that keeps every line inside the swatch's painted body.
import widths from "./widths.json";
export const TEXT_MAX_W = 820;
export const beatSize = (b: Beat) => {
  const want = b.size ?? 104;
  const widest = Math.max(...b.lines.map((l) => (widths as Record<string, number>)[l] ?? 900));
  return Math.floor(Math.min(want, (TEXT_MAX_W * 100) / widest));
};
