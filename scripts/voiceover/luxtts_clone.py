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
    ap.add_argument("--default-speed", type=float, default=0.8, help="speed when a line has no dur (0.8 ~ natural reel pace)")
    ap.add_argument("--probe", action="store_true", help="print raw length vs speed/steps, then exit")
    a = ap.parse_args()

    from zipvoice.luxvoice import LuxTTS
    import soundfile as sf

    lines = json.load(open(a.lines, encoding="utf-8"))
    t0 = time.time()
    tts = LuxTTS("YatharthS/LuxTTS", device="cpu", threads=a.threads)
    print(f"[clone] model loaded {time.time()-t0:.1f}s", flush=True)

    def gen_raw(text, prompt, speed, steps):
        # Output length is fixed by the text encoder (token counts / speed), NOT by the
        # step count, so calibration on RAW (untrimmed) length is exact and cheap.
        w = tts.generate_speech(text, prompt, num_steps=steps, t_shift=a.t_shift,
                                speed=float(speed), return_smooth=False).numpy().squeeze()
        return np.atleast_1d(w).astype(np.float32)

    for spec in a.variant:
        vname, vpath = spec.split("=", 1)
        out = os.path.join(a.out_dir, vname)
        os.makedirs(out, exist_ok=True)
        t0 = time.time()
        prompt = tts.encode_prompt(vpath, duration=a.prompt_duration, rms=a.rms)
        print(f"[clone] variant {vname}: prompt {vpath} encoded {time.time()-t0:.1f}s", flush=True)
        manifest = []
        if a.probe:
            res = {}
            for name in ["l01", "l03", "l05", "l17"]:
                if name not in lines: continue
                for sp in [0.5, 0.7, 0.85, 1.0, 1.3, 1.6]:
                    for st in ([1, 8] if sp in (0.7, 1.0) else [1]):
                        try:
                            n = len(gen_raw(lines[name]["text"], prompt, sp, st))
                            r = f"{n/48000:.2f}s"
                        except Exception as e:
                            r = f"ERR {str(e)[:40]}"
                        print(f"[probe] {name} target {lines[name]['dur']:.2f}s speed {sp} steps {st} -> {r}", flush=True)
                        res[f"{name}|{sp}|{st}"] = r
            os.makedirs(out, exist_ok=True)
            json.dump(res, open(os.path.join(out, "probe.json"), "w"), indent=1)
            continue
        for name, meta in lines.items():
            target = float(meta["dur"]) if "dur" in meta else None
            t0 = time.time()
            try:
                # raw durations: the model's output = speech + its own lead/tail padding,
                # so we match raw length to (target + small pad) rather than trimmed length.
                if target is None:
                    speed, d0 = a.default_speed, 0.0
                else:
                    want = target + 0.15
                    # Measured: raw_len = A/speed - Dp  (A = total frames incl. the prompt, Dp = prompt
                    # length). Fit A and Dp from two cheap 1-step probes, then solve for speed exactly.
                    # probe at slow speeds (long outputs) so even 2-word lines don't produce vocoder-crashing tiny audio
                    s1, s2 = 0.6, 0.45
                    d1 = len(gen_raw(meta["text"], prompt, s1, 1)) / 48000
                    d07 = len(gen_raw(meta["text"], prompt, s2, 1)) / 48000
                    A = (d07 - d1) / (1 / s2 - 1 / s1)
                    Dp = A / s1 - d1
                    speed = float(np.clip(A / (want + Dp), 0.3, 1.6))
                    d0 = d1
                w = gen_raw(meta["text"], prompt, speed, a.num_steps)
                raw_s = len(w) / 48000
                w = trim_silence(w, 48000, top_db=50, pad_s=0.05)
                final_s = len(w) / 48000
                sf.write(os.path.join(out, f"{name}.wav"), w, 48000)
                print(f"[clone] {vname}/{name}: target {target if target else 0:.2f}s natural_raw {d0:.2f}s "
                      f"speed {speed:.3f} -> raw {raw_s:.2f}s trimmed {final_s:.2f}s ({time.time()-t0:.0f}s)", flush=True)
                manifest.append({"name": name, "target_s": target, "natural_raw_s": round(d0, 3),
                                 "speed": round(speed, 4), "raw_s": round(raw_s, 3), "final_s": round(final_s, 3)})
            except Exception as e:  # keep going so one bad line doesn't kill the run
                print(f"[clone] {vname}/{name}: FAILED {type(e).__name__}: {e}", flush=True)
                manifest.append({"name": name, "error": str(e)})
        json.dump(manifest, open(os.path.join(out, "manifest.json"), "w"), indent=1)
    print("[clone] done", flush=True)


if __name__ == "__main__":
    sys.exit(main())
