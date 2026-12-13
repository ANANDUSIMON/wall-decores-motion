#!/usr/bin/env python3
"""Assemble the Vox explainer voiceover on a fixed pause grid and write the measured timeline.

usage (VOX-01, defaults): python3 scripts/voiceover/assemble_vox.py public/audio/voices/reel/vox1/V
usage (VOX-02): python3 scripts/voiceover/assemble_vox.py public/audio/voices/reel/vox3/V \
    --lines public/audio/vox-scale/lines-vox3.json --out-dir public/audio/vox-scale \
    --timeline src/vox2/timeline.ts --const VOX2_TIMELINE \
    --lead 0.2 --gap 0.35 --tail 3.0 --gap-after l02=0.6,l06=0.6,l09=0.6,l13=1.2,l15=0.6
In the --gap-after mode lines play in id order; each listed line is followed by its own gap instead of --gap.
writes public/audio/vox-explainer/vo-vox1.wav (voice only), vo-vox1-mix.wav (voice + soft pad bed),
and src/vox/timeline.ts (measured line starts/ends, beat cuts, total length).

Pause grid (spec §3A): lead-in 0.8s · between sentences 0.5s · between beats 0.9s · tail 4.0s.
Beat cuts land in the middle of each beat gap. Only numpy + ffmpeg are needed.
"""
import argparse, json, os, subprocess, sys
import numpy as np

SR = 48000
LEAD, GAP, BEAT_GAP, TAIL = 0.8, 0.5, 0.9, 4.0
BEATS = {'hook': ['l01', 'l02', 'l03', 'l04', 'l05', 'l06'], 'read': ['l07', 'l08', 'l09', 'l10', 'l11'],
         'choose': ['l12', 'l13', 'l14', 'l15', 'l16', 'l17'], 'match': ['l18', 'l19', 'l20', 'l21'], 'close': ['l22', 'l23']}
ORDER = ['hook', 'read', 'choose', 'match', 'close']


def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def trim(x, thr_db=-42):
    w = int(0.01 * SR)
    n = len(x) // w
    rms = 20 * np.log10(np.sqrt((x[: n * w].reshape(n, w) ** 2).mean(1)) + 1e-9)
    on = np.where(rms > thr_db)[0]
    a, b = max(0, on[0] - 2) * w, min(len(x), (on[-1] + 3) * w)
    y = x[a:b].copy()
    f = int(0.008 * SR)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def pad_bed(n):
    """Soft warm pad (own synthesis): Dmaj9-ish, slow swell, gently low-passed by averaging."""
    t = np.arange(n) / SR
    out = np.zeros(n, np.float32)
    for f, a in [(73.42, 0.5), (146.83, 0.35), (220.0, 0.25), (277.18, 0.18), (329.63, 0.14)]:
        for det in (-0.6, 0.6):
            out += a * np.sin(2 * np.pi * (f + det) * t + f).astype(np.float32)
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * t / 8.43)
    env = np.minimum(1, t / 3.0) * np.minimum(1, (t[-1] - t) / 3.0)
    out *= (lfo * env).astype(np.float32)
    return out / np.abs(out).max()


def main(src, a):
    lines = json.load(open(a.lines))
    tl, chunks, cuts = [], [], {}
    if a.gap_after is not None:
        extra = dict(kv.split('=') for kv in a.gap_after.split(',') if kv)
        t = a.lead
        for lid in sorted(lines):
            y = trim(load(os.path.join(src, f'{lid}.wav')))
            tl.append({'id': lid, 'text': lines[lid]['text'], 'start': round(t, 3), 'end': round(t + len(y) / SR, 3)})
            chunks.append((t, y))
            t += len(y) / SR + float(extra.get(lid, a.gap))
    else:
        t = LEAD
        for bi, beat in enumerate(ORDER):
            if bi:
                cuts[beat] = round(t - GAP + BEAT_GAP / 2, 3)  # middle of the beat gap
                t += BEAT_GAP - GAP
            for lid in BEATS[beat]:
                y = trim(load(os.path.join(src, f'{lid}.wav')))
                tl.append({'id': lid, 'beat': beat, 'text': lines[lid]['text'], 'start': round(t, 3), 'end': round(t + len(y) / SR, 3)})
                chunks.append((t, y))
                t += len(y) / SR + GAP
    last = tl[-1]['end']
    end = round(last + (a.tail if a.tail is not None else TAIL), 3)
    n = int(end * SR)
    voice = np.zeros(n, np.float32)
    for s, y in chunks:
        i = int(s * SR)
        voice[i:i + len(y)] += y
    os.makedirs(a.out_dir, exist_ok=True)
    tag = os.path.basename(os.path.dirname(src.rstrip('/')))
    vpath = f'{a.out_dir}/vo-{tag}.wav'
    mpath = f'{a.out_dir}/vo-{tag}-mix.wav'
    # voice: loudness-normalise to -16 LUFS, true peak -1.5
    tmp = '/tmp/_voice.f32'
    voice.tofile(tmp)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', tmp,
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7', '-ar', str(SR), vpath], check=True)
    v = load(vpath)[:n]
    v = np.pad(v, (0, n - len(v)))
    # bed ducked under speech: ~-22 dB below voice while talking, rises a little in gaps and the tail
    bed = pad_bed(n) * 0.05
    talk = np.zeros(n, np.float32)
    for s, y in chunks:
        talk[int(s * SR):int(s * SR) + len(y)] = 1
    k = int(0.25 * SR)
    talk = np.convolve(talk, np.ones(k) / k, mode='same')
    bed *= (1 - 0.55 * talk).astype(np.float32)
    mix = v + bed
    mix /= max(1.0, np.abs(mix).max() / 0.89)
    mix.astype(np.float32).tofile(tmp)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', tmp, '-ac', '2', mpath], check=True)

    out = {'source': f'measured ({tag})', 'audio': mpath.replace('public/', ''), 'lines': tl, 'cuts': cuts, 'lastWordEnd': last, 'end': end}
    with open(a.timeline, 'w') as f:
        f.write('// GENERATED by scripts/voiceover/assemble_vox.py from measured LuxTTS line lengths.\n')
        f.write(f'export const {a.const} = ' + json.dumps(out, indent=1, ensure_ascii=False) + ' as const;\n')
    print(json.dumps({'end': end, 'cuts': cuts, 'lastWordEnd': last}))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--lines', default='public/audio/vox-explainer/lines.json')
    ap.add_argument('--out-dir', default='public/audio/vox-explainer')
    ap.add_argument('--timeline', default='src/vox/timeline.ts')
    ap.add_argument('--const', default='VOX_TIMELINE')
    ap.add_argument('--lead', type=float, default=LEAD)
    ap.add_argument('--gap', type=float, default=GAP)
    ap.add_argument('--tail', type=float, default=None)
    ap.add_argument('--gap-after', default=None)
    a = ap.parse_args()
    main(a.src, a)
