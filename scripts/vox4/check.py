"""VOX-04 measured checks on a rendered MP4 (spec §8). Usage: python3 -I scripts/vox4/check.py video.mp4"""
import json, os, subprocess, sys
import cv2
import numpy as np

v = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
L = json.loads(open(os.path.join(ROOT, 'src/vox4/timeline.ts')).read().split('export const V4_LINES = ')[1].split(' as const')[0])

cap = cv2.VideoCapture(v)
fps = cap.get(cv2.CAP_PROP_FPS)
small, gray = [], []
while True:
    ok, f = cap.read()
    if not ok:
        break
    s = cv2.resize(f, (270, 480), interpolation=cv2.INTER_AREA)
    small.append(s)
    gray.append(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY))
n = len(small)
d = [0.0] + [float(np.abs(small[i].astype(np.int16) - small[i - 1].astype(np.int16)).mean()) for i in range(1, n)]
cuts = [i for i in range(1, n) if d[i] > 12]
# merge adjacent detections (a cut is one event)
events = [c for k, c in enumerate(cuts) if k == 0 or c - cuts[k - 1] > 1]
print(f'frames {n} at {fps:.2f} fps = {n / fps:.2f}s')
print(f'hard visual changes (diff>12 at 270x480): {len(events)} = {len(events) / (n / fps) * 60:.1f}/min; avg shot {n / max(1, len(events) + 1) / fps:.2f}s')
print('  under 0.5 s:', sum(1 for a, b in zip([0] + events, events + [n]) if (b - a) / fps < 0.5))

# jitter: phase correlation of the top headline band between consecutive frames while a slam word is held
def band_jitter(f0, f1, y0=180, y1=700):
    sh = []
    for i in range(f0, f1):
        a = np.float32(gray[i][y0:y1]); b = np.float32(gray[i + 1][y0:y1])
        (dx, dy), _ = cv2.phaseCorrelate(a, b)
        sh.append((dx, dy))
    sh = np.array(sh)
    return float(np.std(sh[:, 0])), float(np.std(sh[:, 1]))

fr = lambda s: round(s * fps)
D = {l['id']: l for l in L}
held = {  # windows where a slam word is settled and nothing else in the band should move
    'NOPE.': (fr(D['u02']['s']) + 12, fr(D['u02']['parts'][1]['s']) - 2),
    'ONE TEST.': (fr(D['u04']['s']) + 12, fr(D['u04']['parts'][1]['s']) - 2),
    'EVER.': (fr(D['u15']['parts'][1]['s']) + 12, fr(D['u16']['s']) - 2),
    'END CARD': (fr(D['u18']['parts'][1]['s']) + 30, n - 2),
}
scale = gray[0].shape[1] / 1080
for k, (a, b) in held.items():
    if b - a > 4:
        sx, sy = band_jitter(a, b, int(180 * scale), int(1100 * scale))
        print(f'jitter {k:10s} frames {a}-{b}: std dx {sx:.3f}px dy {sy:.3f}px  {"OK" if max(sx, sy) < 0.1 else "CHECK"}')

# voice start, from the audio
out = subprocess.run(['ffmpeg', '-v', 'info', '-i', v, '-af', 'silencedetect=noise=-40dB:d=0.1', '-f', 'null', '-'], capture_output=True, text=True).stderr
import re
ends = [float(x) for x in re.findall(r'silence_end: (-?[\d.]+(?:e[-+]?\d+)?)', out)]
print('first sound ends silence at', ends[0] if ends else 0.0, 's (target: voice by 0.30 s, impact at 0.0)')
loud = subprocess.run(['ffmpeg', '-nostats', '-i', v, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('loudness:', ' '.join(l.strip() for l in loud.splitlines()[-12:] if 'I:' in l or 'Peak:' in l))
json.dump({'events': events, 'diff': d}, open('/tmp/v4/cuts.json', 'w'))
