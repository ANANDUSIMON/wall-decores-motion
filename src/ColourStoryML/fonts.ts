import { cancelRender, continueRender, delayRender, staticFile } from "remotion";

// Malayalam display face: Baloo Chettan 2 (OFL), as STATIC instances baked from the
// variable font (scripts: fontTools.varLib.instancer). Registered under a digit-free
// family name — "Baloo Chettan 2" unquoted is not a valid CSS family name.
export const ML = "'BalooChettanML'";
const faces: [string, string, string][] = [
  ["BalooChettanML", "800", "colour-ml/fonts/BalooChettan2-ExtraBold.ttf"],
  ["BalooChettanML", "700", "colour-ml/fonts/BalooChettan2-Bold.ttf"],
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
    .then(() => {
      // Fail loudly rather than render blank Malayalam (a runner has no Malayalam fallback font).
      if (!document.fonts.check(`800 100px ${ML}`, "മലയാളം")) throw new Error("BalooChettanML did not load for Malayalam");
      continueRender(handle);
    })
    .catch((e) => cancelRender(e));
}
