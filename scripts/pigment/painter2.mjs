// Colour-layer repaint: one pigment at a time (big areas first, accents last), then a thin-brush finishing pass.
// usage: node painter2.mjs <ref.png> <pal.json> <out dir>
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { decodePng, encodePng, Painting } from 'paintscript';
const [REF, PAL, OUT] = process.argv.slice(2); await mkdir(OUT, { recursive: true });
const full = decodePng(new Uint8Array(await readFile(REF)));
const pal = JSON.parse(await readFile(PAL, 'utf8')); // painting order, largest area first, accents last
const W = 1024, H = 1536;
const p = await Painting.create({ width: W, height: H, seed: 51, texture: 'fine_weave', surface: 'satin', ground: '#efe6d2',
  reference: { image: full, fit: 'stretch' }, limits: { timeMs: 900_000, strokes: 400_000 } });
const code = (o) => `
const W=canvas.width,H=canvas.height,w=${o.w},grid=${o.grid},thr=${o.thr},maxLen=${o.len},R=${o.R},r=${o.r},L=${o.L};
const PAL=${JSON.stringify(pal)};
brush('b',{type:'filbert',width:w,streak:${o.streak},splay:0.06,stiffness:0.8});
const cl=(v,m)=>Math.max(0,Math.min(m-1,Math.round(v)));
const cluster=(c)=>{let bi=0,bd=9;for(let i=0;i<PAL.length;i++){const q=PAL[i];const d=(c.rgb.r-q[0])**2+(c.rgb.g-q[1])**2+(c.rgb.b-q[2])**2;if(d<bd){bd=d;bi=i;}}return bi;};
const d=(a,b)=>Math.hypot(a.oklab.l-b.oklab.l,a.oklab.a-b.oklab.a,a.oklab.b-b.oklab.b);
const cols=Math.ceil(W/grid),rows=Math.ceil(H/grid);
const idx=[];for(let i=0;i<cols*rows;i++)if(i%R===r)idx.push(i);
for(let i=idx.length-1;i>0;i--){const j=Math.floor(rand(0,i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t;}
let n=0;
for(const i of idx){
  const cx=(i%cols)*grid,cy=Math.floor(i/cols)*grid;
  let best=0,bx=-1,by=0,sum=0,cnt=0;
  for(let a=0;a<3;a++)for(let b=0;b<3;b++){const x=cl(cx+(a+0.5)*grid/3,W),y=cl(cy+(b+0.5)*grid/3,H);const rc=ref.at(x,y);if(L>=0&&cluster(rc)!==L)continue;const e=d(rc,at(x,y));sum+=e;cnt++;if(e>best){best=e;bx=x;by=y;}}
  if(bx<0||cnt===0)continue; if(best<=thr)continue;
  let R_=0,G=0,B=0,m=0;
  for(const [ox,oy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const c=ref.at(cl(bx+ox*w*0.3,W),cl(by+oy*w*0.3,H));R_+=c.rgb.r;G+=c.rgb.g;B+=c.rgb.b;m++;}
  const col={r:R_/m,g:G/m,b:B/m};
  const e0=ref.edge(bx,by);let a0=e0?e0.angle:0;
  let dx=Math.cos(a0),dy=Math.sin(a0);if(rand(0,1)<0.5){dx=-dx;dy=-dy;}
  const pts=[[bx,by]];let x=bx,y=by;const step=Math.max(1.4,w*0.7);
  for(let s=0;s<Math.ceil(maxLen/step);s++){
    const e=ref.edge(cl(x,W),cl(y,H));
    if(e&&e.strength>0.003){let ex=Math.cos(e.angle),ey=Math.sin(e.angle);if(ex*dx+ey*dy<0){ex=-ex;ey=-ey;}dx=dx*0.5+ex*0.5;dy=dy*0.5+ey*0.5;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;}
    x+=dx*step;y+=dy*step;if(x<0||y<0||x>=W||y>=H)break;
    const rc=ref.at(cl(x,W),cl(y,H));
    if(L>=0){if(cluster(rc)!==L)break;}else if(Math.hypot(rc.rgb.r-col.r,rc.rgb.g-col.g,rc.rgb.b-col.b)>0.24)break;
    pts.push([x,y]);
  }
  stroke({path:pts.length>1?pts:[[bx,by]],brush:'b',color:col,load:0.92,end:'stop'});n++;
}
dry();log(n);`;
const frames = []; let fc = 0; const t0 = Date.now();
const dump = async (tag, layer) => { const name = String(fc++).padStart(3, '0'); await writeFile(`${OUT}/c${name}.png`, encodePng((await p.view({ mode: 'color', maxSide: 1536 })).image)); frames.push({ name, tag, layer, strokes: p.canvas.strokeTotal }); };
await dump('blank', -1);
const run = async (o, tag, layer, dumpIt) => { const res = p.run(code(o), { label: tag }); if (res.status !== 'completed') console.log('run', tag, res.status, JSON.stringify(res).slice(0, 300)); if (dumpIt) await dump(tag, layer); };
for (let L = 0; L < pal.length; L++) {
  const R1 = L === 0 ? 5 : 4;
  for (let r = 0; r < R1; r++) await run({ w: 22, grid: 18, thr: 0.03, len: 140, R: R1, r, L, streak: 0.25 }, `L${L}fill${r}`, L, true);
  for (let r = 0; r < 2; r++) await run({ w: 7.5, grid: 6, thr: 0.04, len: 60, R: 2, r, L, streak: 0.2 }, `L${L}edge${r}`, L, r === 1);
  console.log(`layer ${L} done strokes=${p.canvas.strokeTotal} t=${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
for (let r = 0; r < 10; r++) await run({ w: 2.2, grid: 2.8, thr: 0.05, len: 24, R: 10, r, L: -1, streak: 0.2 }, `fin${r}`, pal.length, r % 2 === 1);
await writeFile(`${OUT}/h.f32`, Buffer.from(p.canvas.baseH.buffer.slice(0)));
await writeFile(`${OUT}/manifest.json`, JSON.stringify({ W, H, frames, strokes: p.canvas.strokeTotal, pal }, null, 1));
console.log('frames', frames.length, 'strokes', p.canvas.strokeTotal, 'diff', p.diff(null, 16).mean);
