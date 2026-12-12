import { continueRender, delayRender, staticFile } from "remotion";

// Baloo Chettan 2 (Malayalam display, OFL, variable 400–800) + brand Latin faces.
const faces: [string, string, string, string][] = [
  ["Baloo Chettan 2", "400 800", "normal", "colour-ml/fonts/BalooChettan2-VF.ttf"],
  ["Cormorant Garamond", "600", "normal", "reel/fonts/cormorant-garamond-latin-600-normal.woff2"],
  ["Inter", "400", "normal", "reel/fonts/inter-latin-400-normal.woff2"],
  ["Inter", "500", "normal", "reel/fonts/inter-latin-500-normal.woff2"],
];
if (typeof document !== "undefined") {
  const handle = delayRender("Loading ColourStoryML fonts");
  Promise.all(
    faces.map(([family, weight, style, file]) => {
      const fmt = file.endsWith(".ttf") ? "truetype" : "woff2";
      const f = new FontFace(family, `url(${staticFile(file)}) format('${fmt}')`, { weight, style });
      (document.fonts as any).add(f);
      return f.load();
    }),
  ).then(() => continueRender(handle)).catch((e) => { console.error(e); continueRender(handle); });
}
