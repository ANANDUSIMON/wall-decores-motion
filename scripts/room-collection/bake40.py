"""Bake RoomCollection geometry + assets for the Remotion composition (rendered in GitHub Actions).

Python only solves the 3D: per-frame homographies for every layer, the 3D frame faces, the canvas
quad and the on-wall dimension callouts. Remotion does all the pixels in CI.
"""
import json, os, numpy as np, cv2
from PIL import Image
import make40 as M
import render as R
from scene import load_painting, light_painting

OUT_PUB = "/home/claude/wdm/public/room-collection"
OUT_SRC = "/home/claude/wdm/src/RoomCollection"
os.makedirs(OUT_PUB, exist_ok=True); os.makedirs(OUT_SRC, exist_ok=True)
UP = "/mnt/user-data/uploads/instagram post/renjith monocoque/"
ART = {
    "A": ("Rhythm of earth_ botanical dancer-4.png", "Rhythm of Earth"),
    "B": ("Kerala radial color field-1.png", "Kerala Radial"),
    "C": ("Amber-umber angular arc collage-5.png", "Amber Arc"),
    "D": ("Jade vortex with curving ribbons-1.png", "Jade Vortex"),
    "E": ("The Inner Garden-2.png", "The Inner Garden"),
}
TEXN = 1000
D2 = np.diag([2.0, 2.0, 1.0])   # 1x asset px -> 2x calibration px


def g(x): return float("%.7g" % x)
def Hl(H): H = H / H[2, 2]; return [g(v) for v in H.ravel()]
def pts(P): return [[round(float(x), 2), round(float(y), 2)] for x, y in P]
def rgb(c): c = np.clip(np.asarray(c) * 255, 0, 255).astype(int); return f"rgb({c[0]},{c[1]},{c[2]})"


# ---------------------------------------------------------------- assets
for n, V in M.views.items():
    plate = cv2.resize(V["plate"], (941, 1672), interpolation=cv2.INTER_AREA)
    Image.fromarray((np.clip(plate, 0, 1) * 255).astype(np.uint8)).save(f"{OUT_PUB}/{n}_plate.jpg", quality=93)
    if V["hasfg"]:
        fg = cv2.resize(V["fg"], (941, 1672), interpolation=cv2.INTER_AREA)
        Image.fromarray((np.clip(fg, 0, 1) * 255).astype(np.uint8), "RGBA").save(f"{OUT_PUB}/{n}_fg.png")
light = {"A": "L1", "C": "L1", "D": "L1", "E": "L1", "B": "B2"}
for k, (fn, _) in ART.items():
    tex = light_painting(load_painting(UP + fn), M.views[light[k]]["wall_lin"])
    tex = cv2.resize(tex, (TEXN, TEXN), interpolation=cv2.INTER_AREA)
    Image.fromarray((np.clip(tex, 0, 1) * 255).astype(np.uint8)).save(f"{OUT_PUB}/art_{k}.jpg", quality=94)
    # un-lit original for the end card
    Image.open(UP + fn).convert("RGB").resize((800, 800), Image.LANCZOS).save(f"{OUT_PUB}/art_{k}_flat.jpg", quality=93)
dims_meta = {}
for name, D in (("L", M.DIMS_L), ("B", M.DIMS_B)):
    meta = {"Wt": D["_geo"]["Wt"], "Ht": D["_geo"]["Ht"], **{k: D["_geo"][k] for k in ("xl", "xr", "yt", "yb")}, "layers": []}
    for k, a in D.items():
        if k.startswith("_"): continue
        al = a[:, :, 3:]
        rgbv = np.where(al > 1e-4, a[:, :, :3] / np.maximum(al, 1e-4), 0)
        Image.fromarray((np.clip(np.dstack([rgbv, al]), 0, 1) * 255).astype(np.uint8), "RGBA").save(f"{OUT_PUB}/dims_{name}_{k}.png")
        meta["layers"].append(k)
    dims_meta[name] = meta


# ---------------------------------------------------------------- per-frame geometry
def frame_geo(V, T, S):
    cam, fr = V["cam"], V["fr"]
    Kp = lambda X: R.tf(S, cam.proj(X - T))
    ow, of, inf = fr["outer_wall"], fr["outer_front"], fr["inner_front"]
    polys = []
    for s in [(ow[0], ow[1], of[1], of[0]), (ow[1], ow[2], of[2], of[1]), (ow[2], ow[3], of[3], of[2]), (ow[3], ow[0], of[0], of[3])]:
        s = np.array(s); nrm = np.cross(s[1] - s[0], s[3] - s[0])
        cen = s.mean(0); outward = cen - (ow.mean(0) + of.mean(0)) / 2
        if nrm @ outward < 0: nrm = -nrm
        if nrm @ (T - cen) > 0:
            col, _ = R.shade_face(cam, s, R.WALNUT_SIDE)
            polys.append([pts(Kp(s)), rgb(col)])
    outer, inner = Kp(of), Kp(inf)
    polys.append([pts(outer), rgb(R.WALNUT * 1.05)])
    polys.append([pts([outer[0], outer[1], inner[1], inner[0]]), rgb(R.WALNUT * 1.35)])
    polys.append([pts([outer[3], outer[2], inner[2], inner[3]]), rgb(R.WALNUT * 0.7)])
    polys.append([pts(inner), rgb(R.GAPC)])
    cq = Kp(fr["canvas"]).astype(np.float32)
    Hc = cv2.getPerspectiveTransform(np.float32([[0, 0], [TEXN, 0], [TEXN, TEXN], [0, TEXN]]), cq)
    oq = Kp(of)
    return polys, Hl(Hc), [round(float(oq[:, 0].mean()), 1), round(float(oq[:2, 1].min()), 1)]


def dims_H(V, T, S, D):
    u0, u1, vb, vt = D["_rect"]; Wt, Ht = D["_geo"]["Wt"], D["_geo"]["Ht"]; cam = V["cam"]
    c3 = np.array([cam.wall_pt(u0, vt, 0.004), cam.wall_pt(u1, vt, 0.004), cam.wall_pt(u1, vb, 0.004), cam.wall_pt(u0, vb, 0.004)])
    q = R.tf(S, cam.proj(c3 - T)).astype(np.float32)
    return Hl(cv2.getPerspectiveTransform(np.float32([[0, 0], [Wt, 0], [Wt, Ht], [0, Ht]]), q))


frames = []
for f in range(M.EC0):
    for i, (n, a, b) in enumerate(M.SEG):
        if a <= f < b: break
    q = (f - a) / (b - a); p = M.ease(q) * 0.92 + 0.08 * q; tl = (f - a) / M.FPS
    fr = {"seg": n, "t": round(tl, 4)}
    if n in ("L1", "L2", "L3", "SIZE", "SWAP"):
        vn = "L1" if n in ("SIZE", "SWAP") else n
        V = M.views[vn]; T = M.MOVES[n](p); z, tg = M.FIT[n]; S = M.S_for(V, T, z, tg)
    elif n == "MAC":
        vn = "L1"; V = M.views[vn]; T = M.MOVES["MAC"](p); S = M.S_MAC
        fr["band"] = round(float(-0.25 + 1.6 * M.ease((q - 0.05) / 0.85)), 4)
    else:
        vn = n; V = M.views[vn]; T = M.Z3
        z1, dr = {"B2": (1.16, 0), "B1": (1.10, 140), "B3": (1.06, -120)}[n]
        S = M.lobby_S(n, p, z1, dr)
    fr["view"] = vn
    fr["plate"] = Hl(S @ V["cam"].H_plane(0.0, T) @ D2)
    if V["hasfg"]: fr["fg"] = Hl(S @ V["cam"].H_plane(M.FG_D, T) @ D2)
    fr["polys"], fr["canvas"], fr["top"] = frame_geo(V, T, S)
    if n == "SIZE": fr["dims"] = ["L", dims_H(V, T, S, M.DIMS_L), round(tl - 0.35, 4)]
    if n == "B3": fr["dims"] = ["B", dims_H(V, T, S, M.DIMS_B), round(tl - 0.3, 4)]
    WH = M.WH
    if i > 0 and f < a + WH: fr["whip"] = [round(1 - (f - a + 1) / (WH + 1), 4), M.DIRS[M.SEG[i - 1][0]]]
    if i < len(M.SEG) - 1 and f >= b - WH: fr["whip"] = [round((f - (b - WH) + 1) / (WH + 1), 4), M.DIRS[n]]
    frames.append(fr)

# end-card background: the front living-room still
V = M.views["L1"]; z, tg = M.FIT["L1"]
endH = Hl(M.S_for(V, M.Z3, z, tg) @ V["cam"].H_plane(0.0, M.Z3) @ D2)

geo = {"fps": M.FPS, "frames_total": M.NF, "end_start": M.EC0, "texn": TEXN,
       "art": {k: v[1] for k, v in ART.items()}, "sizes": {"A": "150 × 150 cm", "B": "180 × 180 cm"},
       "swap": [["A", 0.0], ["C", 0.45], ["D", 1.55], ["E", 2.65]], "swap_dur": 0.55,
       "dims": dims_meta, "end_plate": endH, "frames": frames}
json.dump(geo, open(f"{OUT_SRC}/geometry.json", "w"), separators=(",", ":"))
print("frames", len(frames), "json KB", os.path.getsize(f"{OUT_SRC}/geometry.json") // 1024)
