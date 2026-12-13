import { cancelRender, continueRender, delayRender, staticFile } from "remotion";

// Malayalam text in this composition is NOT rendered with a browser font: GitHub
// Actions' headless-Chromium build shapes Baloo Chettan 2's Malayalam glyphs
// incorrectly (confirmed against a different, working local build) — a renderer
// text-shaping gap, not a font-loading bug, so no amount of @font-face tuning
// fixes it. Instead every Malayalam string is pre-shaped to SVG <path> outlines
// (scripts/colour/shape_glyphs.py, HarfBuzz + fontTools) and drawn directly —
// see glyphs.json / the <Gly> component in ColourStoryML.tsx. Only the Latin
// faces below are loaded as real browser fonts.
const faces: [string, string, string][] = [
  ["Cormorant Garamond", "600", "reel/fonts/cormorant-garamond-latin-600-normal.woff2"],
  ["Inter", "400", "reel/fonts/inter-latin-400-normal.woff2"],
  ["Inter", "500", "reel/fonts/inter-latin-500-normal.woff2"],
];
if (typeof document !== "undefined") {
  const handle = delayRender("Loading ColourStoryML fonts");
  Promise.all(
    faces.map(([family, weight, file]) => {
      const fmt = file.endsWith(".ttf") ? "truetype" : "woff2";
      const f = new FontFace(family, `url(${staticFile(file)}) format('${fmt}')`, { weight, style: "normal" });
      (document.fonts as any).add(f);
      return f.load();
    }),
  )
    .then(() => continueRender(handle))
    .catch((e) => cancelRender(e));
}
