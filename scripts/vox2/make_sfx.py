"""Synthesise the VOX-02 sound-effect set (own synthesis, no samples): writes public/audio/vox-scale/sfx/*.wav"""
import numpy as np, wave, os
SR = 48000
OUT = 'public/audio/vox-scale/sfx'
rng = np.random.default_rng(3)

def save(name, x, peak=0.8):
    x = np.asarray(x, np.float32)
    x = x / (np.abs(x).max() + 1e-9) * peak
    st = np.stack([x, x], 1)
    with wave.open(f'{OUT}/{name}.wav', 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())

def t(d): return np.arange(int(d * SR)) / SR
def env(d, a=0.002, r=0.05):
    tt = t(d); return np.minimum(1, tt / a) * np.exp(-tt / r)
def noise(d): return rng.standard_normal(int(d * SR))
def lp(x, k):
    k = max(1, int(k)); return np.convolve(x, np.ones(k) / k, 'same')
def hp(x, k): return x - lp(x, k)

# tick: small wooden click
d = 0.06; tt = t(d)
save('tick', (np.sin(2*np.pi*2400*tt) * env(d, 0.0005, 0.008) + hp(noise(d), 6) * env(d, 0.0003, 0.004) * 0.5), 0.6)
# snap: bracket landing, slightly lower and fuller
d = 0.09; tt = t(d)
save('snap', np.sin(2*np.pi*1500*tt) * env(d, 0.0005, 0.015) + np.sin(2*np.pi*700*tt) * env(d, 0.001, 0.02) * 0.6 + hp(noise(d), 4) * env(d, 0.0002, 0.003) * 0.4, 0.6)
# laser: soft sine hum with slight shimmer
d = 0.45; tt = t(d)
x = np.sin(2*np.pi*880*tt) * (1 + 0.2*np.sin(2*np.pi*30*tt)) + 0.3*np.sin(2*np.pi*1760*tt)
save('laser', x * np.minimum(1, tt/0.03) * np.minimum(1, (d-tt)/0.12), 0.35)
# zip: ruler / tape whizz, filtered noise with rising ratchet
d = 0.5; tt = t(d)
rat = (np.sin(2*np.pi*(60 + 120*tt/d)*tt) > 0.6).astype(float)
x = hp(noise(d), 3) * (0.4 + 0.6*rat) * np.minimum(1, tt/0.02) * np.minimum(1, (d-tt)/0.08)
save('zip', lp(x, 2), 0.5)
# swish: brush on canvas (band noise swell)
d = 0.7; tt = t(d)
x = lp(hp(noise(d), 40), 3) * np.sin(np.pi*tt/d)**1.5
save('swish', x, 0.5)
# whoosh / reverse
d = 0.8; tt = t(d)
x = lp(noise(d), 18) * np.sin(np.pi*tt/d)**2
save('whoosh', x, 0.55); save('whoosh-rev', x[::-1] * np.linspace(0.6, 1, len(x)), 0.5)
# thud: soft low mismatch
d = 0.5; tt = t(d)
save('thud', np.sin(2*np.pi*(90 - 30*tt)*tt) * env(d, 0.004, 0.12) + lp(noise(d), 60) * env(d, 0.002, 0.05) * 0.5, 0.7)
# chime: warm confirm (two partials)
d = 1.4; tt = t(d)
x = sum(a*np.sin(2*np.pi*f*tt) * np.exp(-tt/dc) for f, a, dc in [(880, 1, 0.5), (1318.5, 0.6, 0.35), (1760, 0.25, 0.25), (2637, 0.1, 0.15)])
save('chime', x * np.minimum(1, tt/0.004), 0.45)
# clack: shutter-ish cut accent
d = 0.12; tt = t(d)
save('clack', hp(noise(d), 3) * env(d, 0.0002, 0.006) + hp(noise(d), 8) * np.exp(-((tt-0.045)/0.004)**2) * 0.8, 0.55)
# paper thump
d = 0.35; tt = t(d)
save('thump', lp(noise(d), 25) * env(d, 0.001, 0.05) + np.sin(2*np.pi*120*tt) * env(d, 0.002, 0.07), 0.7)
# scrape: palette knife (grainy band noise, slow)
d = 2.0; tt = t(d)
grain = (rng.random(int(d*SR)) < 0.004).astype(float)
x = lp(hp(noise(d), 12), 2) * 0.5 + lp(grain, 3) * 2
save('scrape', x * np.sin(np.pi*tt/d)**0.8, 0.35)
# pull: tape measure pull + click at end
d = 0.75; tt = t(d)
x = hp(noise(d), 4) * (0.5 + 0.5*(np.sin(2*np.pi*90*tt) > 0.3)) * np.minimum(1, tt/0.01) * (tt < 0.62)
x[int(0.63*SR):int(0.63*SR)+int(0.05*SR)] += (np.sin(2*np.pi*1900*t(0.05)) * env(0.05, 0.0003, 0.008)) * 3
save('pull', x, 0.55)
# whoomp: soft low opener
d = 0.9; tt = t(d)
save('whoomp', np.sin(2*np.pi*(55 + 25*np.exp(-tt/0.1))*tt) * np.minimum(1, tt/0.01) * np.exp(-tt/0.35) + lp(noise(d), 80) * env(d, 0.01, 0.15) * 0.4, 0.7)
print(sorted(os.listdir(OUT)))
