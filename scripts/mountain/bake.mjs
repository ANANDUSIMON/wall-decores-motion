// "Vibrant mountain" — painted stroke by stroke with paintscript 0.3.0 (Apache-2.0), offline bake only.
import { writeFile, mkdir } from 'node:fs/promises';
import { encodePng, Painting } from 'paintscript';
const OUT = process.argv[2]; const MAXF = +(process.argv[3] || 64); await mkdir(OUT, { recursive: true });
const W = 1920, H = 1080;
const p = await Painting.create({ width: W, height: H, seed: 21, texture: 'coarse_weave', surface: 'satin', ground: '#e6d8bf' });
p.run(`
palette('sky1', mix(['#378add',3],['#f2efe6',2])); palette('sky2', mix(['#378add',1],['#f2efe6',3]));
palette('glow', mix(['#f2efe6',2],['#c8a870',2],['#d4537e',1])); palette('rose', mix(['#d4537e',3],['#f2efe6',1]));
palette('far', mix(['#7a6aa8',3],['#d4537e',2],['#f2efe6',1])); palette('far2', mix(['#4f5fa8',2],['#d4537e',2],['#f2efe6',1]));
palette('lit', mix(['#d85a30',3],['#c8a870',2])); palette('lit2', mix(['#c8a870',3],['#d85a30',1],['#f2efe6',1]));
palette('hot', mix(['#d85a30',4],['#d4537e',1])); palette('shade', mix(['#1d4f8a',3],['#1d9e75',2],['#2a1f3a',1]));
palette('shade2', mix(['#2a3a7a',3],['#1d9e75',1])); palette('snow', mix(['#f2efe6',5],['#378add',1]));
palette('em', mix(['#1d9e75',4],['#1b3a2a',1])); palette('em2', mix(['#1d9e75',3],['#c8a870',2]));
palette('gold', mix(['#c8a870',4],['#f2efe6',1])); palette('deep', mix(['#16301f',3],['#1d9e75',1]));
palette('river', mix(['#378add',3],['#f2efe6',2])); palette('sun', mix(['#f2efe6',2],['#c8a870',3]));
brush('flat', {type:'flat', width: 70, splay:0.3}); brush('fil', {type:'filbert', width: 46, splay:0.35, streak:0.8}); brush('knife', {type:'knife', width: 60, reservoir: 12});
brush('small', {type:'round', width: 12});
log(1)`, { label: 'setup' });
let s = 5; const rnd = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
const strokes = []; // {code}
const add = (brush, color, pts, load = 1, end = 'stop') => strokes.push(`stroke({path:${JSON.stringify(pts.map(q => [+q[0].toFixed(1), +q[1].toFixed(1), q[2] ?? 0.8]))}, brush:${typeof brush === 'string' ? `'${brush}'` : JSON.stringify(brush)}, color:'${color}', load:${load}, end:'${end}'}); dry();`);
const ridge = (pts) => (x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts.at(-1)[1]; };
// horizontal strokes filling the area under a ridge line, alternating direction, colour chosen per position
const fillBelow = (pts, y0, y1, step, brush, colour, load = 1) => {
  const R = ridge(pts); let k = 0;
  for (let y = y0; y <= y1; y += step) {
    const inside = []; let a = null;
    for (let x = -40; x <= W + 40; x += 20) { const ok = R(x) <= y + 14; if (ok && a === null) a = x; if (!ok && a !== null) { inside.push([a, x]); a = null; } }
    if (a !== null) inside.push([a, W + 40]);
    for (const [xa, xb] of inside) { if (xb - xa < 50) continue; const L = k++ % 2 === 0; const ya = y + rnd(-10, 10);
      const A = [xa + 10, ya, 0.9], B = [(xa + xb) / 2, ya + rnd(-14, 14), 0.75], C2 = [xb - 10, ya + rnd(-12, 12), 0.6];
      const col = colour((xa + xb) / 2, y); add(brush, col, L ? [A, B, C2] : [C2, B, A], load); }
  }
};
// 1 sky: cool blue at the top warming to glow at the horizon
const skyCols = ['sky1', 'sky1', 'sky1', 'sky2', 'sky2', 'glow', 'glow', 'rose', 'glow', 'sun'];
skyCols.forEach((c, i) => { const y = 30 + i * 62; add('flat', c, [[-30, y, 0.9], [W * 0.5, y + rnd(-14, 14), 0.8], [W + 30, y + rnd(-10, 10), 0.7]]); add('flat', i < 6 ? 'sky2' : 'glow', [[W + 30, y + 34, 0.7], [W * 0.5, y + 34 + rnd(-10, 10), 0.7], [-30, y + 34, 0.8]], 0.5); });
// 2 far range
const farR = [[-40, 560], [180, 470], [330, 500], [520, 400], [700, 520], [1000, 560], [1500, 500], [1700, 420], [1960, 520]];
fillBelow(farR, 400, 720, 28, 'fil', (x, y) => (y < 520 ? 'far' : 'far2'));
// 3 main mountain: block-in, then slope-following strokes (no stair-steps), sunlit left / blue-emerald shade right
const mainR = [[380, 830], [640, 610], [760, 565], [900, 420], [1010, 350], [1120, 245], [1180, 170], [1260, 255], [1335, 300], [1425, 395], [1500, 430], [1650, 565], [1940, 800]];
const PEAK = 1180;
fillBelow(mainR, 175, 820, 19, 'fil', (x, y) => (x < PEAK - (y - 170) * 0.1 ? (y > 560 ? 'hot' : 'lit') : (rnd(0, 1) < 0.3 ? 'shade2' : 'shade')));
for (let i = 1; i < mainR.length; i++) {
  const [x0, y0] = mainR[i - 1], [x1, y1] = mainR[i]; const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 60) continue;
  const nx = -dy / len, ny = dx / len, lit = (x0 + x1) / 2 < PEAK, up = dy < 0;
  const dirx = dx / len, diry = dy / len;
  for (let off = 6; off <= 440; off += 22) {
    if (y0 + ny * off > 840 && y1 + ny * off > 840) break;
    const a = rnd(0, 0.15) * len, b = rnd(0, 0.15) * len;
    const A = [x0 + nx * off + dirx * a, y0 + ny * off + diry * a, 0.9], B = [x1 + nx * off - dirx * b, y1 + ny * off - diry * b, 0.6];
    const M = [(A[0] + B[0]) / 2 + rnd(-14, 14), (A[1] + B[1]) / 2 + rnd(-14, 14), 0.8];
    const col = lit ? (off < 110 ? (rnd(0, 1) < 0.5 ? 'gold' : 'lit2') : off < 260 ? 'lit' : 'hot') : (off < 90 ? 'shade2' : rnd(0, 1) < 0.25 ? 'em' : 'shade');
    add('fil', col, up ? [B, M, A] : [A, M, B], 1);
  }
}
for (let i = 1; i < mainR.length; i++) { const [x0, y0] = mainR[i - 1], [x1, y1] = mainR[i]; if (Math.hypot(x1 - x0, y1 - y0) < 60) continue; const lit = (x0 + x1) / 2 < PEAK;
  [14, 34].forEach((o, j) => { const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len; add({ type: 'filbert', width: 34, splay: 0.3, streak: 0.7 }, lit ? (j ? 'lit2' : 'gold') : (j ? 'shade' : 'shade2'), [[x0 + nx * o, y0 + ny * o, 0.9], [(x0 + x1) / 2 + nx * o, (y0 + y1) / 2 + ny * o, 0.8], [x1 + nx * o, y1 + ny * o, 0.6]], 1); }); }
// 4 snow cap + sun on the left slope
[[1180, 185, 1100, 300], [1185, 190, 1250, 330], [1180, 230, 1060, 360], [1190, 240, 1290, 380]].forEach(([a, b, c, d], i) => add('knife', 'snow', [[a, b, 0.9], [(a + c) / 2 + 20, (b + d) / 2, 0.8], [c, d, 0.5]], 0.95));
add('knife', 'sun', [[1120, 255, 0.8], [1080, 330, 0.7], [1020, 400, 0.4]], 1);
// 5 mist valley then foreground
const footR = [[-40, 760], [400, 700], [900, 770], [1400, 720], [1960, 780]];
fillBelow(footR, 690, 1100, 27, 'fil', (x, y) => (y < 810 ? (x < 960 ? 'em2' : 'em') : y < 960 ? (rnd(0, 1) < 0.5 ? 'em' : 'em2') : (rnd(0, 1) < 0.6 ? 'em' : 'deep')));
// river winding to the viewer
add('fil', 'river', [[1010, 795, 0.5], [930, 840, 0.8], [900, 890, 0.9], [990, 940, 0.9], [930, 1000, 0.9], [960, 1075, 0.9]], 1);
add('small', 'sun', [[1000, 815, 0.4], [930, 860, 0.6], [985, 935, 0.6], [940, 1000, 0.6]], 0.9);
// 6 flowers + trees: rose/orange/gold dabs, dark flicks
for (let i = 0; i < 34; i++) { const x = rnd(40, 1880), y = rnd(830, 1050); add('small', ['rose', 'hot', 'gold', 'rose'][i % 4], [[x, y, 0.8], [x + rnd(-8, 8), y - rnd(14, 34), 0.5]], 0.9, 'flick'); }
for (let i = 0; i < 26; i++) { const x = rnd(40, 1880), y = rnd(780, 1040); add({ type: 'round', width: 9 }, 'deep', [[x, y, 0.9], [x + rnd(-10, 10), y - rnd(40, 90), 0.4]], 1, 'flick'); }
// final light accents: gold knife glints on the sunlit ridge
for (let i = 0; i < 5; i++) { const y = 320 + i * 70; add('knife', 'sun', [[1130 - i * 55, y, 0.7], [1090 - i * 75, y + 26, 0.6], [1040 - i * 85, y + 50, 0.3]], 0.8); }
console.log('strokes', strokes.length);
const every = Math.ceil(strokes.length / MAXF); let idx = 0; const manifest = [];
const dump = async () => { const name = String(idx++).padStart(3, '0'); await writeFile(`${OUT}/c${name}.png`, encodePng((await p.view({ mode: 'color' })).image)); manifest.push(name); };
await dump(); // blank ground
for (let i = 0; i < strokes.length; i++) { const r = p.run(strokes[i]); if (r.status !== 'completed') console.log('stroke', i, r.status); if ((i + 1) % every === 0 || i === strokes.length - 1) { await dump(); process.stdout.write(`.${i + 1}`); } }
await writeFile(`${OUT}/h.f32`, Buffer.from(p.canvas.V.buffer.slice(0)));
await writeFile(`${OUT}/manifest.json`, JSON.stringify({ W, H, frames: manifest, strokes: strokes.length, every }, null, 1));
console.log('\nframes', manifest.length);
