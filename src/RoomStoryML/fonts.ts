import { continueRender, delayRender, staticFile } from "remotion";

// Malayalam (Manjari, OFL) + the brand Latin faces. Loaded before frame 0.
const faces: [string, string, string, string][] = [
  ["Manjari", "400", "normal", "room-ml/fonts/Manjari-Regular.ttf"],
  ["Manjari", "700", "normal", "room-ml/fonts/Manjari-Bold.ttf"],
  ["Cormorant Garamond", "500", "normal", "reel/fonts/cormorant-garamond-latin-500-normal.woff2"],
  ["Cormorant Garamond", "600", "normal", "reel/fonts/cormorant-garamond-latin-600-normal.woff2"],
  ["Inter", "300", "normal", "reel/fonts/inter-latin-300-normal.woff2"],
  ["Inter", "400", "normal", "reel/fonts/inter-latin-400-normal.woff2"],
  ["Inter", "500", "normal", "reel/fonts/inter-latin-500-normal.woff2"],
];

if (typeof document !== "undefined") {
  const handle = delayRender("Loading RoomStoryML fonts");
  Promise.all(
    faces.map(([family, weight, style, file]) => {
      const fmt = file.endsWith(".ttf") ? "truetype" : "woff2";
      const f = new FontFace(family, `url(${staticFile(file)}) format('${fmt}')`, { weight, style });
      (document.fonts as any).add(f);
      return f.load();
    }),
  )
    .then(() => continueRender(handle))
    .catch((e) => {
      console.error(e);
      continueRender(handle);
    });
}
