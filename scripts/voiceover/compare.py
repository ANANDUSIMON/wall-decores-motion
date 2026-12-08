import json, os, sys, glob
import numpy as np, soundfile as sf, parselmouth, pyloudnorm as pyln
from scipy.signal import firwin2, fftconvolve, welch

REF='/tmp/ref'; SR=48000
def load(p):
    d,sr=sf.read(p); d=d.mean(1) if d.ndim>1 else d
    assert sr==SR, (p,sr); return d
def f0(d):
    snd=parselmouth.Sound(d,SR); p=snd.to_pitch(time_step=0.01,pitch_floor=75,pitch_ceiling=400)
    f=p.selected_array['frequency'].copy(); f[f==0]=np.nan; return f
def contour(d,n=100):
    f=f0(d); v=~np.isnan(f)
    if v.sum()<5: return None
    st=12*np.log2(f/np.nanmedian(f)); x=np.arange(len(f))
    st=np.interp(x,x[v],st[v]); return np.interp(np.linspace(0,len(st)-1,n),x,st)
def ltas(d):
    f,P=welch(d,SR,nperseg=8192); return f,P
BANDS=[100*2**(i/3) for i in range(0,25)]  # 100Hz..~25k ; use <=16k
def band_db(d):
    f,P=ltas(d); out=[]
    for lo,hi in zip(BANDS[:-1],BANDS[1:]):
        if hi>16000: break
        m=(f>=lo)&(f<hi); out.append(10*np.log10(P[m].sum()+1e-14))
    return np.array(out)
def metrics(ref,gen):
    c1,c2=contour(ref),contour(gen)
    corr=float(np.corrcoef(c1,c2)[0,1]) if c1 is not None and c2 is not None else float('nan')
    rmse=float(np.sqrt(np.mean((c1-c2)**2))) if c1 is not None and c2 is not None else float('nan')
    r,g=f0(ref),f0(gen)
    return dict(dur_ref=len(ref)/SR,dur_gen=len(gen)/SR,
        medF0_ref=float(np.nanmedian(r)),medF0_gen=float(np.nanmedian(g)),
        rng_ref=float(12*np.log2(np.nanpercentile(r,95)/np.nanpercentile(r,5))),
        rng_gen=float(12*np.log2(np.nanpercentile(g,95)/np.nanpercentile(g,5))),
        contour_corr=corr,contour_rmse_st=rmse)
if __name__=='__main__':
    gdir=sys.argv[1]
    names=sorted(os.path.basename(p)[:-4] for p in glob.glob(gdir+'/l*.wav'))
    rows=[]
    for n in names:
        m=metrics(load(f'{REF}/{n}.wav'),load(f'{gdir}/{n}.wav')); m['name']=n; rows.append(m)
        print(f"{n} dur {m['dur_ref']:.2f}/{m['dur_gen']:.2f}  medF0 {m['medF0_ref']:.0f}/{m['medF0_gen']:.0f}  range {m['rng_ref']:.1f}/{m['rng_gen']:.1f}  contour r={m['contour_corr']:.2f} rmse={m['contour_rmse_st']:.1f}st")
    print("MEAN contour r=%.3f rmse=%.2f | medF0 gen-ref %.1f Hz | range gen-ref %.1f st"%(
        np.nanmean([r['contour_corr'] for r in rows]),np.nanmean([r['contour_rmse_st'] for r in rows]),
        np.mean([r['medF0_gen']-r['medF0_ref'] for r in rows]),np.mean([r['rng_gen']-r['rng_ref'] for r in rows])))
