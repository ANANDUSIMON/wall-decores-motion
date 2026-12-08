#!/usr/bin/env python3
"""Generate lines with DhVaani-0.5 (ZipVoice-based Indic zero-shot TTS) from a reference clip + its transcript."""
import argparse, json, os, sys, time
import numpy as np, soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("--model-dir", required=True)
ap.add_argument("--lines", required=True)
ap.add_argument("--prompt-wav", required=True)
ap.add_argument("--prompt-text", required=True)
ap.add_argument("--out-dir", required=True)
a = ap.parse_args()

sys.path.insert(0, a.model_dir)
import torch
from transformers import AutoModel
t0 = time.time()
model = AutoModel.from_pretrained(a.model_dir, trust_remote_code=True)
print(f"[dhvaani] loaded {time.time()-t0:.1f}s sr={getattr(model,'sampling_rate',None)}", flush=True)
os.makedirs(a.out_dir, exist_ok=True)
lines = json.load(open(a.lines, encoding="utf-8"))
log = {}
for name, meta in lines.items():
    t0 = time.time()
    try:
        out = model.synthesize(text=meta["text"], prompt_wav=a.prompt_wav, prompt_text=a.prompt_text)
        w = out.detach().cpu().numpy() if hasattr(out, "detach") else np.asarray(out)
        w = np.squeeze(w).astype(np.float32)
        sr = int(model.sampling_rate)
        sf.write(os.path.join(a.out_dir, f"{name}.wav"), w, sr)
        log[name] = {"seconds": round(len(w)/sr, 2), "gen_s": round(time.time()-t0, 1)}
        print(f"[dhvaani] {name}: {len(w)/sr:.2f}s audio in {time.time()-t0:.1f}s", flush=True)
    except Exception as e:
        log[name] = {"error": f"{type(e).__name__}: {e}"}
        print(f"[dhvaani] {name}: FAILED {type(e).__name__}: {e}", flush=True)
json.dump(log, open(os.path.join(a.out_dir, "log.json"), "w"), indent=1)
