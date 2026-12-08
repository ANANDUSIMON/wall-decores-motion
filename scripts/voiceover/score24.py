import sys, json, glob, os, numpy as np, soundfile as sf, parselmouth, pyloudnorm as pyln
from scipy.signal import welch
root=sys.argv[1]; SR=24000
ref,_=sf.read('public/audio/refs/mal-ref-full.wav'); ch=json.load(open('scripts/voiceover/ml-ref-chunks.json'))
def f0(d):
    p=parselmouth.Sound(d,SR).to_pitch(time_step=0.01,pitch_floor=75,pitch_ceiling=500); f=p.selected_array['frequency'].copy(); f[f==0]=np.nan; return f
def contour(d,n=100):
    f=f0(d); v=~np.isnan(f)
    if v.sum()<5: return None
    st=12*np.log2(f/np.nanmedian(f)); x=np.arange(len(f)); st=np.interp(x,x[v],st[v]); return np.interp(np.linspace(0,len(st)-1,n),x,st)
BANDS=[(100,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,11500)]
def bands(d):
    f,P=welch(d,SR,nperseg=4096); b=np.array([10*np.log10(P[(f>=a)&(f<c)].sum()+1e-14) for a,c in BANDS]); return b-b.max()
def lufs(d):
    try: return pyln.Meter(SR).integrated_loudness(d)
    except Exception: return float('nan')
rows={}
for p in sorted(glob.glob(f'{root}/V*/c*.wav')):
    v=p.split('/')[-2]; i=int(os.path.basename(p)[1:3]); g,_=sf.read(p); r=ref[int(ch[i]['start']*SR):int(ch[i]['end']*SR)]
    c1,c2=contour(r),contour(g); corr=float(np.corrcoef(c1,c2)[0,1]); rmse=float(np.sqrt(np.mean((c1-c2)**2)))
    fr,fg=f0(r),f0(g); bd=float(np.mean(np.abs(bands(r)-bands(g))))
    rows.setdefault(v,[]).append(dict(i=i,dur=(len(r)/SR,len(g)/SR),med=(np.nanmedian(fr),np.nanmedian(fg)),
      rng=(12*np.log2(np.nanpercentile(fr,95)/np.nanpercentile(fr,5)),12*np.log2(np.nanpercentile(fg,95)/np.nanpercentile(fg,5))),corr=corr,rmse=rmse,band=bd,lufs=(lufs(r),lufs(g))))
for v,rs in rows.items():
    print(f"== {v}")
    for x in rs: print(f"  c{x['i']} dur {x['dur'][0]:.2f}/{x['dur'][1]:.2f} medF0 {x['med'][0]:.0f}/{x['med'][1]:.0f} range {x['rng'][0]:.1f}/{x['rng'][1]:.1f} contour r={x['corr']:.2f} rmse={x['rmse']:.1f}st bandErr={x['band']:.1f}dB LUFS {x['lufs'][0]:.1f}/{x['lufs'][1]:.1f}")
    print(f"  MEAN r={np.mean([x['corr'] for x in rs]):.2f} rmse={np.mean([x['rmse'] for x in rs]):.1f} bandErr={np.mean([x['band'] for x in rs]):.1f} medF0 diff={np.mean([x['med'][1]-x['med'][0] for x in rs]):.0f}Hz range diff={np.mean([x['rng'][1]-x['rng'][0] for x in rs]):.1f}st")
