# Voice pipeline (default for ALL voiceover requests)

Always run on GitHub Actions in `ANANDUSIMON/wall-decores-motion`. Never load TTS models in a chat sandbox (huggingface.co is blocked there; the runner can reach it). No Colab / PC.

## Make a voice in any voice (English) — `luxtts-voice.yml`
```
gh api repos/ANANDUSIMON/wall-decores-motion/actions/workflows/luxtts-voice.yml/dispatches -f ref=main \
  -f "inputs[voice]=NAME" -f "inputs[ref_audio]=<repo path or https URL of 5-12 s clean speech>" \
  -f "inputs[ref_start]=0" -f "inputs[ref_end]=12" \
  -f $'inputs[text]=Line one.\nLine two.' -f "inputs[run_tag]=v1"
```
- Reuse a saved voice: omit `ref_audio` (uses `voices/NAME/prompt.wav`). Saved automatically (`save_voice=true`).
- Timed script: `lines_file` = JSON `{"id":{"text":"..","dur":secs,"at":secs}}` — with `dur`, length is calibrated to fit; without, natural pace (`default_speed` 0.8).
- Output: `public/audio/voices/NAME/<run_tag>/V/<id>.wav` + manifest. Pull with `git pull` or GitHub raw URL.
- To upload a new reference: commit the clip to the repo (e.g. `voices/NAME/source.mp3`) then pass that path.

## Other workflows
- `clone-voice-luxtts.yml` — reel-voice ToT variants with exact durations
- `dhvaani-clone.yml` / `test-dhvaani.yml` — Malayalam (needs HF_TOKEN secret)
- `gemini-tts.yml` — Gemini TTS (needs GEMINI_API_KEY)

LuxTTS is English only. Existing outputs: check `public/audio/` first (sofa reel VO: `public/audio/luxtts-clone/sofa2/`).
