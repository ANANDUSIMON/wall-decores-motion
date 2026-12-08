import sys, json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln, parselmouth
from scipy.signal import firwin2, fftconvolve, welch
SR=24000; out=sys.argv[1]
L=json.load(open('scripts/voiceover/room-40s-ml-lines.json')); names=sorted(L)
ref,_=sf.read('public/audio/refs/mal-ref-full.wav')
def path(n): return f'public/audio/dhvaani/room_{"a" if n in ("s00","s01","s02","s03") else "b"}/V3/{n}.wav'
gens=[sf.read(path(n))[0] for n in names]
def med(d):
    f=parselmouth.Sound(d,SR).to_pitch(time_step=0.01,pitch_floor=75,pitch_ceiling=500).selected_array['frequency']; return float(np.median(f[f>0]))
TARGET_F0=med(ref)
for i,g in enumerate(gens):
    r=float(np.clip(TARGET_F0/med(g),0.92,1.2)); sf.write('/tmp/_g.wav',g.astype(np.float32),SR)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/_g.wav','-af',f'rubberband=pitch={r:.4f}:formant=preserved:pitchq=quality','/tmp/_g2.wav'],check=True)
    gens[i]=sf.read('/tmp/_g2.wav')[0]; print(names[i],'pitch x%.3f'%r)
f,Pr=welch(ref,SR,nperseg=4096); _,Pg=welch(np.concatenate(gens),SR,nperseg=4096)
def sm(P):
    d=10*np.log10(P+1e-14); o=d.copy()
    for k,fc in enumerate(f):
        if fc<80: continue
        m=(f>=fc/2**(1/6))&(f<fc*2**(1/6)); o[k]=np.mean(d[m])
    return o
diff=np.clip(sm(Pr)-sm(Pg),-8,8); diff[f<70]=0; fr=f/(SR/2); fr[0]=0; fr[-1]=1; h=firwin2(1025,fr,10**(diff/20),fs=2)
m=pyln.Meter(SR); tgt=m.integrated_loudness(ref); end=max(v['at']+v['dur'] for v in L.values())+0.5; track=np.zeros(int(end*SR))
for n,g in zip(names,gens):
    w=fftconvolve(g,h)[512:512+len(g)]; w*=10**((tgt-m.integrated_loudness(w))/20); k=int(0.015*SR); w[:k]*=np.linspace(0,1,k); w[-k:]*=np.linspace(1,0,k)
    s=int((L[n]['at']+max(0,(L[n]['dur']-len(w)/SR)/2))*SR); track[s:s+len(w)]+=w[:len(track)-s]
track*=10**((tgt-m.integrated_loudness(track))/20); pk=np.abs(track).max()
if pk>0.97: track*=0.97/pk
sf.write(out,track,SR); print('LUFS %.1f dur %.1fs'%(m.integrated_loudness(track),len(track)/SR))
