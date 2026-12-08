#!/usr/bin/env python3
"""
luxtts_clone.py — clone a reference voice with LuxTTS and re-say a set of
lines whose ORIGINAL recordings exist, calibrating each line's speed so the
cloned line matches the original line's duration (pace/rhythm match), then
writing one folder of WAVs per reference-prompt variant.

Calibration: LuxTTS duration scales ~1/speed, so one cheap pass at speed 1.0
(few steps) gives the natural duration d0; speed = d0 / target_duration. The
final pass runs at full quality, and is re-corrected once if it landed off.
"""
import argparse, json, os, sys, time
import numpy as np


def trim_silence(w, sr, top_db=40, pad_s=0.03):
    frame = int(sr * 0.01)
    n = len(w) // frame
    if n < 3:
        return w
    rms = np.sqrt(np.mean(w[: n * frame].reshape(n, frame) ** 2, axis=1)) + 1e-9
    keep = np.where(rms > rms.max() * 10 ** (-top_db / 20))[0]
    if len(keep) == 0:
        return w
    a = max(0, keep[0] * frame - int(pad_s * sr))
    b = min(len(w), (keep[-1] + 1) * frame + int(pad_s * sr))
    return w[a:b]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lines", required=True, help="JSON {name: {text, dur, ...}}")
    ap.add_argument("--variant", action="append", required=True,
                    help="name=path_to_prompt_wav (repeatable)")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--num-steps", type=int, default=8)
    ap.add_argument("--calib-steps", type=int, default=3)
    ap.add_argument("--t-shift", type=float, default=0.9)
    ap.add_argument("--prompt-duration", type=float, default=12)
    ap.add_argument("--rms", type=float, default=0.01)
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--tol", type=float, default=0.04)
    a = ap.parse_args()

    from zipvoice.luxvoice import LuxTTS
    import soundfile as sf

    lines = json.load(open(a.lines, encoding="utf-8"))
    t0 = time.time()
    tts = LuxTTS("YatharthS/LuxTTS", device="cpu", threads=a.threads)
    print(f"[clone] model loaded {time.time()-t0:.1f}s", flush=True)

    def gen(text, prompt, speed, steps):
        w = tts.generate_speech(text, prompt, num_steps=steps, t_shift=a.t_shift,
                                speed=float(speed), return_smooth=False).numpy().squeeze()
        return trim_silence(w, 48000)

    for spec in a.variant:
        vname, vpath = spec.split("=", 1)
        out = os.path.join(a.out_dir, vname)
        os.makedirs(out, exist_ok=True)
        t0 = time.time()
        prompt = tts.encode_prompt(vpath, duration=a.prompt_duration, rms=a.rms)
        print(f"[clone] variant {vname}: prompt {vpath} encoded {time.time()-t0:.1f}s", flush=True)
        manifest = []
        for name, meta in lines.items():
            target = float(meta["dur"])
            t0 = time.time()
            d0 = len(gen(meta["text"], prompt, 1.0, a.calib_steps)) / 48000
            speed = float(np.clip(d0 / target, 0.6, 1.6))
            w = gen(meta["text"], prompt, speed, a.num_steps)
            d1 = len(w) / 48000
            if abs(d1 - target) / target > a.tol:
                speed = float(np.clip(speed * d1 / target, 0.6, 1.6))
                w = gen(meta["text"], prompt, speed, a.num_steps)
                d1 = len(w) / 48000
            sf.write(os.path.join(out, f"{name}.wav"), w, 48000)
            print(f"[clone] {vname}/{name}: target {target:.2f}s natural {d0:.2f}s "
                  f"speed {speed:.3f} -> {d1:.2f}s ({time.time()-t0:.0f}s)", flush=True)
            manifest.append({"name": name, "target_s": target, "natural_s": round(d0, 3),
                             "speed": round(speed, 4), "final_s": round(d1, 3)})
        json.dump(manifest, open(os.path.join(out, "manifest.json"), "w"), indent=1)
    print("[clone] done", flush=True)


if __name__ == "__main__":
    sys.exit(main())
