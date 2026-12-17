// VOX-04 knife-stroke bake: paintscript 0.3.0 (Apache-2.0). Writes color PNG + raw float height per frame.
import { writeFile, mkdir } from 'node:fs/promises';
import { encodePng, Painting } from 'paintscript';
const OUT = process.argv[2]; await mkdir(OUT, { recursive: true });
const N = 1080;
const p = await Painting.create({ width: N, height: N, seed: 11, texture: 'coarse_weave', surface: 'satin', ground: '#2a1f1a' });
const setup = `
palette('rust', mix(['#c8582a',3],['#f0d2a0',1])); palette('deep', mix(['#8a2f1a',3],['#c8582a',1]));
palette('cream', mix(['#f3e6cc',4],['#c8a870',1])); palette('gold', mix(['#c8a870',3],['#f3e6cc',1]));
brush('k', {type:'knife', width: 180, reservoir: 10});`;
p.run(setup + 'log(1)', { label: 'setup' });
const cols = ['deep','rust','gold','cream','rust','deep','cream','gold','rust'];
// deterministic control points
let s = 7; const rnd = (a,b)=>{ s=(s*16807)%2147483647; return a+(b-a)*(s/2147483647); };
const strokes = cols.map((c,i)=>{ const y=135+i*93+rnd(-15,15);
  const ctrl=[[45,y,0.95],[390,y-45+rnd(-22,22),0.8],[720,y+rnd(-30,30),0.6],[1050,y-30,0.4]];
  // dense Catmull-Rom so a prefix of it is a partial drag of the same stroke
  const pts=[]; const P=[ctrl[0],...ctrl,ctrl[3]];
  for(let k=1;k<4;k++) for(let t=0;t<1;t+=1/6){ const q=[0,1,2].map(j=>{const p0=P[k-1][j],p1=P[k][j],p2=P[k+1][j],p3=P[k+2][j];
    return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);}); pts.push(q.map(v=>+v.toFixed(2))); }
  pts.push(ctrl[3]); return { c, pts }; });
const code = (st, frac=1) => { const n=Math.max(2,Math.round(st.pts.length*frac));
  return `stroke({path:${JSON.stringify(st.pts.slice(0,n))}, brush:'k', color:'${st.c}', load:1, end:'stop'});`; };
let idx = 0; const manifest = [];
const dump = async (tag) => {
  const name = String(idx++).padStart(2,'0');
  await writeFile(`${OUT}/c${name}.png`, encodePng((await p.view({ mode: 'color' })).image));
  await writeFile(`${OUT}/h${name}.f32`, Buffer.from(p.canvas.V.buffer.slice(0)));
  manifest.push({ name, tag });
};
// stroke 1 dragged in 14 steps
for (let k = 1; k <= 14; k++) { p.revert(1); const r = p.run(code(strokes[0], k/14)); if (r.status!=='completed') throw new Error(r.status); await dump(`s1-${k}`); }
// strokes 2..9 land one by one
for (let i = 1; i < 9; i++) { const r = p.run(code(strokes[i])); if (r.status!=='completed') throw new Error(r.status); await dump(`s${i+1}`); }
await writeFile(`${OUT}/manifest.json`, JSON.stringify({ size: N, frames: manifest, paintscript: '0.3.0', seed: 11 }, null, 1));
console.log('frames', manifest.length);
