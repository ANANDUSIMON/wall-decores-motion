#!/usr/bin/env python3
"""
luxtts_generate.py — zero-shot voice clone test with LuxTTS (ZipVoice-based).

Clones whatever reference voice clip you point it at and reads a bank of
scripts through it. Unlike Kokoro (fixed named voices), LuxTTS has no preset
voices — the reference clip IS the voice.

Runs on CPU on GitHub's hosted runners (no GPU there); LuxTTS is documented
as near-realtime on CPU, so a batch of short VO lines is fine, just not the
150x-realtime speed it gets on a GPU.

Usage:
    python3 scripts/voiceover/luxtts_generate.py \
        --ref public/audio/vo.mp3 \
        --scripts scripts/voiceover/wall-decores-scripts.json \
        --out-dir out/luxtts-test \
        --speed 0.97
"""
import argparse
import json
import os
import sys
import time


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True, help="Reference voice clip (wav/mp3, 3-10s)")
    ap.add_argument("--scripts", required=True, help="JSON file of {name: text}")
    ap.add_argument("--out-dir", default="out/luxtts-test")
    ap.add_argument("--device", default="cpu", choices=["cpu", "cuda", "mps"])
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--num-steps", type=int, default=4)
    ap.add_argument("--t-shift", type=float, default=0.9)
    ap.add_argument("--speed", type=float, default=0.97)
    ap.add_argument("--rms", type=float, default=0.01)
    ap.add_argument("--prompt-duration", type=float, default=5)
    ap.add_argument("--return-smooth", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)

    print(f"[luxtts] loading model on {args.device} ...", flush=True)
    from zipvoice.luxvoice import LuxTTS
    import soundfile as sf

    kwargs = {"device": args.device}
    if args.device == "cpu":
        kwargs["threads"] = args.threads
    t0 = time.time()
    lux_tts = LuxTTS("YatharthS/LuxTTS", **kwargs)
    print(f"[luxtts] model loaded in {time.time() - t0:.1f}s", flush=True)

    print(f"[luxtts] encoding reference: {args.ref}", flush=True)
    t0 = time.time()
    encoded_prompt = lux_tts.encode_prompt(
        args.ref, duration=args.prompt_duration, rms=args.rms
    )
    print(f"[luxtts] reference encoded in {time.time() - t0:.1f}s", flush=True)

    with open(args.scripts, "r", encoding="utf-8") as f:
        scripts = json.load(f)

    print(f"[luxtts] generating {len(scripts)} scripts ...", flush=True)
    manifest = []
    for name, text in scripts.items():
        t0 = time.time()
        wav = lux_tts.generate_speech(
            text,
            encoded_prompt,
            num_steps=args.num_steps,
            t_shift=args.t_shift,
            speed=args.speed,
            return_smooth=args.return_smooth,
        ).numpy().squeeze()
        elapsed = time.time() - t0

        out_path = os.path.join(args.out_dir, f"{name}.wav")
        sf.write(out_path, wav, 48000)
        dur = len(wav) / 48000
        rtf = elapsed / dur if dur else float("inf")
        print(f"[luxtts] {name}: {dur:.1f}s audio in {elapsed:.1f}s "
              f"(RTF {rtf:.2f}x) -> {out_path}", flush=True)
        manifest.append({"name": name, "duration_s": round(dur, 2),
                          "gen_time_s": round(elapsed, 2), "path": out_path})

    with open(os.path.join(args.out_dir, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)

    print(f"[luxtts] done. {len(manifest)} files in {args.out_dir}/", flush=True)


if __name__ == "__main__":
    sys.exit(main())
