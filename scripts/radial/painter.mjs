// Repaint a reference image with paintscript: coarse-to-fine, thin strokes that follow the image's own contours.
// usage: node painter.mjs <ref.png> <out dir> <scale 0.5|1> [maxFrames]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { decodePng, encodePng, Painting } from 'paintscript';
const [REF, OUT, SC = '1', MAXF = '90'] = process.argv.slice(2); const S = +SC; await mkdir(OUT, { recursive: true });
const full = decodePng(new Uint8Array(await readFile(REF)));
const W = Math.round(full.width * S), H = Math.round(full.height * S);
const p = await Painting.create({ width: W, height: H, seed: 33, texture: 'fine_weave', surface: 'satin', ground: '#d9a85a',
  reference: { image: full, fit: 'stretch' }, limits: { timeMs: 900_000, strokes: 400_000 } });
// pass table: brush width (px at S=1), grid, error threshold (OKLab), max stroke length, chunks
const PASSES = [
  { w: 24, grid: 22, thr: 0.0, len: 150, R: 6 },
  { w: 12, grid: 11, thr: 0.085, len: 110, R: 8 },
  { w: 6, grid: 6, thr: 0.07, len: 70, R: 14 },
  { w: 3.2, grid: 3.2, thr: 0.06, len: 40, R: 24 },
  { w: 1.8, grid: 2.4, thr: 0.055, len: 24, R: 36 },
].map(q => ({ ...q, w: q.w * S, grid: q.grid * S, len: q.len * S }));
const code = (P, r) => `
const W=canvas.width,H=canvas.height,w=${P.w},grid=${P.grid},thr=${P.thr},maxLen=${P.len},R=${P.R},r=${r};
brush('b',{type:'filbert',width:w,streak:0.2,splay:0.08,stiffness:0.75});
const cols=Math.ceil(W/grid),rows=Math.ceil(H/grid);
const idx=[];for(let i=0;i<cols*rows;i++)if(i%R===r)idx.push(i);
for(let i=idx.length-1;i>0;i--){const j=Math.floor(rand(0,i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t;}
const d=(a,b)=>Math.hypot(a.oklab.l-b.oklab.l,a.oklab.a-b.oklab.a,a.oklab.b-b.oklab.b);
const cl=(v,m)=>Math.max(0,Math.min(m-1,Math.round(v)));
let n=0;
for(const i of idx){
  const cx=(i%cols)*grid,cy=Math.floor(i/cols)*grid;
  let best=0,bx=0,by=0,sum=0,cnt=0;
  for(let a=0;a<3;a++)for(let b=0;b<3;b++){const x=cl(cx+(a+0.5)*grid/3,W),y=cl(cy+(b+0.5)*grid/3,H);const e=d(ref.at(x,y),at(x,y));sum+=e;cnt++;if(e>best){best=e;bx=x;by=y;}}
  if(sum/cnt<=thr&&thr>0)continue;
  // stroke colour: mean of the reference around the seed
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
  stroke({path:pts.length>1?pts:[[bx,by]],brush:'b',color:col,load:0.9,end:'stop'});n++;
}

dry();log(n);`;
const t0 = Date.now(); const frames = []; let total = 0; let fcount = 0;
const dump = async (tag) => { const name = String(fcount++).padStart(3, '0'); await writeFile(`${OUT}/c${name}.png`, encodePng((await p.view({ mode: 'color', maxSide: 1536 })).image)); frames.push({ name, tag, strokes: p.canvas.strokeTotal }); };
await dump('blank');
const nChunks = PASSES.reduce((a, q) => a + q.R, 0); const every = Math.max(1, Math.round(nChunks / (+MAXF - 2)));
let ci = 0;
for (let k = 0; k < PASSES.length; k++) {
  for (let r = 0; r < PASSES[k].R; r++) {
    const res = p.run(code(PASSES[k], r), { label: `p${k}r${r}` });
    if (res.status !== 'completed') { console.log('run', k, r, res.status, JSON.stringify(res).slice(0, 300)); }
    const n = res.logs?.[0]?.text ?? res.logs?.[0] ?? '?'; total += +n || 0; ci++;
    if (ci % every === 0 || (k === PASSES.length - 1 && r === PASSES[k].R - 1)) await dump(`p${k}r${r}`);
  }
  const df = p.diff ? p.diff(null, 16) : null;
  console.log(`pass ${k} w=${PASSES[k].w} done  strokes=${p.canvas.strokeTotal}  t=${((Date.now() - t0) / 1000).toFixed(0)}s  diff=${df ? df.mean.toFixed(4) : '-'}`);
}
await writeFile(`${OUT}/h.f32`, Buffer.from(p.canvas.baseH.buffer.slice(0)));
await writeFile(`${OUT}/manifest.json`, JSON.stringify({ W, H, frames, strokes: p.canvas.strokeTotal }, null, 1));
console.log('frames', frames.length, 'strokes', total);
