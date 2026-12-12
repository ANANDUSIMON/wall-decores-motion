#!/usr/bin/env python3
"""Gemini TTS (google-genai Interactions API) -> one WAV (24 kHz mono) per line, per voice.
Shape follows the official speech-generation docs: input user_input/text with a speech_metadata style annotation,
generation_config.speech_config=[{"voice": NAME}], response_format audio, interaction.output_audio.data (base64 WAV)."""
import argparse, base64, json, os, sys, time
from google import genai

ap = argparse.ArgumentParser()
ap.add_argument("--lines"); ap.add_argument("--voices", default="Kore")
ap.add_argument("--model", default="gemini-3.8-flash-tts")
ap.add_argument("--style", default="")
ap.add_argument("--out-dir"); ap.add_argument("--list-voices", action="store_true")
a = ap.parse_args()
key = "".join((os.environ.get("GEMINI_API_KEY") or "").split())
if not key: sys.exit("GEMINI_API_KEY missing")
# 90 s per request: a few calls never return (seen on runs g1, g2, c1), which held the job to its timeout.
client = genai.Client(api_key=key, http_options={"api_version": "v1beta", "timeout": 90_000})

if a.list_voices:
    try:
        r = client.voices.list()
        for v in (r.voices or []): print(getattr(v, "id", None), getattr(v, "display_name", None), getattr(v, "type", None))
    except Exception as e: print("voices.list failed:", type(e).__name__, str(e)[:300])
    sys.exit(0)

def synth(text, voice):
    content = {"type": "text", "text": text}
    if a.style: content["annotations"] = [{"type": "speech_metadata", "style": a.style}]
    kw = dict(model=a.model, input=[{"type": "user_input", "content": [content]}],
              response_format={"type": "audio"}, generation_config={"speech_config": [{"voice": voice}]})
    try: it = client.interactions.create(**kw)
    except Exception as e:
        if a.style and "annotation" in str(e).lower():  # fall back: no style annotation
            content.pop("annotations"); it = client.interactions.create(**kw)
        else: raise
    return base64.b64decode(it.output_audio.data)

from concurrent.futures import ThreadPoolExecutor, as_completed
L = json.load(open(a.lines, encoding="utf-8")); os.makedirs(a.out_dir, exist_ok=True); log = {}
def job(voice, k, meta):
    vd = os.path.join(a.out_dir, voice); os.makedirs(vd, exist_ok=True); t0 = time.time()
    err = None
    for attempt in range(3):  # retry a timed-out / failed call
        try:
            wav = synth(meta["text"], voice); open(os.path.join(vd, f"{k}.wav"), "wb").write(wav)
            return f"{voice}/{k}", {"bytes": len(wav), "s": round(time.time() - t0, 1), "attempts": attempt + 1}
        except Exception as e:
            err = f"{type(e).__name__}: {str(e)[:300]}"; print(f"[gemini] {voice}/{k} attempt {attempt + 1} failed: {err}", flush=True); time.sleep(3)
    return f"{voice}/{k}", {"error": err}
with ThreadPoolExecutor(max_workers=8) as ex:
    futs = [ex.submit(job, v, k, m) for v in a.voices.split(",") for k, m in L.items()]
    for f in as_completed(futs):
        key_, res = f.result(); log[key_] = res; print(f"[gemini] {key_} {res}", flush=True)
json.dump(log, open(os.path.join(a.out_dir, "log.json"), "w"), indent=1)
sys.stdout.flush(); sys.stderr.flush()
# The genai client can leave a non-daemon thread alive, which kept past runs
# hanging until the 45 min job timeout after every file was already written.
os._exit(0)
