import json, sys, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import firwin2, fftconvolve
sys.path.insert(0,'/tmp/ref'); from compare import load, ltas, SR
gdir=sys.argv[1]; out=sys.argv[2]
L=json.load(open('/home/claude/wall-decores-motion/scripts/voiceover/tot-lines.json'))
names=sorted(L)
ref=np.concatenate([load(f'/tmp/ref/{n}.wav') for n in names])
gen=np.concatenate([load(f'{gdir}/{n}.wav') for n in names])
f,Pr=ltas(ref); _,Pg=ltas(gen)
def sm(P):  # 1/3-octave smoothing in dB
    d=10*np.log10(P+1e-14); o=d.copy()
    for i,fc in enumerate(f):
        if fc<60: continue
        m=(f>=fc/2**(1/6))&(f<fc*2**(1/6)); o[i]=np.mean(d[m])
    return o
diff=np.clip(sm(Pr)-sm(Pg),-9,9); diff[f<70]=0; diff[f>16000]=np.clip(diff[f>16000],-9,0)
fr=np.concatenate([[0],f[1:]/ (SR/2)]); fr[-1]=1.0
h=firwin2(2049,fr,10**(diff/20),fs=2)
meter=pyln.Meter(SR); lr=meter.integrated_loudness(ref)
total=int(90.5*SR); track=np.zeros(total)
for n in names:
    w=load(f'{gdir}/{n}.wav'); w=fftconvolve(w,h)[1024:1024+len(w)]
    tgt=load(f'/tmp/ref/{n}.wav')
    # per-line level match to reference line loudness
    try: g=meter.integrated_loudness(tgt)-meter.integrated_loudness(w)
    except Exception: g=0
    w=w*10**(np.clip(g,-12,12)/20)
    # fade edges, center within the original line window
    k=int(0.02*SR); w[:k]*=np.linspace(0,1,k); w[-k:]*=np.linspace(1,0,k)
    start=int((L[n]['at']+(L[n]['dur']-len(w)/SR)/2)*SR); start=max(0,start)
    track[start:start+len(w)]+=w[:total-start]
track=track*10**((lr-meter.integrated_loudness(track))/20)
pk=np.max(np.abs(track)); 
if pk>0.97: track*=0.97/pk
sf.write(out,track,SR); print('ref LUFS %.1f out LUFS %.1f dur %.1f'%(lr,meter.integrated_loudness(track),len(track)/SR))
