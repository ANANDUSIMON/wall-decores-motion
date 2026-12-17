// Close-up "hero" bake: one region of the artwork, painted tier by tier (24 → 1.8 px). For each tier a few strokes are
// baked in prefix steps (the brush really dragging, engine physics), then the rest of the tier is painted in that region.
// usage: node heroes.mjs <ref.png> <outdir>
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { decodePng, encodePng, Painting } from 'paintscript';
const [REF, OUT] = process.argv.slice(2); await mkdir(OUT, { recursive: true });
const full = decodePng(new Uint8Array(await readFile(REF)));
const W = 1024, H = 1536, Z = 4, MARGIN = 36;
const REG = { x: 475, y: 190, w: 270, h: 270 };
const p = await Painting.create({ width: W, height: H, seed: 33, texture: 'fine_weave', surface: 'satin', ground: '#d9a85a',
  reference: { image: full, fit: 'stretch' }, limits: { timeMs: 900_000, strokes: 400_000 } });
const TIERS = [
  { w: 24, grid: 22, thr: 0.0, len: 150, hlen: 175, nh: 2, R: 4 },
  { w: 12, grid: 11, thr: 0.085, len: 110, hlen: 130, nh: 2, R: 4 },
  { w: 6, grid: 6, thr: 0.07, len: 70, hlen: 95, nh: 2, R: 5 },
  { w: 3.2, grid: 3.2, thr: 0.06, len: 40, hlen: 65, nh: 3, R: 5 },
  { w: 1.8, grid: 2.4, thr: 0.055, len: 24, hlen: 48, nh: 3, R: 6 },
];
const COMMON = (T) => `
const W=canvas.width,H=canvas.height,w=${T.w},grid=${T.grid},thr=${T.thr};
brush('b',{type:'filbert',width:w,streak:0.2,splay:0.08,stiffness:0.75});
const d=(a,b)=>Math.hypot(a.oklab.l-b.oklab.l,a.oklab.a-b.oklab.a,a.oklab.b-b.oklab.b);
const cl=(v,m)=>Math.max(0,Math.min(m-1,Math.round(v)));
const rx0=${REG.x - MARGIN},rx1=${REG.x + REG.w + MARGIN},ry0=${REG.y - MARGIN},ry1=${REG.y + REG.h + MARGIN};
const cols=Math.ceil(W/grid);
const cx0=Math.floor(rx0/grid),cx1=Math.floor(rx1/grid),cy0=Math.floor(ry0/grid),cy1=Math.floor(ry1/grid);
function cellInfo(i){const cx=(i%cols)*grid,cy=Math.floor(i/cols)*grid;let best=0,bx=0,by=0,sum=0,cnt=0;
  for(let a=0;a<3;a++)for(let b=0;b<3;b++){const x=cl(cx+(a+0.5)*grid/3,W),y=cl(cy+(b+0.5)*grid/3,H);const e=d(ref.at(x,y),at(x,y));sum+=e;cnt++;if(e>best){best=e;bx=x;by=y;}}
  return {ok:!(sum/cnt<=thr&&thr>0),bx,by,err:sum/cnt};}
function plan(bx,by,maxLen){
  let R_=0,G=0,B=0,m=0;
  for(const [ox,oy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const c=ref.at(cl(bx+ox*w*0.35,W),cl(by+oy*w*0.35,H));R_+=c.rgb.r;G+=c.rgb.g;B+=c.rgb.b;m++;}
  const col={r:R_/m,g:G/m,b:B/m};
  const e0=ref.edge(bx,by);let a0=e0?e0.angle:0;
  let dx=Math.cos(a0),dy=Math.sin(a0);if(rand(0,1)<0.5){dx=-dx;dy=-dy;}
  const pts=[[bx,by]];let x=bx,y=by;const step=Math.max(1.2,w*0.8);
  for(let s=0;s<Math.ceil(maxLen/step);s++){
    const e=ref.edge(cl(x,W),cl(y,H));
    if(e&&e.strength>0.003){let ex=Math.cos(e.angle),ey=Math.sin(e.angle);if(ex*dx+ey*dy<0){ex=-ex;ey=-ey;}dx=dx*0.45+ex*0.55;dy=dy*0.45+ey*0.55;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;}
    x+=dx*step;y+=dy*step;if(x<0||y<0||x>=W||y>=H)break;
    const rc=ref.at(cl(x,W),cl(y,H));
    if(Math.hypot(rc.rgb.r-col.r,rc.rgb.g-col.g,rc.rgb.b-col.b)>0.26)break;
    pts.push([x,y]);
  }
  return {pts:pts.length>1?pts:[[bx,by]],col};}
function cellsList(R,r){const idx=[];for(let cy=cy0;cy<=cy1;cy++)for(let cx=cx0;cx<=cx1;cx++){const i=cy*cols+cx;if(i%R===r)idx.push(i);}
  for(let i=idx.length-1;i>0;i--){const j=Math.floor(rand(0,i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t;}return idx;}
`;
const planCode = (T) => COMMON(T) + `
const idx=cellsList(1,0);const cand=[];
for(const i of idx){const c=cellInfo(i);if(!c.ok)continue;
  if(c.bx<${REG.x + 24}||c.bx>${REG.x + REG.w - 24}||c.by<${REG.y + 24}||c.by>${REG.y + REG.h - 24})continue;
  const pl=plan(c.bx,c.by,${T.hlen});if(pl.pts.some(q=>q[0]<${REG.x + 34}||q[0]>${REG.x + REG.w - 34}||q[1]<${REG.y + 34}||q[1]>${REG.y + REG.h - 34}))continue;pl.sc=pl.pts.length*(0.02+c.err);cand.push(pl);if(cand.length>=160)break;}
cand.sort((a,b)=>b.sc-a.sc);
const out=[];for(const c of cand){if(out.some(o=>Math.hypot(o.pts[0][0]-c.pts[0][0],o.pts[0][1]-c.pts[0][1])<w*2.5+40))continue;out.push(c);if(out.length>=${T.nh})break;}
log(JSON.stringify(out));`;
const chunkCode = (T, r) => COMMON(T) + `
const idx=cellsList(${T.R},${r});let n=0;
for(const i of idx){const c=cellInfo(i);if(!c.ok)continue;const s=plan(c.bx,c.by,${T.len});
  stroke({path:s.pts,brush:'b',color:s.col,load:0.9,end:'stop'});n++;}
dry();log(n);`;
const prefixCode = (T, pts, col) => `brush('b',{type:'filbert',width:${T.w},streak:0.2,splay:0.08,stiffness:0.75});
stroke({path:${JSON.stringify(pts)},brush:'b',color:${JSON.stringify(col)},load:0.9,end:'stop'});dry();`;
let fc = 0; const man = { region: REG, zoom: Z, tiers: [] };
const dump = async () => { const n = String(fc++).padStart(3, '0'); await writeFile(`${OUT}/r${n}.png`, encodePng((await p.view({ mode: 'color', region: REG, zoom: Z, maxSide: 1080 })).image)); return n; };
for (const T of TIERS) {
  const tier = { w: T.w, state0: await dump(), heroes: [], chunks: [] };
  const plan = JSON.parse(p.run(planCode(T), { label: 'plan' }).log.trim());
  for (const h of plan) {
    const base = p.run('log(1)').previousCheckpoint; // no-op run just to read the checkpoint count
    const N = h.pts.length; const steps = Math.min(9, Math.max(2, N - 1)); const hero = { pts: h.pts, col: h.col, frames: [], ks: [] };
    for (let j = 1; j <= steps; j++) {
      const k = Math.max(2, Math.round(1 + (N - 1) * j / steps)); const pts = h.pts.length > 1 ? h.pts.slice(0, k) : h.pts;
      p.revert(base + (j > 1 ? 0 : 0) + 1 - 1 + 0); // keep everything up to the no-op run (revert target = base+1)
      const r = p.run(prefixCode(T, pts, h.col)); if (r.status !== 'completed') console.log('hero', r.status);
      hero.frames.push(await dump()); hero.ks.push(k);
    }
    tier.heroes.push(hero);
  }
  for (let r = 0; r < T.R; r++) { const res = p.run(chunkCode(T, r)); if (res.status !== 'completed') console.log('chunk', res.status); tier.chunks.push(await dump()); }
  man.tiers.push(tier); console.log('tier', T.w, 'heroes', tier.heroes.map(h => h.pts.length), 'frames', fc);
}
man.final = await dump(); await writeFile(`${OUT}/manifest.json`, JSON.stringify(man));
console.log('done', fc);
