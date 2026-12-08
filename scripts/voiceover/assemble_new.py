import json, sys, glob, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import firwin2, fftconvolve
sys.path.insert(0,'/tmp/ref'); from compare import load, ltas, SR
gdir, lines_file, out = sys.argv[1:4]
L=json.load(open(lines_file)); names=sorted(L)
rn=sorted(json.load(open('/home/claude/wall-decores-motion/scripts/voiceover/tot-lines.json')))
ref=np.concatenate([load(f'/tmp/ref/{n}.wav') for n in rn]); gen=np.concatenate([load(f'{gdir}/{n}.wav') for n in names])
f,Pr=ltas(ref); _,Pg=ltas(gen)
def sm(P):
    d=10*np.log10(P+1e-14); o=d.copy()
    for i,fc in enumerate(f):
        if fc<60: continue
        m=(f>=fc/2**(1/6))&(f<fc*2**(1/6)); o[i]=np.mean(d[m])
    return o
diff=np.clip(sm(Pr)-sm(Pg),-9,9); diff[f<70]=0; diff[f>16000]=np.clip(diff[f>16000],-9,0)
fr=f/(SR/2); fr[0]=0; fr[-1]=1
h=firwin2(2049,fr,10**(diff/20),fs=2)
meter=pyln.Meter(SR); target_lufs=meter.integrated_loudness(ref)
end=max(v['at']+v['dur'] for v in L.values())+0.6; track=np.zeros(int(end*SR))
for n in names:
    w=fftconvolve(load(f'{gdir}/{n}.wav'),h)[1024:1024+len(load(f'{gdir}/{n}.wav'))]
    w*=10**(np.clip(target_lufs-meter.integrated_loudness(w),-12,12)/20)
    k=int(0.02*SR); w[:k]*=np.linspace(0,1,k); w[-k:]*=np.linspace(1,0,k)
    s=max(0,int((L[n]['at']+(L[n]['dur']-len(w)/SR)/2)*SR)); track[s:s+len(w)]+=w[:len(track)-s]
track*=10**((target_lufs-meter.integrated_loudness(track))/20); pk=np.abs(track).max()
if pk>0.97: track*=0.97/pk
sf.write(out,track,SR); print('LUFS %.1f dur %.1fs'%(meter.integrated_loudness(track),len(track)/SR))
