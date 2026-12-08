import sys, json, glob, os, numpy as np, soundfile as sf
from huggingface_hub import snapshot_download
src, out = sys.argv[1], sys.argv[2]
TOK = "".join((os.environ.get("HF_TOKEN") or "").split()) or None
os.environ["HF_TOKEN"] = TOK or ""
if not TOK: os.environ.pop("HF_TOKEN", None)
d, sr = sf.read(src); d = d.mean(1) if d.ndim > 1 else d
# chunk at pauses: >=0.25 s quiet, chunks 3-13 s
fr = int(sr * 0.02); n = len(d)//fr; e = np.sqrt((d[:n*fr].reshape(n, fr)**2).mean(1)); act = e > e.max()*0.03
cuts = []; i = 0
while i < n:
    if not act[i]:
        j = i
        while j < n and not act[j]: j += 1
        if (j-i)*0.02 >= 0.25: cuts.append(((i+j)//2)*0.02)
        i = j
    else: i += 1
chunks = []; start = 0.0
for c in cuts + [len(d)/sr]:
    if c - start >= 3.0 and (c-start) <= 13 or c == len(d)/sr:
        chunks.append((start, c)); start = c
    elif c - start > 13: chunks.append((start, c)); start = c
os.makedirs("/tmp/chunks", exist_ok=True); paths = []
for k, (a, b) in enumerate(chunks):
    p = f"/tmp/chunks/c{k:02d}.wav"; sf.write(p, d[int(a*sr):int(b*sr)], sr); paths.append(p)
print("chunks:", [(round(a, 1), round(b, 1)) for a, b in chunks], flush=True)
repo = None
for cand in ["ARTPARK-IISc/Vaani-FastConformer-Malayalam", "ARTPARK-IISc/vaani-fastconformer-malayalam"]:
    try: repo = snapshot_download(cand, local_dir="/tmp/asr", token=TOK); print("got", cand); break
    except Exception as ex: print("fail", cand, str(ex)[:120])
nemo = glob.glob("/tmp/asr/**/*.nemo", recursive=True); print(os.listdir("/tmp/asr"), nemo, flush=True)
import nemo.collections.asr as nasr
m = nasr.models.ASRModel.restore_from(nemo[0], map_location="cpu")
res = m.transcribe(paths, batch_size=1)
res = [r.text if hasattr(r, "text") else (r[0] if isinstance(r, (list, tuple)) else r) for r in res]
o = [{"start": round(a, 2), "end": round(b, 2), "text": t} for (a, b), t in zip(chunks, res)]
for x in o: print(x, flush=True)
json.dump(o, open(out, "w"), ensure_ascii=False, indent=1)
