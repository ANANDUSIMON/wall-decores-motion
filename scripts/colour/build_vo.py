#!/usr/bin/env python3
"""Lay the Gemini lines (run c1) on a 40 s timeline for ColourStoryML.

- picks the voice (arg) or the livelier of the two by F0 range + speech rate
- measures each line, places them with even gaps, finds the mid-line word onsets
  (after "…", "—", ",", "." or "!") from pauses (silencedetect, -38 dB, 0.10 s)
- masters to 48 kHz stereo, -14 LUFS, true peak -1.5 dB
- writes public/colour-ml/audio/vo_master.wav and src/ColourStoryML/timing.json
usage: build_vo.py [Voice]
"""
import json, re, subprocess, sys, os
import numpy as np, soundfile as sf

RUN = "public/audio/gemini/c1"
LINES = json.load(open("scripts/voiceover/colour-40s-ml-lines.json", encoding="utf-8"))
IDS = [f"v{i}" for i in range(1, 10)]
SPLIT = {"v3": "…", "v4": "—", "v5": ",", "v6": ",", "v7": ",", "v8": ".", "v9": ["!", ","]}

def dur(p): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]))
def speech_span(p):
    a, sr = sf.read(p); a = a if a.ndim == 1 else a.mean(1)
    e = np.convolve(np.abs(a), np.ones(int(sr * 0.01)) / int(sr * 0.01), "same"); thr = 10 ** (-38 / 20)
    idx = np.where(e > thr)[0]; return (idx[0] / sr, idx[-1] / sr) if len(idx) else (0, len(a) / sr)
def pauses(p):
    out = subprocess.run(["ffmpeg", "-i", p, "-af", "silencedetect=n=-38dB:d=0.10", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]; en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    return list(zip(st, en))

def liveliness(v):
    try:
        import parselmouth
    except ImportError:
        return None
    ranges, rates = [], []
    for i in IDS:
        snd = parselmouth.Sound(clip(v, i)); f = snd.to_pitch(pitch_floor=75, pitch_ceiling=600).selected_array["frequency"]; f = f[f > 0]
        if len(f) > 10: ranges.append(12 * np.log2(np.percentile(f, 95) / np.percentile(f, 5)))
        s0, s1 = speech_span(clip(v, i)); rates.append(len(LINES[i]["text"]) / max(0.3, s1 - s0))
    return float(np.mean(ranges)), float(np.mean(rates))

FIX = RUN + "fix"  # lines regenerated after a hung request land here
def clip(v, i):
    p = f"{RUN}/{v}/{i}.wav"
    return p if os.path.exists(p) else f"{FIX}/{v}/{i}.wav"
voices = sorted(d for d in os.listdir(RUN) if os.path.isdir(f"{RUN}/{d}") and all(os.path.exists(clip(d, i)) for i in IDS))
print("complete voices:", voices)
if len(sys.argv) > 1: voice = sys.argv[1]
else:
    scores = {v: liveliness(v) for v in voices}; print("F0 range (st), chars/s:", scores)
    voice = max(voices, key=lambda v: (scores[v][0] / 12 + scores[v][1] / 15) if scores[v] else 0)
print("voice:", voice)

clips = {i: clip(voice, i) for i in IDS}
span = {i: speech_span(clips[i]) for i in IDS}
spoken = {i: span[i][1] - span[i][0] for i in IDS}
START, END_HOLD = 0.35, 3.0
# Scene-aware gaps: lines inside a scene sit close; after each painting lands the room holds.
#        v1→v2 v2→v3 v3→v4 v4→v5 v5→v6 v6→v7 v7→v8 v8→v9
WEIGHT = [0.45, 0.7, 0.5, 1.6, 1.6, 1.6, 1.6, 0.9]
room = 40 - START - END_HOLD - sum(spoken.values())
k = max(0.8, min(1.8, room / sum(WEIGHT)))
gaps = [w * k for w in WEIGHT] + [0]
t, starts = START, {}
for n, i in enumerate(IDS):
    starts[i] = round(t - span[i][0], 3)  # clip placed so its first sound lands on t
    t += spoken[i] + gaps[n]
print("gap scale %.2f, last line ends %.2fs" % (k, t))

T = {i: round(starts[i] + span[i][0], 3) for i in IDS}
def onset_after(i, frac):
    ps = [(s, e) for s, e in pauses(clips[i]) if span[i][0] + 0.2 < s < span[i][1] - 0.2]
    if not ps: return None
    want = span[i][0] + frac * spoken[i]
    s, e = min(ps, key=lambda p: abs((p[0] + p[1]) / 2 - want)); return round(starts[i] + e, 3)
for i, mark in SPLIT.items():
    text = LINES[i]["text"]; marks = mark if isinstance(mark, list) else [mark]
    for k, m in enumerate(marks):
        frac = (text.index(m) + 1) / len(text)
        o = onset_after(i, frac); key = i + "bc"[k]
        T[key] = o if o else round(T[i] + frac * spoken[i], 3)
        print(f"{key}: {T[key]}  ({'pause' if o else 'estimated'})")

ins, fl, lab = [], [], ""
for n, i in enumerate(IDS):
    ms = int(max(0, starts[i]) * 1000); ins += ["-i", clips[i]]
    fl.append(f"[{n}:a]aresample=48000,afade=t=in:d=0.01,areverse,afade=t=in:d=0.04,areverse,adelay={ms}|{ms}[a{n}]"); lab += f"[a{n}]"
os.makedirs("public/colour-ml/audio", exist_ok=True)
fc = ";".join(fl) + f";{lab}amix=inputs={len(IDS)}:normalize=0:duration=longest,highpass=f=70,pan=stereo|c0=c0|c1=c0,loudnorm=I=-14:TP=-1.5:LRA=11:linear=true,aresample=48000,apad=whole_dur=40,atrim=0:40[o]"
subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", fc, "-map", "[o]", "-ac", "2", "-c:a", "pcm_s16le", "public/colour-ml/audio/vo_master.wav"], check=True)
json.dump({"voice": voice, "t": T, "clip_start": starts}, open("src/ColourStoryML/timing.json", "w"), indent=1)
print(json.dumps(T))
