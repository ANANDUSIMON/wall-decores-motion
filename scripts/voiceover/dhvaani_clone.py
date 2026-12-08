#!/usr/bin/env python3
"""DhVaani voice-clone tuning: re-say reference chunks with a prompt taken from other chunks, length-matched to the
original chunk, across several (guidance, t_shift, steps) settings, so output can be scored against the real audio."""
import argparse, json, os, sys, time, math
import numpy as np, soundfile as sf, torch

ap = argparse.ArgumentParser()
ap.add_argument("--model-dir", default="/tmp/dhvaani")
ap.add_argument("--ref", required=True)            # 24 kHz mono full reference
ap.add_argument("--chunks", required=True)         # [{start,end,text}]
ap.add_argument("--variants", required=True)       # JSON list
ap.add_argument("--tests", default="0,5,7")        # chunk idx to re-say (ground truth exists)
ap.add_argument("--out-dir", required=True)
ap.add_argument("--all-lines", action="store_true")
ap.add_argument("--lines", default=None)
ap.add_argument("--line-ids", default=None)
ap.add_argument("--threads", type=int, default=4)
a = ap.parse_args()
torch.set_num_threads(a.threads)
torch.set_grad_enabled(False)  # wrapper used inference_mode; without it autograd graphs blow RAM
sys.path.insert(0, a.model_dir)
from dhvaani import DhVaani
import zipvoice.bin.infer_zipvoice as iz

tts = DhVaani(model_dir=a.model_dir, device="cpu"); SR = tts.sampling_rate
ref, sr = sf.read(a.ref); assert sr == SR, sr
ch = json.load(open(a.chunks, encoding="utf-8"))
variants = json.loads(a.variants)
tests = list(range(len(ch))) if a.all_lines else [int(x) for x in a.tests.split(",")]
HOP = 256

def clip(i): c = ch[i]; return ref[int(c["start"]*SR):int(c["end"]*SR)].astype(np.float32)

def prep_prompt(idxs, path):
    wavs = []
    for i in idxs: wavs += [clip(i), np.zeros(int(0.15*SR), np.float32)]
    w = np.concatenate(wavs[:-1]); sf.write(path, w, SR)
    return " ".join(ch[i]["text"] for i in idxs)

def prompt_frames(path):
    w = iz.load_prompt_wav(path, sampling_rate=SR)
    w = iz.remove_silence(w, SR, only_edge=False, trail_sil=200)
    w, _ = iz.rms_norm(w, 0.1)
    return tts.feature_extractor.extract(w, sampling_rate=SR).shape[0]

def ntok(text):
    return len(tts.tokenizer.texts_to_tokens([iz.add_punctuation(text)])[0])

def gen(text, ppath, ptext, v, speed, out):
    tt = dict(num_step=v.get("steps", 16), guidance_scale=v.get("guidance", 1.0), speed=speed)
    torch.manual_seed(v.get("seed", 666))
    iz.generate_sentence(save_path=out, prompt_text=ptext, prompt_wav=ppath, text=text, model=tts.model, vocoder=tts.vocoder,
        tokenizer=tts.tokenizer, feature_extractor=tts.feature_extractor, device=tts.device, t_shift=v.get("t_shift", 0.5),
        sampling_rate=SR, **tt)
    w, _ = sf.read(out); return w

log = []
for v in variants:
    vdir = os.path.join(a.out_dir, v["name"]); os.makedirs(vdir, exist_ok=True)
    ppath = f"/tmp/prompt_{v['name']}.wav"; ptext = prep_prompt(v["prompt"], ppath)
    Pf, Pt = prompt_frames(ppath), ntok(ptext)
    print(f"[v] {v['name']} prompt chunks {v['prompt']} frames {Pf} tokens {Pt}", flush=True)
    jobs = [(i, ch[i]["text"], ch[i]["end"] - ch[i]["start"], f"c{i:02d}") for i in tests if i not in v["prompt"]]
    if a.lines:
        L = json.load(open(a.lines, encoding="utf-8")); ids = a.line_ids.split(",") if a.line_ids else list(L)
        jobs = [(k, L[k]["text"], L[k]["dur"], k) for k in ids]
    for i, text, target, fname in jobs:
        t0 = time.time()
        Tt = ntok(text)
        tgt_frames = (target - 0.1) * SR / HOP
        speed = float(np.clip(Pf / Pt * Tt / tgt_frames, 0.5, 1.8))
        out = os.path.join(vdir, f"{fname}.wav"); w = gen(text, ppath, ptext, v, speed, out)
        dur = len(w) / SR
        if abs(dur - target) / target > 0.08:
            speed = float(np.clip(speed * dur / (target - 0.05), 0.5, 1.8)); w = gen(text, ppath, ptext, v, speed, out); dur = len(w) / SR
        print(f"[v] {v['name']} {fname}: target {target:.2f}s got {dur:.2f}s speed {speed:.3f} ({time.time()-t0:.0f}s)", flush=True)
        log.append(dict(variant=v["name"], chunk=i, target=round(target, 2), got=round(dur, 2), speed=round(speed, 3)))
json.dump(log, open(os.path.join(a.out_dir, "log.json"), "w"), indent=1)
