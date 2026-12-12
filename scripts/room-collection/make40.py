"""Wall Decores — 40 s silent reel: 5 paintings, orbit parallax, on-wall dimension callouts."""
import subprocess, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import render as R
from render import OW, OH, FPS, ease, eo, whip, blit, grade
from scene import srgb2lin, load_painting, light_painting, relief, SS

NF = 1200
FG_D = 0.9
F = "/home/claude/reel3/fonts/"
SERIF = F + "Cormorant-SemiBold.ttf"; SERIF_I = F + "Cormorant-MediumItalic.ttf"
SANS_SB = F + "Montserrat-SemiBold.ttf"; SANS_M = F + "Montserrat-Medium.ttf"; SANS_L = F + "Montserrat-Light.ttf"
GOLD = (217, 185, 138); GOLDf = np.array(GOLD) / 255
PD = "/home/claude/wdm/public/paintings/"
PAINTS = {
    "A": (PD + "Emerald_rhythm_lotus.png", "Emerald Rhythm"),
    "B": (PD + "Art_Deco_overhead_lotus_bloom.png", "Art Deco Bloom"),
    "C": (PD + "Art_Deco_Lotus_in_Flowing_Ribbons1.png", "Flowing Ribbons"),
    "D": (PD + "Softly_Closed_Lotus_Bloom.png", "Softly Closed Bloom"),
    "E": (PD + "Geometric_Lotus_in_Turquoise_Abstraction1.png", "Turquoise Geometry"),
}

print("building views", flush=True)
views = {n: R.build_view(n) for n in R.VIEWS}
for V in views.values():
    V["mips"] = [(V["plate"], V["fg"], 1.0)]
    p, f, s = V["plate"], V["fg"], 1.0
    for _ in range(2):
        p = cv2.resize(p, (p.shape[1] // 2, p.shape[0] // 2), interpolation=cv2.INTER_AREA)
        f = cv2.resize(f, (f.shape[1] // 2, f.shape[0] // 2), interpolation=cv2.INTER_AREA)
        s *= 0.5; V["mips"].append((p, f, s))
    V["hasfg"] = V["fg"][:, :, 3].max() > 0.05
# swap textures, relit for the front living-room wall
SWAP_TEX = {k: light_painting(load_painting(PAINTS[k][0]), views["L1"]["wall_lin"]) for k in "ACDE"}
print("views ok", flush=True)


# ---------------------------------------------------------------- core renderer
def frame_and_fg(V, T, S, out, Hf, rake, tex):
    cam, fr = V["cam"], V["fr"]
    Kp = lambda X: R.tf(S, cam.proj(X - T))
    ow, of, inf = fr["outer_wall"], fr["outer_front"], fr["inner_front"]
    sides = [(ow[0], ow[1], of[1], of[0]), (ow[1], ow[2], of[2], of[1]), (ow[2], ow[3], of[3], of[2]), (ow[3], ow[0], of[0], of[3])]
    for s in sides:
        s = np.array(s); nrm = np.cross(s[1] - s[0], s[3] - s[0])
        cen = s.mean(0); outward = cen - (ow.mean(0) + of.mean(0)) / 2
        if nrm @ outward < 0: nrm = -nrm
        if nrm @ (T - cen) > 0:
            col, _ = R.shade_face(cam, s, R.WALNUT_SIDE)
            R.poly(out, Kp(s), col)
    R.poly(out, Kp(of), R.WALNUT * 1.05)
    inner = Kp(inf); outer = Kp(of)
    R.poly(out, np.array([outer[0], outer[1], inner[1], inner[0]]), R.WALNUT * 1.35)
    R.poly(out, np.array([outer[3], outer[2], inner[2], inner[3]]), R.WALNUT * 0.7)
    R.poly(out, inner, R.GAPC)
    cq = Kp(fr["canvas"]).astype(np.float32)
    n = tex.shape[0]
    if rake is not None:
        gx, gy = V["relief"]; ang, band = rake
        r = (gx * np.cos(ang) + gy * np.sin(ang)) * 2.2
        xs = np.linspace(0, 1, n)[None, :] + np.linspace(0, 1, n)[:, None] * 0.6
        bm = np.exp(-((xs - band) / 0.16) ** 2)[:, :, None]
        tex = np.clip(tex * (1 + 0.10 * bm) + r[:, :, None] * bm * 0.9 * np.array([1, 0.92, 0.78]), 0, 1)
    sc = np.linalg.norm(cq[1] - cq[0]) / n
    k = n
    if sc < 0.9:
        k = max(64, int(n * sc * 1.25)); tex = cv2.resize(tex, (k, k), interpolation=cv2.INTER_AREA)
    Ht = cv2.getPerspectiveTransform(np.float32([[0, 0], [k, 0], [k, k], [0, k]]), cq)
    warped = cv2.warpPerspective(tex.astype(np.float32), Ht, (OW, OH), flags=cv2.INTER_CUBIC if sc > 1 else cv2.INTER_LINEAR)
    m = np.zeros((OH, OW), np.float32); cv2.fillConvexPoly(m, (cq * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    out = out * (1 - m[:, :, None]) + warped * m[:, :, None]
    if V["hasfg"]:
        fgw = cv2.warpPerspective(V["fg"], Hf, (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        al = fgw[:, :, 3:]
        out = out * (1 - al) + fgw[:, :, :3] * al
    return out


def render(V, T, S, rake=None, tex=None):
    sc = np.sqrt(abs(np.linalg.det(S[:2, :2])))
    best = V["mips"][0]
    for m in V["mips"]:
        if sc / m[2] <= 1.4: best = m
    plate, fg, s = best
    D = np.diag([1 / s, 1 / s, 1.0]); cam = V["cam"]
    Hw = S @ cam.H_plane(0.0, T) @ D
    Hf = S @ cam.H_plane(FG_D, T) @ D
    out = cv2.warpPerspective(plate, Hw, (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return frame_and_fg(dict(V, fg=fg), T, S, out, Hf, rake, V["tex"] if tex is None else tex)


# ---------------------------------------------------------------- orbit framing
def S_for(V, T, z, target):
    """scale z, translate so the painting centre (seen from camera T) lands on `target`: an orbit around the art."""
    c = V["cam"].proj(V["fr"]["outer_wall"].mean(0) - T)[0]
    return np.array([[z, 0, target[0] - z * c[0]], [0, z, target[1] - z * c[1]], [0, 0, 1.0]])


def inside(V, T, S):
    cam = V["cam"]; M = S @ cam.H_plane(0.0, T)
    src = R.tf(np.linalg.inv(M), np.array([[0, 0], [OW, 0], [OW, OH], [0, OH]], float))
    return src[:, 0].min() >= 0 and src[:, 1].min() >= 0 and src[:, 0].max() <= cam.W and src[:, 1].max() <= cam.H


def fit_orbit(V, path, ty, tx=OW / 2):
    """smallest zoom (and highest painting position up to ty) keeping every frame of the orbit inside the photo."""
    Ts = [path(p) for p in np.linspace(0, 1.05, 28)]
    cam = V["cam"]
    z = max(OW / cam.W, OH / cam.H)
    for _ in range(300):
        for oy in np.linspace(ty, OH / 2, 10):
            if all(inside(V, T, S_for(V, T, z, (tx, oy))) for T in Ts):
                return z, (tx, oy)
        z *= 1.012
    raise RuntimeError("no fit")


Z3 = np.zeros(3)
# metres; bigger moves than v1 for a stronger 3D read
MOVES = {
    "L1": lambda p: np.array([0.18 * (p - 0.5), -0.03 * p, 0.70 * p]),
    "L2": lambda p: np.array([0.62 * p, -0.04 * p, 0.25 * p]),
    "L3": lambda p: np.array([-0.62 * p, -0.04 * p, 0.25 * p]),
    "SIZE": lambda p: np.array([-0.34 + 0.68 * p, -0.02, 0.10]),
    "SWAP": lambda p: np.array([0.10 * (p - 0.5), -0.02 * p, 0.35 + 0.25 * p]),
}
Cc = views["L1"]["fr"]["canvas"].mean(0)
MOVES["MAC"] = lambda p: Cc * (0.22 + 0.50 * p) + np.array([0.14 * (p - 0.5), 0, 0])
FIT = {
    "L1": fit_orbit(views["L1"], MOVES["L1"], 650),
    "L2": fit_orbit(views["L2"], MOVES["L2"], 650),
    "L3": fit_orbit(views["L3"], MOVES["L3"], 650),
    "SIZE": fit_orbit(views["L1"], MOVES["SIZE"], 600),
    "SWAP": fit_orbit(views["L1"], MOVES["SWAP"], 640),
}
S_MAC = R.fit_S(views["L1"], [MOVES["MAC"](p) for p in np.linspace(0, 1.05, 28)], 700)
S_LOB = {n: R.fit_S(views[n], [Z3], 640) for n in ["B1", "B2", "B3"]}
print("fit ok", {k: round(v[0], 3) for k, v in FIT.items()}, flush=True)


def lobby_S(n, p, z1, drift):
    V = views[n]; S0 = S_LOB[n]
    c = R.tf(S0, V["cam"].proj(V["fr"]["outer_wall"]).mean(0))[0]
    a = c + np.array([drift * (p - 0.5), 0])
    z = 1 + (z1 - 1) * p
    return np.array([[z, 0, a[0] * (1 - z)], [0, z, a[1] * (1 - z)], [0, 0, 1]]) @ S0


# ---------------------------------------------------------------- on-wall dimension callouts (drawn in wall coordinates)
PXM = 320  # texture px per metre
SUP = 3


def _font(path, px): return ImageFont.truetype(path, px)


def build_dims(V, size_label, gap_label=None):
    cam, fr = V["cam"], V["fr"]
    ho, uc, vc = fr["half_o"], fr["uc"], fr["vc"]
    pad = 0.85
    u0, u1 = uc - ho - pad, uc + ho + pad
    v_top = vc + ho + pad
    v_bot = (0.80 if gap_label else vc - ho - 0.25)
    Wt, Ht = int((u1 - u0) * PXM), int((v_top - v_bot) * PXM)
    X = lambda u: (u - u0) * PXM * SUP
    Y = lambda v: (v_top - v) * PXM * SUP
    lw = int(0.016 * PXM * SUP)
    L = {}
    def layer(): return Image.new("RGBA", (Wt * SUP, Ht * SUP), (0, 0, 0, 0))
    W_ = (255, 255, 255, 255)
    # dashed outline 4 cm outside the frame
    im = layer(); d = ImageDraw.Draw(im); o = 0.045
    xa, xb, ya, yb = X(uc - ho - o), X(uc + ho + o), Y(vc + ho + o), Y(vc - ho - o)
    dash = 0.06 * PXM * SUP
    for (p0, p1) in [((xa, ya), (xb, ya)), ((xb, ya), (xb, yb)), ((xb, yb), (xa, yb)), ((xa, yb), (xa, ya))]:
        L_ = np.hypot(p1[0] - p0[0], p1[1] - p0[1]); n = int(L_ // (dash * 1.6)) + 1
        for i in range(n):
            t0 = i * dash * 1.6 / L_; t1 = min(1, t0 + dash / L_)
            d.line([(p0[0] + (p1[0] - p0[0]) * t0, p0[1] + (p1[1] - p0[1]) * t0),
                    (p0[0] + (p1[0] - p0[0]) * t1, p0[1] + (p1[1] - p0[1]) * t1)], fill=(255, 255, 255, 210), width=max(2, lw * 2 // 3))
    L["outline"] = im
    # horizontal dimension above the frame
    im = layer(); d = ImageDraw.Draw(im)
    yd = Y(vc + ho + 0.24); xl, xr = X(uc - ho), X(uc + ho)
    for x in (xl, xr):
        d.line([(x, Y(vc + ho + 0.06)), (x, Y(vc + ho + 0.32))], fill=W_, width=lw)
    d.line([(xl, yd), (xr, yd)], fill=W_, width=lw)
    ah = 0.07 * PXM * SUP
    d.polygon([(xl, yd), (xl + ah, yd - ah * 0.45), (xl + ah, yd + ah * 0.45)], fill=W_)
    d.polygon([(xr, yd), (xr - ah, yd - ah * 0.45), (xr - ah, yd + ah * 0.45)], fill=W_)
    L["h"] = im
    # vertical dimension right of the frame
    im = layer(); d = ImageDraw.Draw(im)
    xd = X(uc + ho + 0.26); yt, yb2 = Y(vc + ho), Y(vc - ho)
    for y in (yt, yb2):
        d.line([(X(uc + ho + 0.06), y), (X(uc + ho + 0.34), y)], fill=W_, width=lw)
    d.line([(xd, yt), (xd, yb2)], fill=W_, width=lw)
    d.polygon([(xd, yt), (xd - ah * 0.45, yt + ah), (xd + ah * 0.45, yt + ah)], fill=W_)
    d.polygon([(xd, yb2), (xd - ah * 0.45, yb2 - ah), (xd + ah * 0.45, yb2 - ah)], fill=W_)
    L["v"] = im
    if gap_label:
        im = layer(); d = ImageDraw.Draw(im)
        xg = X(uc - ho * 0.55); ya_, yb_ = Y(vc - ho), Y(0.86)
        d.line([(xg, ya_), (xg, yb_)], fill=GOLD + (255,), width=lw)
        for y in (ya_, yb_):
            d.line([(xg - ah * 0.7, y), (xg + ah * 0.7, y)], fill=GOLD + (255,), width=lw)
        L["gap"] = im
    # labels: dark pill, Montserrat
    def label(txt, cx_, cy_, gold=False, anchor="c"):
        im = layer(); d = ImageDraw.Draw(im)
        f = _font(SANS_SB, int(0.115 * PXM * SUP))
        tw = f.getlength(txt); th = 0.115 * PXM * SUP
        px, py = th * 0.75, th * 0.45
        if anchor == "r": cx_ = cx_ - tw / 2 - px - 0.06 * PXM * SUP
        box = (cx_ - tw / 2 - px, cy_ - th / 2 - py, cx_ + tw / 2 + px, cy_ + th / 2 + py * 1.1)
        d.rounded_rectangle(box, radius=(box[3] - box[1]) / 2, fill=(14, 12, 10, 205),
                            outline=(GOLD + (255,)) if gold else (255, 255, 255, 120), width=max(2, lw // 2))
        d.text((cx_ - tw / 2, cy_ - th * 0.62), txt, font=f, fill=(GOLD + (255,)) if gold else (255, 255, 255, 255))
        return im
    L["lh"] = label(size_label, (xl + xr) / 2, yd)
    L["lv"] = label(size_label, xd, (yt + yb2) / 2)
    if gap_label:
        L["lg"] = label(gap_label, xg, (ya_ + yb_) / 2, gold=True, anchor="r")
    out = {}
    for k, im in L.items():
        a = np.asarray(im.resize((Wt, Ht), Image.LANCZOS)).astype(np.float32) / 255
        a[:, :, :3] *= a[:, :, 3:]      # premultiplied
        out[k] = a
    # soft drop shadow for legibility on bright walls
    out["_rect"] = (u0, u1, v_bot, v_top)
    out["_geo"] = dict(xl=xl / SUP, xr=xr / SUP, yt=yt / SUP, yb=yb2 / SUP, Wt=Wt, Ht=Ht)
    return out


DIMS_L = build_dims(views["L1"], "150 cm", "25 cm")
DIMS_B = build_dims(views["B3"], "180 cm")


def dims_overlay(out, V, T, S, D, t):
    """t: seconds since callout start. Elements draw on in sequence."""
    u0, u1, vb, vt = D["_rect"]; g = D["_geo"]; Wt, Ht = g["Wt"], g["Ht"]
    xs = np.arange(Wt, dtype=np.float32)[None, :]; ys = np.arange(Ht, dtype=np.float32)[:, None]
    tex = np.zeros((Ht, Wt, 4), np.float32)
    def add(k, m):
        nonlocal tex
        L_ = D[k] * (m[..., None] if np.ndim(m) else m)
        tex = L_ + tex * (1 - L_[:, :, 3:])
    # outline: wipe radially from the top-left corner
    po = eo((t - 0.0) / 0.9)
    if po > 0:
        r = np.hypot(xs, ys) / np.hypot(Wt, Ht)
        add("outline", np.clip((po * 1.15 - r) / 0.08, 0, 1))
    ph = eo((t - 0.6) / 0.8)
    if ph > 0:
        cxm = (g["xl"] + g["xr"]) / 2; half = (g["xr"] - g["xl"]) / 2 + 40
        add("h", np.clip((ph * half - np.abs(xs - cxm)) / 6, 0, 1) * np.ones_like(ys))
    pv = eo((t - 0.9) / 0.8)
    if pv > 0:
        cym = (g["yt"] + g["yb"]) / 2; half = (g["yb"] - g["yt"]) / 2 + 40
        add("v", np.clip((pv * half - np.abs(ys - cym)) / 6, 0, 1) * np.ones_like(xs))
    if "gap" in D:
        pg = eo((t - 1.5) / 0.6)
        if pg > 0: add("gap", pg)
    for k, d0 in (("lh", 1.25), ("lv", 1.55), ("lg", 2.0)):
        if k in D:
            a = eo((t - d0) / 0.45)
            if a > 0: add(k, a)
    cam = V["cam"]
    corners3 = np.array([cam.wall_pt(u0, vt, 0.004), cam.wall_pt(u1, vt, 0.004), cam.wall_pt(u1, vb, 0.004), cam.wall_pt(u0, vb, 0.004)])
    q = R.tf(S, cam.proj(corners3 - T)).astype(np.float32)
    H = cv2.getPerspectiveTransform(np.float32([[0, 0], [Wt, 0], [Wt, Ht], [0, Ht]]), q)
    w = cv2.warpPerspective(tex, H, (OW, OH), flags=cv2.INTER_LINEAR)
    sh = cv2.GaussianBlur(w[:, :, 3], (0, 0), 3.0) * 0.35
    out = out * (1 - sh[:, :, None])
    return out * (1 - w[:, :, 3:]) + w[:, :, :3]


# ---------------------------------------------------------------- typography
_tc = {}
def text_img(txt, font, size, color, tracking=0.0, shadow=None):
    key = (txt, font, size, color, tracking, shadow)
    if key in _tc: return _tc[key]
    f = ImageFont.truetype(font, size)
    w = int(sum(f.getlength(c) for c in txt) + tracking * size * len(txt)) + 80
    h = int(size * 1.7) + 40
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    x = 30
    for c in txt:
        d.text((x, 20), c, font=f, fill=color); x += f.getlength(c) + tracking * size
    im = im.crop((0, 0, int(x - tracking * size) + 30, h))
    if shadow:
        a = np.asarray(im)[:, :, 3].astype(np.float32)
        g = cv2.GaussianBlur(a, (0, 0), shadow) * 0.55
        base = np.zeros((*a.shape, 4), np.float32); base[:, :, 3] = g
        hi = Image.fromarray(base.clip(0, 255).astype(np.uint8)); hi.alpha_composite(im); im = hi
    _tc[key] = np.asarray(im).astype(np.float32) / 255
    return _tc[key]


X0 = 84
BEATS = [  # (in, out, kicker, lines, line-2 delay)
    (0.40, 3.75, "WALL DECORES", ["Art made for", "the room it lives in."], 0.7),
    (4.30, 10.70, "ONE PIECE  ·  EVERY ANGLE", ["It belongs", "from every view."], 1.0),
    (11.30, 15.60, "SIZED FOR YOUR WALL", ["150 × 150 cm,", "25 cm above the sofa."], 1.2),
    (16.20, 19.20, "HANDCRAFTED IN KERALA", ["Layer by layer.", "By hand."], 0.9),
    (19.80, 26.70, "HOTELS  ·  RESORTS  ·  RESIDENCES", ["Statement pieces", "for grand spaces."], 1.2),
    (27.30, 31.20, "LOBBY SCALE", ["180 × 180 cm.", "Made to hold a wall."], 1.1),
    (31.80, 34.70, "THE COLLECTION", ["Same room.", "Your choice."], 0.9),
]


def draw_beats(out, t):
    for (tin, tout, kick, lines, d2) in BEATS:
        if not (tin - 0.01 <= t <= tout + 0.35): continue
        fo = 1 - ease((t - tout) / 0.35) if t > tout else 1
        k = eo((t - tin) / 0.55)
        # gold rule + tracked caps kicker
        rw = int(46 * eo((t - tin) / 0.5))
        if rw > 0:
            out[1268:1270, X0:X0 + rw] = out[1268:1270, X0:X0 + rw] * (1 - fo) + GOLDf * fo
        kt = text_img(kick, SANS_SB, 23, GOLD + (255,), tracking=0.32, shadow=6)
        blit(out, kt, X0 + 62 - 30 + (1 - k) * 14, 1250 - 20, k * fo)
        for i, ln in enumerate(lines):
            li = eo((t - tin - 0.15 - (d2 if i else 0)) / 0.6)
            if li <= 0: continue
            im = text_img(ln, SERIF, 80, (255, 255, 255, 255), shadow=12)
            blit(out, im, X0 - 30, 1292 + i * 86 - 22 + (1 - li) * 22, li * fo)


def scrim(strength=1.0):
    y = np.arange(OH, dtype=np.float32)
    a = np.clip((y - 960) / (1920 - 960), 0, 1) ** 1.2 * 0.84 * strength
    return a[:, None, None]
SCRIM = scrim(); SCRIM_M = scrim(1.12)
yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32)
VIG = (1 - 0.28 * np.clip(((xx - OW / 2) / (OW * 0.75)) ** 2 + ((yy - OH * 0.45) / (OH * 0.7)) ** 2, 0, 1))[:, :, None]


def letterbox_progress(out, f):
    """thin progress hairline along the top: subtle premium touch"""
    w = int(OW * f / NF)
    out[0:3, :w] = out[0:3, :w] * 0.3 + GOLDf * 0.7


# ---------------------------------------------------------------- swap scene (collection)
def swap_tex(t):
    seq = [("A", 0.0), ("C", 0.45), ("D", 1.55), ("E", 2.65)]
    cur = seq[0][0]; nxt = None; pr = 0
    for i, (k, ts) in enumerate(seq[1:], 1):
        if t >= ts: cur = k
    for i, (k, ts) in enumerate(seq[1:], 1):
        if ts <= t < ts + 0.55:
            nxt = k; cur = seq[i - 1][0]; pr = (t - ts) / 0.55
    a = SWAP_TEX[cur]
    if nxt is None: return a, cur, None, 0
    b = SWAP_TEX[nxt]; n = a.shape[0]
    xs = np.linspace(0, 1, n)[None, :] * 0.75 + np.linspace(0, 1, n)[:, None] * 0.25
    noise = cv2.resize(np.random.default_rng(3).random((24, 24)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC) * 0.12
    m = np.clip((ease(pr) * 1.3 - xs - noise) / 0.08, 0, 1)[:, :, None]
    return a * (1 - m) + b * m, cur, nxt, pr


def caption_under(out, V, T, S, name, alpha):
    cam, fr = V["cam"], V["fr"]
    q = R.tf(S, cam.proj(fr["outer_front"] - T))
    cx_ = q[:, 0].mean(); yt = q[:2, 1].min()
    im = text_img(name.upper(), SANS_SB, 24, (255, 255, 255, 255), tracking=0.30, shadow=8)
    blit(out, im, cx_ - im.shape[1] / 2, yt - 78, alpha)


# ---------------------------------------------------------------- end card
end_bg = cv2.GaussianBlur(render(views["L1"], Z3, S_for(views["L1"], Z3, *FIT["L1"])), (0, 0), 24) * 0.36


def framed(px, path):
    pnt = np.asarray(Image.open(path).convert("RGB"), np.float32) / 255
    fw = int(px * 0.036); gp = int(px * 0.012); inner = px - 2 * (fw + gp)
    img = np.zeros((px, px, 4), np.float32); img[:, :, :3] = R.WALNUT * 1.05; img[:, :, 3] = 1
    img[:fw, :, :3] = R.WALNUT * 1.35; img[-fw:, :, :3] = R.WALNUT * 0.75
    img[:, :fw, :3] = R.WALNUT * 1.15
    img[fw:-fw, fw:-fw, :3] = R.GAPC
    img[fw + gp:fw + gp + inner, fw + gp:fw + gp + inner, :3] = cv2.resize(pnt, (inner, inner), interpolation=cv2.INTER_AREA)
    return img


EC0 = 1050
EP = 380
EF = {k: framed(EP, PAINTS[k][0]) for k in "AB"}


def end_card(f):
    t = (f - EC0) / FPS
    out = end_bg.copy()
    for i, (k, x0, size) in enumerate([("A", OW // 2 - EP - 36, "150 × 150 CM"), ("B", OW // 2 + 36, "180 × 180 CM")]):
        a = eo((t - 0.1 - 0.18 * i) / 0.7)
        if a <= 0: continue
        y0 = 300 + int(36 * (1 - a))
        sh = np.zeros((OH, OW), np.float32); sh[y0 + 18:y0 + EP + 18, x0 + 8:x0 + EP + 8] = 1
        sh = cv2.GaussianBlur(sh, (0, 0), 20) * 0.6 * a
        out = out * (1 - sh[:, :, None]); blit(out, EF[k], x0, y0, a)
        c = eo((t - 0.5 - 0.18 * i) / 0.5)
        if c > 0:
            nm = text_img(PAINTS[k][1], SERIF_I, 44, (255, 255, 255, 255))
            blit(out, nm, x0 + EP / 2 - nm.shape[1] / 2, y0 + EP + 22, c)
            sz = text_img(size, SANS_M, 20, GOLD + (255,), tracking=0.3)
            blit(out, sz, x0 + EP / 2 - sz.shape[1] / 2, y0 + EP + 80, c)
    def el(img, y, d):
        k = eo((t - d) / 0.55)
        if k > 0: blit(out, img, (OW - img.shape[1]) / 2, y + (1 - k) * 16, k)
    el(text_img("WALL DECORES", SANS_SB, 50, (255, 255, 255, 255), tracking=0.36), 860, 0.9)
    rw = int(110 * eo((t - 1.15) / 0.5))
    if rw > 0: out[960:962, (OW - rw) // 2:(OW + rw) // 2] = GOLDf
    el(text_img("Handcrafted for the spaces you love.", SERIF_I, 50, (255, 255, 255, 255)), 985, 1.4)
    el(text_img("CUSTOM SIZES ON REQUEST", SANS_M, 20, GOLD + (255,), tracking=0.32), 1090, 1.8)
    el(text_img("@wall_decores_artisan   ·   walldecores.com", SANS_L, 26, (225, 220, 210, 255), tracking=0.06), 1160, 2.1)
    return out * eo(t / 0.35)


# ---------------------------------------------------------------- timeline
SEG = [("L1", 0, 120), ("L2", 120, 225), ("L3", 225, 330), ("SIZE", 330, 480), ("MAC", 480, 585),
       ("B2", 585, 705), ("B1", 705, 810), ("B3", 810, 945), ("SWAP", 945, 1050)]
WH = 4
DIRS = {"L1": -1, "L2": -1, "L3": 1, "SIZE": -1, "MAC": 1, "B2": -1, "B1": 1, "B3": 1, "SWAP": 1}
rng = np.random.default_rng(7)


def seg_img(name, f, a, b):
    q = (f - a) / (b - a); p = ease(q) * 0.92 + 0.08 * q
    t_local = (f - a) / FPS
    if name in ("L1", "L2", "L3", "SIZE", "SWAP"):
        V = views["L1" if name in ("SIZE", "SWAP") else name]
        T = MOVES[name](p); z, tg = FIT[name]
        S = S_for(V, T, z, tg)
        if name == "SWAP":
            tex, cur, nxt, pr = swap_tex(t_local)
            img = render(V, T, S, tex=tex)
            nm = PAINTS[nxt if (nxt and pr > 0.5) else cur][1]
            caption_under(img, V, T, S, nm, eo(t_local / 0.4))
            return img
        img = render(V, T, S)
        if name == "SIZE": img = dims_overlay(img, V, T, S, DIMS_L, t_local - 0.35)
        return img
    if name == "MAC":
        band = -0.25 + 1.6 * ease((q - 0.05) / 0.85)
        return render(views["L1"], MOVES["MAC"](p), S_MAC, rake=(np.deg2rad(200), band))
    z1, dr = {"B2": (1.16, 0), "B1": (1.10, 140), "B3": (1.06, -120)}[name]
    S = lobby_S(name, p, z1, dr)
    img = render(views[name], Z3, S)
    if name == "B3": img = dims_overlay(img, views["B3"], Z3, S, DIMS_B, t_local - 0.3)
    return img


def frame(f):
    t = f / FPS
    if f >= EC0:
        out = end_card(f)
        letterbox_progress(out, f)
        return out
    for i, (n, a, b) in enumerate(SEG):
        if a <= f < b: break
    img = seg_img(n, f, a, b)
    if i > 0 and f < a + WH: img = whip(img, 1 - (f - a + 1) / (WH + 1), DIRS[SEG[i - 1][0]])
    if i < len(SEG) - 1 and f >= b - WH: img = whip(img, (f - (b - WH) + 1) / (WH + 1), DIRS[n])
    img = grade(img, rng) * VIG
    img = img * (1 - (SCRIM_M if n == "MAC" else SCRIM))
    draw_beats(img, t)
    letterbox_progress(img, f)
    if f >= EC0 - 10: img = img * (1 - ease((f - (EC0 - 11)) / 10))
    return img


if __name__ == "__main__":
    out_path = sys.argv[1]
    only = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 and sys.argv[2] != "-" else None
    if only:
        for f in only:
            Image.fromarray((np.clip(frame(f), 0, 1) * 255).astype(np.uint8)).save(f"f{f:04d}.png")
        sys.exit()
    rng_ = range(NF) if len(sys.argv) < 4 else range(*map(int, sys.argv[3].split(":")))
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OW}x{OH}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                           "-pix_fmt", "yuv420p", "-movflags", "+faststart", out_path], stdin=subprocess.PIPE)
    for f in rng_:
        ff.stdin.write((np.clip(frame(f), 0, 1) * 255).astype(np.uint8).tobytes())
        if f % 60 == 0: print(f, flush=True)
    ff.stdin.close(); ff.wait()
