import sys, json, os, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import firwin2, fftconvolve, welch
SR=24000; A,B,out=sys.argv[1],sys.argv[2],sys.argv[3]
ref,_=sf.read('public/audio/refs/mal-ref-full.wav'); ch=json.load(open('scripts/voiceover/ml-ref-chunks.json'))
def get(i):
    p=f'{B}/c{i:02d}.wav' if i==3 else f'{A}/c{i:02d}.wav'; return sf.read(p)[0]
gens=[get(i) for i in range(len(ch))]
refs=[ref[int(c['start']*SR):int(c['end']*SR)] for c in ch]
if os.environ.get('PITCH')=='1':
    import parselmouth, subprocess
    def med(d):
        f=parselmouth.Sound(d,SR).to_pitch(time_step=0.01,pitch_floor=75,pitch_ceiling=500).selected_array['frequency']; return float(np.median(f[f>0]))
    for i,(g,r) in enumerate(zip(gens,refs)):
        ratio=float(np.clip(med(r)/med(g),0.92,1.2)); sf.write('/tmp/_g.wav',g.astype(np.float32),SR)
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/_g.wav','-af',f'rubberband=pitch={ratio:.4f}:formant=preserved:pitchq=quality','/tmp/_g2.wav'],check=True)
        gens[i]=sf.read('/tmp/_g2.wav')[0]; print(f'chunk {i}: pitch x{ratio:.3f}')
f,Pr=welch(np.concatenate(refs),SR,nperseg=4096); _,Pg=welch(np.concatenate(gens),SR,nperseg=4096)
def sm(P):
    d=10*np.log10(P+1e-14); o=d.copy()
    for k,fc in enumerate(f):
        if fc<80: continue
        m=(f>=fc/2**(1/6))&(f<fc*2**(1/6)); o[k]=np.mean(d[m])
    return o
diff=np.clip(sm(Pr)-sm(Pg),-8,8); diff[f<70]=0
fr=f/(SR/2); fr[0]=0; fr[-1]=1; h=firwin2(1025,fr,10**(diff/20),fs=2)
m=pyln.Meter(SR); end=ch[-1]['end']; track=np.zeros(int(end*SR)+SR//2)
for i,(c,g,r) in enumerate(zip(ch,gens,refs)):
    w=fftconvolve(g,h)[512:512+len(g)]
    try: gain=m.integrated_loudness(r)-m.integrated_loudness(w)
    except Exception: gain=0
    w=w*10**(np.clip(gain,-14,14)/20); k=int(0.015*SR); w[:k]*=np.linspace(0,1,k); w[-k:]*=np.linspace(1,0,k)
    s=max(0,int((c['start']+((c['end']-c['start'])-len(w)/SR)/2)*SR)); track[s:s+len(w)]+=w[:len(track)-s]
tgt=m.integrated_loudness(ref); track*=10**((tgt-m.integrated_loudness(track))/20); pk=np.abs(track).max()
if pk>0.97: track*=0.97/pk
sf.write(out,track,SR); print('ref %.1f LUFS, out %.1f LUFS, %.1fs'%(tgt,m.integrated_loudness(track),len(track)/SR))
