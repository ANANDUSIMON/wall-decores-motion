# voice + CC0 sound effects, placed on the picture's action frames -> public/audio/vox-talk/voice_sfx.wav
import json, re, subprocess, numpy as np
SR=48000; K='.claude/skills/sound-effects/sfx/'
L=json.loads(re.search(r'lines: (\{.*?\}) as Record',open('src/voxtalk/timeline.ts').read(),re.S).group(1))
O=list(L); W=lambda k,i:L[k]['wt'][i]; cut=lambda k:(L[O[O.index(k)-1]]['end']+L[k]['at'])/2-1/30
import glob
def snd(n):
    f=glob.glob(K+f'**/{n}.ogg',recursive=True)[0]
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-f','f32le','-ar',str(SR),'-ac','1','-']),np.float32).astype(float)
C=[(0.02,'fs-447910-plop',.30)]
C+=[(cut(k)-.28,'whoosh',.22) for k in ('n1','n2','h1','b1','l1','n6','n7')]+[(L['n7']['end']+.2-.28,'whoosh',.2)]
C+=[(W('n2',1)+.33,'impact',.34),(W('n2',5),'tick',.3),(W('n2',8),'pop',.2)]
C+=[(W('h1',i)-.03,'kenney-interface-pluck-001',.26) for i in (1,2,4)]
C+=[(W('n3',0),'kenney-digital-powerup1',.10),(W('n3',2),'pop',.22),(W('n3',7),'pop',.18)]
C+=[(cut('b1')+.3,'click',.35),(W('n4',0)+.1,'click',.45),(W('n4',4),'pop',.2)]
C+=[(W('l1',6),'fs-402451-fast-forward',.12),(W('n5',4),'kenney-interface-drop-002',.25)]
C+=[(W('n6',i)-.05,'pop',.2) for i in (0,2,4)]+[(W('n6',6),'fs-349504-triangle-open-04',.22),(W('e3',3)+.1,'fs-258269-mouth-pop',.42),(W('n7',3),'pop',.2)]
v=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i','public/audio/vox-talk/voice.wav','-f','f32le','-ar',str(SR),'-ac','1','-']),np.float32).astype(float).copy()
b=v.copy()
for t,n,g in C:
    x=snd(n)[:int(1.6*SR)]; x=x/max(1e-6,np.abs(x).max())*g; q=min(len(x)//3,int(.08*SR)); x[-q:]*=np.linspace(1,0,q); i=max(0,int(t*SR)); x=x[:len(b)-i]; b[i:i+len(x)]+=x
print(len(C),'cues  peak',round(np.abs(b).max(),2)); b*=min(1,.95/np.abs(b).max())
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(SR),'-ac','1','-i','-','-ac','2','public/audio/vox-talk/voice_sfx.wav'],input=b.tobytes(),check=True)
