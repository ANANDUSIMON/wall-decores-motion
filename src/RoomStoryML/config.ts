// ─────────────────────────────────────────────────────────────
//  WALL DECORES — "Room Story" (Malayalam VO) · 40s · 1080×1920 · 30fps
//  Every timing in the film lives in this file. Times are seconds.
// ─────────────────────────────────────────────────────────────
import { Easing } from "remotion";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const DURATION = 40 * FPS;

// Brand
export const C = {
  gold: "#c8a870",
  goldLight: "#e6cf9e",
  cream: "#e8dfd0",
  ivory: "#F7F0E4",
  ink: "#15110E",
  emerald: "#1d9e75",
};
export const EASE = Easing.bezier(0.22, 1, 0.36, 1); // brand default
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);

// Instagram covers the bottom ~430px (caption, username, audio bar) and a
// column of buttons on the right. Nothing important goes below this line.
export const SAFE_BOTTOM = 430;

// Source interiors: 1536×1024 renders, EDSR-upscaled ×2 to 3072×2048.
// All camera coordinates are in the ORIGINAL 1536×1024 pixel space.
export const SRC_W = 1536;
export const SRC_H = 1024;
export const IMG = {
  entrance: "room-ml/hd/01_entrance.jpg",
  sofa: "room-ml/hd/02_sofa.jpg",
  entry: "room-ml/hd/03_entry_wall.jpg",
  pooja: "room-ml/hd/04_pooja_wall.jpg",
};

// Painting colours measured from the 04 render (median of each hue band,
// see commit notes) — not invented.
export const PALETTE = [
  { hex: "#435849", name: "Deep sage" },
  { hex: "#B3884E", name: "Gold" },
  { hex: "#A96237", name: "Rust" },
  { hex: "#F2DDBD", name: "Cream" },
];

// Voice lines (Gemini TTS, voice Kore, run g2) start at these times in
// public/room-ml/audio/vo_master.wav.
export const VO = { s00: 0.7, s01: 5.75, s02: 12.05, s03: 18.45, s04: 22.85, s05: 28.45, s06: 34.7 };

// Caption beats — each starts on the word onset measured with silencedetect
// (-40 dB, 0.15 s) inside its line; a line that turns mid-sentence gets two beats.
export const CAPTIONS: { a: number; b: number; text: string }[] = [
  { a: 0.7, b: 3.4, text: "വീടിന്റെ ശാന്തമായ ഒരു കോണിൽ…" },
  { a: 3.53, b: 5.15, text: "സോഫയ്ക്ക് മുകളിൽ ഒന്നു നോക്കൂ." },
  { a: 5.75, b: 8.95, text: "ആഴമുള്ള പച്ചയും സ്വർണ്ണവും ചേർന്ന," },
  { a: 9.1, b: 11.4, text: "ടെക്സ്ചറുള്ള ഒരു വലിയ ചിത്രം." },
  { a: 12.05, b: 15.1, text: "ക്രീം സോഫയും ഇളം ചുമരും," },
  { a: 15.24, b: 17.85, text: "ചിത്രം മുറിയുടെ ഹൃദയമാകുന്നു." },
  { a: 18.45, b: 20.3, text: "ബ്രഷ് സ്ട്രോക്കിലെ സ്വർണ്ണം" },
  { a: 20.41, b: 22.25, text: "വിളക്കിന്റെ വെളിച്ചത്തിൽ തിളങ്ങുന്നു." },
  { a: 22.85, b: 25.55, text: "മൂലയിലെ ചെടിയിൽ നിന്നുള്ള പച്ച…" },
  { a: 25.69, b: 27.85, text: "എല്ലാം തിരഞ്ഞെടുത്തതായി തോന്നുന്നു." },
  { a: 28.45, b: 30.0, text: "ചുമര് അലങ്കരിക്കുന്നതും," },
  { a: 30.09, b: 33.1, text: "ചിത്രത്തിന് ചുറ്റും മുറി ഒരുക്കുന്നതും" },
  { a: 33.19, b: 34.1, text: "രണ്ടാണ്." },
  // s06 ("Wall Decores. Handmade art, for your life.") is set on the end card.
];

// Scene windows. Neighbours overlap; the overlap IS the transition.
export type Tr = "zoom" | "through" | "whip" | "bloom" | "out" | "split" | "dip" | null;
export const SCENES: { id: string; a: number; b: number; tin: Tr; tout: Tr }[] = [
  { id: "hook", a: 0.0, b: 3.62, tin: null, tout: "zoom" },
  { id: "sofa", a: 3.22, b: 5.75, tin: "zoom", tout: "through" },
  { id: "palette", a: 5.35, b: 11.95, tin: "through", tout: "whip" },
  { id: "pan", a: 11.55, b: 18.3, tin: "whip", tout: "bloom" },
  { id: "gold", a: 17.9, b: 22.75, tin: "bloom", tout: "out" },
  { id: "greens", a: 22.35, b: 28.4, tin: "out", tout: "split" },
  { id: "split", a: 27.95, b: 34.6, tin: "split", tout: "dip" },
  { id: "end", a: 34.1, b: 40.0, tin: "dip", tout: null },
];
