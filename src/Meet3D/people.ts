// Characters drawn with the animation-studio canvas engine (MIT, see engine/LICENSE).
import "./engine/util.js";
import "./engine/gfx.js";
import "./engine/chars.js";

const g = globalThis as any;
export const Ch = g.Ch, G = g.G;
if (!G.style) G.setStyle("paper");

export const CW = 620, CH = 860, FOOT = 830, S = 1.2; // one canvas per person

export const LOOKS: Record<string, any> = {
  meera: { skin: "#B9805A", hair: "#241A16", hairStyle: "long", outfit: "kameez", shirt: "#B8445C", trim: "#E9C46A", bottoms: "shalwar", shorts: "#F3E9D8", shoes: "#7A4A35", build: "slim" },
  nisha: { skin: "#C68E66", hair: "#1C1512", hairStyle: "bun", glasses: "square", outfit: "shirt", shirt: "#F4EFE4", trim: "#8A8177", bottoms: "pants", shorts: "#34363F", pants: "#34363F", shoes: "#232127", sleeves: "long", build: "slim" },
  arjun: { skin: "#A86F4C", hair: "#181210", hairStyle: "quiff", facialHair: "trimmed", outfit: "shirt", shirt: "#24545A", trim: "#D9A441", bottoms: "pants", shorts: "#C9B391", pants: "#C9B391", shoes: "#5A3A28", sleeves: "long", build: "regular" },
  artist: { skin: "#B07752", hair: "#221915", hairStyle: "short", facialHair: "mustache", outfit: "tee", shirt: "#4A4038", bottoms: "pants", shorts: "#2F2C2A", pants: "#2F2C2A", shoes: "#232127", build: "regular" },
};

export type Act = Record<string, any>;
export const drawPerson = (canvas: HTMLCanvasElement, who: string, act: Act, t: number) => {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CW, CH);
  G.setTime(t);
  const seed = { meera: 300, nisha: 900, arjun: 1500, artist: 2100 }[who]!;
  const blink = (t + seed * 0.0137) % 3.4 < 0.13 ? 1 : 0;
  Ch.person(ctx, { x: CW / 2, y: FOOT, s: S, pose: "stand", style: LOOKS[who], seed, blink, ...act });
  // small hand props, drawn on top
  const sh = -322;
  const local = (x: number, y: number) => [CW / 2 + x * S, FOOT + y * S] as const;
  if (act.prop === "swatches") {
    const [x, y] = local(-118, sh + 60);
    ["#1E7F86", "#D9622B", "#E89A7B", "#6E8B3D"].forEach((c, i) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.75 + i * 0.3);
      ctx.fillStyle = c; ctx.strokeStyle = "#2a2226"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-17, -112, 34, 116, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    });
  }
  if (act.prop === "roll") {
    const [x, y] = local(-104, sh + 120);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.55);
    ctx.fillStyle = "#EFE6CF"; ctx.strokeStyle = "#2a2226"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-18, -100, 36, 190, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3F6C9B"; ctx.fillRect(-18, -12, 36, 22); ctx.restore();
  }
  if (act.prop === "knife") {
    const [hx, hy] = [act.handL[0], act.handL[1]];
    const [x, y] = local(hx, hy);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.75);
    ctx.strokeStyle = "#2a2226"; ctx.lineWidth = 3;
    ctx.fillStyle = "#7A4A2A"; ctx.beginPath(); ctx.roundRect(-9, -26, 18, 52, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#D5D9DC"; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(0, -108); ctx.lineTo(13, -84); ctx.lineTo(6, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
};
