import sys, os, subprocess, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scene import *

OW, OH, FPS, NF = 1080, 1920, 30, 540
UP = "/mnt/user-data/uploads/"
PAINT = "/home/claude/wdm/public/parallax-room/painting.png"

PW = "/home/claude/wdm/public/paintings/Emerald_rhythm_lotus.png"
PL = "/home/claude/wdm/public/paintings/Art_Deco_overhead_lotus_bloom.png"
LIV = dict(size=(941, 1672), f=1300, cx=470, ref_h=0.86, canvas_m=1.43, bottom_m=1.11, paint=PW, shadow=(0.03, -0.06))
LOB = dict(size=(941, 1672), f=1300, cx=470, ref_h=0.45, canvas_m=1.73, bottom_m=1.22, paint=PL, shadow=(0.03, -0.07))
VIEWS = {
    "L1": dict(LIV, img="L1.png", fg="L1_fg.png", yh=870, seam=490, floor_y=1000, ref_top=848, wall_x=(65, 865)),
    "L2": dict(LIV, img="L2.png", fg="L2_fg.png", vx=2789, yh=830, seam=510, floor_y=1010, ref_top=860, wall_x=(65, 785)),
    "L3": dict(LIV, img="L3.png", fg="L3_fg.png", vx=-2193, yh=820, seam=530, floor_y=990, ref_top=838, wall_x=(165, 880)),
    "B1": dict(LOB, img="B1.png", fg="none.png", vx=2600, yh=760, seam=450, floor_y=985, ref_top=915, wall_x=(175, 810)),
    "B2": dict(LOB, img="B2.png", fg="none.png", yh=760, seam=485, floor_y=985, ref_top=918, wall_x=(190, 780)),
    "B3": dict(LOB, img="B3.png", fg="none.png", vx=-2608, yh=865, seam=480, floor_y=986, ref_top=912, wall_x=(200, 845)),
}

WALNUT = np.array([0.30, 0.19, 0.12]); WALNUT_SIDE = WALNUT * 0.62; GAPC = np.array([0.05, 0.04, 0.035])


def build_view(name):
    v = VIEWS[name]; cam = WallCam(v)
    src = Image.open(v["img"]).convert("RGB")
    W2, H2 = cam.W, cam.H
    rgb = np.asarray(src.resize((W2, H2), Image.LANCZOS))
    a = np.asarray(Image.open(v["fg"]).resize((W2, H2), Image.LANCZOS))[:, :, 3].astype(np.float32) / 255
    a = np.clip((a - 0.03) / 0.45, 0, 1)
    # baseline (wall/floor line) in 2x px
    base = cam.floor_y
    plate = clean_plate(rgb, a, base).astype(np.float32) / 255
    fr = frame_rects(cam)
    # wall colour/light around the painting (for relighting + shadow)
    q = cam.proj(fr["outer_wall"]).astype(np.int32)
    x0, y0 = q.min(0); x1, y1 = q.max(0)
    pad = 40
    ring = plate[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    wall_lin = srgb2lin(ring.reshape(-1, 3)).mean(0)
    # soft cast shadow on the wall (baked into the plate)
    du, dv = v["shadow"]
    sh_q = np.array([cam.wall_pt(fr["uc"] - fr["half_o"] + du, fr["vc"] + fr["half_o"] + dv),
                     cam.wall_pt(fr["uc"] + fr["half_o"] + du, fr["vc"] + fr["half_o"] + dv),
                     cam.wall_pt(fr["uc"] + fr["half_o"] + du, fr["vc"] - fr["half_o"] + dv),
                     cam.wall_pt(fr["uc"] - fr["half_o"] + du, fr["vc"] - fr["half_o"] + dv)])
    smask = np.zeros((H2, W2), np.float32)
    cv2.fillConvexPoly(smask, (cam.proj(sh_q) * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    px_per_m = np.linalg.norm(cam.proj(cam.wall_pt(0, 1.5))[0] - cam.proj(cam.wall_pt(0, 1.0))[0]) * 2
    smask = cv2.GaussianBlur(smask, (0, 0), max(2, px_per_m * 0.035))
    contact = np.zeros((H2, W2), np.float32)
    cv2.fillConvexPoly(contact, (q * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    contact = cv2.GaussianBlur(contact, (0, 0), max(1.5, px_per_m * 0.008))
    shade = 1 - 0.42 * smask - 0.25 * contact
    plate = plate * shade[:, :, None]
    tex = light_painting(load_painting(v["paint"]), wall_lin)
    fg = np.dstack([rgb.astype(np.float32) / 255, a])
    return dict(name=name, cam=cam, plate=plate, fg=fg, fr=fr, tex=tex, relief=relief(tex), wall_lin=wall_lin)


# ---------------------------------------------------------------- per-frame layers
def tf(H, P):
    P = np.atleast_2d(P); h = np.c_[P, np.ones(len(P))] @ H.T
    return h[:, :2] / h[:, 2:]


def poly(img, pts, color, alpha=1.0):
    m = np.zeros(img.shape[:2], np.float32)
    cv2.fillConvexPoly(m, (pts * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    m *= alpha
    img[:] = img * (1 - m[:, :, None]) + np.asarray(color, np.float32)[None, None] * m[:, :, None]


def shade_face(cam, quad3d, base, lightdir=np.array([-0.4, -0.8, -0.45])):
    nrm = np.cross(quad3d[1] - quad3d[0], quad3d[3] - quad3d[0]); nrm /= np.linalg.norm(nrm)
    if nrm @ (-quad3d.mean(0)) < 0: nrm = -nrm
    l = lightdir / np.linalg.norm(lightdir)
    return base * (0.55 + 0.6 * max(0, nrm @ -l)), nrm


def render_view(V, T, S, rake=None):
    """T: camera translation (m), S: 3x3 source->output affine. Returns float RGB output frame."""
    cam, fr = V["cam"], V["fr"]
    Hw = S @ cam.H_plane(0.0, T)
    out = cv2.warpPerspective(V["plate"], Hw, (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # 3D frame: project true 3D points with the moved camera
    Kp = lambda X: tf(S, cam.proj(X - T))
    camC = T  # camera centre in original coords
    ow, of, inf = fr["outer_wall"], fr["outer_front"], fr["inner_front"]
    sides = [(ow[0], ow[1], of[1], of[0]), (ow[1], ow[2], of[2], of[1]), (ow[2], ow[3], of[3], of[2]), (ow[3], ow[0], of[0], of[3])]
    for s in sides:
        s = np.array(s); nrm = np.cross(s[1] - s[0], s[3] - s[0])
        cen = s.mean(0); outward = cen - (ow.mean(0) + of.mean(0)) / 2
        if nrm @ outward < 0: nrm = -nrm
        if nrm @ (camC - cen) > 0:   # visible
            col, _ = shade_face(cam, s, WALNUT_SIDE)
            poly(out, Kp(s), col)
    # front face (walnut), then shadow gap, then canvas
    poly(out, Kp(of), WALNUT * 1.05)
    # top/left bevel highlight
    inner = Kp(inf); outer = Kp(of)
    poly(out, np.array([outer[0], outer[1], inner[1], inner[0]]), WALNUT * 1.35)
    poly(out, np.array([outer[3], outer[2], inner[2], inner[3]]), WALNUT * 0.7)
    poly(out, inner, GAPC)
    # canvas texture via homography texture->output
    cq = Kp(fr["canvas"]).astype(np.float32)
    n = V["tex"].shape[0]
    Ht = cv2.getPerspectiveTransform(np.float32([[0, 0], [n, 0], [n, n], [0, n]]), cq)
    tex = V["tex"]
    if rake is not None:
        gx, gy = V["relief"]
        ang, band = rake
        lx, ly = np.cos(ang), np.sin(ang)
        r = (gx * lx + gy * ly) * 2.2
        xs = np.linspace(0, 1, n)[None, :] + np.linspace(0, 1, n)[:, None] * 0.6
        bm = np.exp(-((xs - band) / 0.16) ** 2)[:, :, None]
        tex = np.clip(tex * (1 + 0.10 * bm) + r[:, :, None] * bm * 0.9 * np.array([1, 0.92, 0.78]), 0, 1)
    sc = np.linalg.norm(cq[1] - cq[0]) / n
    if sc < 0.9:   # pre-shrink to avoid aliasing
        k = max(64, int(n * sc * 1.25)); tex = cv2.resize(tex, (k, k), interpolation=cv2.INTER_AREA)
        Ht = cv2.getPerspectiveTransform(np.float32([[0, 0], [k, 0], [k, k], [0, k]]), cq)
    warped = cv2.warpPerspective(tex, Ht, (OW, OH), flags=cv2.INTER_LINEAR)
    m = np.zeros((OH, OW), np.float32); cv2.fillConvexPoly(m, (cq * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    # slight inner shadow at canvas top-left edge
    out = out * (1 - m[:, :, None]) + warped * m[:, :, None]
    # foreground furniture on its own plane (0.9 m in front of the wall)
    Hf = S @ cam.H_plane(0.9, T)
    fgw = cv2.warpPerspective(V["fg"], Hf, (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    al = fgw[:, :, 3:]
    out = out * (1 - al) + fgw[:, :, :3] * al
    return out


def base_S(V, z, center_src, center_out):
    return np.array([[z, 0, center_out[0] - z * center_src[0]], [0, z, center_out[1] - z * center_src[1]], [0, 0, 1.0]])


def fit_S(V, path_T, painting_out_y, extra=1.0):
    """Smallest zoom + framing so that every frame of the move stays inside the photo."""
    cam = V["cam"]; W, H = cam.W, cam.H
    pc = cam.proj(V["fr"]["outer_wall"]).mean(0)
    z = max(OW / W, OH / H) * extra
    corners = np.array([[0, 0], [OW, 0], [OW, OH], [0, OH]], float)
    for _ in range(400):
        # choose source centre so painting lands at painting_out_y, clamp horizontally/vertically
        for oy in np.linspace(painting_out_y, OH / 2, 12):
            S = base_S(V, z, pc, (OW / 2, oy))
            ok = True
            for T in path_T:
                M = S @ cam.H_plane(0.0, T)
                src = tf(np.linalg.inv(M), corners)
                if src[:, 0].min() < 0 or src[:, 1].min() < 0 or src[:, 0].max() > W or src[:, 1].max() > H:
                    ok = False; break
            if ok:
                return S
        z *= 1.01
    raise RuntimeError("no fit")


# ---------------------------------------------------------------- text
FS = "/home/claude/prev/fonts/InstrumentSerif-Italic.ttf"
FI_SB = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"; FI_M = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"


def text_img(txt, font, size, color, tracking=0.0, halo=None):
    f = ImageFont.truetype(font, size)
    w = int(sum(f.getlength(c) for c in txt) + tracking * size * len(txt)) + 60
    h = int(size * 1.6) + 40
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    x = 30
    for c in txt:
        d.text((x, 20), c, font=f, fill=color); x += f.getlength(c) + tracking * size
    im = im.crop((0, 0, int(x) + 30, h))
    if halo:
        a = np.asarray(im)[:, :, 3].astype(np.float32)
        g = cv2.GaussianBlur(a, (0, 0), halo[1]) * 0.75
        base = np.zeros((*a.shape, 4), np.float32); base[:, :, :3] = halo[0]; base[:, :, 3] = g
        hi = Image.fromarray(base.clip(0, 255).astype(np.uint8)); hi.alpha_composite(im); im = hi
    return np.asarray(im).astype(np.float32) / 255


def blit(out, rgba, x, y, alpha=1.0):
    h, w = rgba.shape[:2]; x, y = int(x), int(y)
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(OW, x + w), min(OH, y + h)
    if x1 <= x0 or y1 <= y0: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[:, :, 3:] * alpha
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - a) + s[:, :, :3] * a


def pill(w, h, fill, line):
    im = Image.new("RGBA", (w + 4, h + 4), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((2, 2, w + 1, h + 1), radius=h // 2, fill=fill, outline=line, width=2)
    return np.asarray(im).astype(np.float32) / 255


BEAT = [
    (0.5, 4.8, "WALL DECORES", ["Same wall.", "Different angle."], 0.9),
    (5.4, 10.3, "HANDCRAFTED IN KERALA", ["Every brushstroke", "catches the light."], 1.0),
    (11.0, 15.5, "THE FINISHING TOUCH", ["One piece.", "The room, complete."], 1.2),
]
_cache = {}
def T_(key, *a, **k):
    if key not in _cache: _cache[key] = text_img(*a, **k)
    return _cache[key]


def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def eo(x): x = np.clip(x, 0, 1); return 1 - (1 - x) ** 3


def draw_beats(out, t):
    for (tin, tout, kick, lines, d2) in BEAT:
        if not (tin - 0.01 <= t <= tout + 0.3): continue
        fo = 1 - ease((t - tout) / 0.3) if t > tout else 1
        k_in = eo((t - tin) / 0.5); ka = k_in * fo; dy = (1 - k_in) * 18
        kt = T_(("k", kick), kick, FI_SB, 27, (88, 222, 212, 255), tracking=0.22)
        pw = kt.shape[1] - 20
        if ("p", pw) not in _cache: _cache[("p", pw)] = pill(pw, 54, (10, 20, 22, 191), (88, 222, 212, 150))
        blit(out, _cache[("p", pw)], 84, 1226 + dy, ka)
        blit(out, kt, 74, 1216 + dy, ka)
        rw = int(72 * eo((t - tin - 0.15) / 0.5))
        if rw > 0:
            out[1302:1306, 84:84 + rw] = out[1302:1306, 84:84 + rw] * (1 - fo) + np.array([246, 160, 88]) / 255 * fo
        for i, ln in enumerate(lines):
            li = eo((t - tin - 0.1 - (d2 if i else 0)) / 0.5)
            if li <= 0: continue
            im = T_(("h", ln), ln, FS, 70, (255, 255, 255, 255), halo=((6, 52, 50), 14))
            blit(out, im, 84 - 30, 1326 + i * 80 - 22 + (1 - li) * 20, li * fo)


def scrim(strength=1.0):
    y = np.arange(OH, dtype=np.float32)
    a = np.clip((y - 980) / (1920 - 980), 0, 1) ** 1.25 * 0.80 * strength
    return a[:, None, None]
SCRIM = scrim(); SCRIM_M = scrim(1.15)


def grade(img, rng):
    img = img * np.array([1.03, 1.0, 0.95])
    lum = img.mean(2, keepdims=True)
    img = lum + (img - lum) * 1.06
    img = img + rng.normal(0, 0.012, img.shape[:2])[:, :, None]
    return np.clip(img, 0, 1)


def whip(img, p, direction):
    """Whip-pan without exposing any edge: zoom in, slide within the zoom margin, motion-blur. No mirroring, no dissolve."""
    if p <= 0: return img
    p = min(p, 1.0)
    z = 1 + 0.28 * p
    sh = direction * 130 * p
    M = np.float32([[z, 0, (1 - z) * OW / 2 + sh], [0, z, (1 - z) * OH / 2]])
    img = cv2.warpAffine(img, M, (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    k = int(5 + 160 * p)
    return cv2.blur(img, (k, 1))
