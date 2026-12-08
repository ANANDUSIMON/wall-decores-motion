#!/usr/bin/env python3
"""Generate lines with Gemini TTS (Google AI Studio API key). Output: 24 kHz mono WAV per line."""
import argparse, base64, json, os, sys, time, urllib.request, urllib.error
ap = argparse.ArgumentParser()
ap.add_argument("--lines", required=True); ap.add_argument("--voice", default="Kore")
ap.add_argument("--model", default="gemini-3.8-flash-tts"); ap.add_argument("--style", default="")
ap.add_argument("--out-dir", required=True); a = ap.parse_args()
key = "".join(os.environ.get("GEMINI_API_KEY", "").split())
if not key: sys.exit("GEMINI_API_KEY secret missing")
os.makedirs(a.out_dir, exist_ok=True); lines = json.load(open(a.lines, encoding="utf-8")); log = {}
for name, meta in lines.items():
    part = {"text": meta["text"]}
    style = meta.get("style", a.style)
    if style: part["speech_metadata"] = {"style": style}
    body = {"contents": [{"role": "user", "parts": [part]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": a.voice}}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{a.model}:generateContent",
        data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
    t0 = time.time()
    try:
        r = json.load(urllib.request.urlopen(req, timeout=180))
        data = base64.b64decode(r["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
        open(os.path.join(a.out_dir, f"{name}.wav"), "wb").write(data)
        log[name] = {"bytes": len(data), "s": round(time.time() - t0, 1)}; print(name, log[name], flush=True)
    except urllib.error.HTTPError as e:
        log[name] = {"error": f"{e.code} {e.read().decode()[:300]}"}; print(name, log[name], flush=True)
    except Exception as e:
        log[name] = {"error": str(e)[:300]}; print(name, log[name], flush=True)
json.dump(log, open(os.path.join(a.out_dir, "log.json"), "w"), indent=1)
