"""3D wall model + framed painting builder for the Parallax Room preview.

Each room photo is treated as a real camera looking at a flat wall:
  * verticals are vertical (architectural shot), principal point on the horizon
  * wall top/bottom lines give the wall's vanishing point
  * the sofa (0.86 m tall) gives metric scale
From that we back-project the wall into 3D, hang a 3D float frame on it, and later
move the camera; every layer gets the exact plane homography for its depth.
"""
import numpy as np, cv2
from PIL import Image

SS = 2  # plates are built at 2x the source photo resolution


def line_y(p, q, x):
    (x1, y1), (x2, y2) = p, q
    return y1 + (y2 - y1) * (x - x1) / (x2 - x1)


class WallCam:
    """Explicit calibration: f, cx, horizon yh, wall vanishing x (None = frontal),
    floor_y/ref_top measured at image column `seam`, ref_h = real height of the reference object."""
    def __init__(self, v):
        self.v = v
        W, H = v["size"]; self.W, self.H = W * SS, H * SS
        f, cx, yh = v["f"] * SS, v["cx"] * SS, v["yh"] * SS
        seam, floor, rtop = v["seam"] * SS, v["floor_y"] * SS, v["ref_top"] * SS
        s = (floor - rtop) / v["ref_h"]
        vx = v.get("vx")
        if vx is None:
            a = np.array([1.0, 0, 0])
        else:
            vx = vx * SS; self.vx = vx
            # floor line through (seam,floor) and the VP; depth at seam from scale
            a = np.array([vx - cx, 0.0, f], float); a /= np.linalg.norm(a)
        Z = f / s
        P0 = np.array([(seam - cx) * Z / f, (floor - yh) * Z / f, Z])
        if self._proj_raw(P0 + 0.1 * a, f, cx, yh)[0] < self._proj_raw(P0, f, cx, yh)[0]:
            a = -a
        n = np.array([a[2], 0, -a[0]])
        if n @ (-P0) < 0: n = -n
        self.a, self.n_out = a, n
        self.f, self.cx, self.yh = f, cx, yh
        self.P0 = P0
        self.up = np.array([0, -1.0, 0])
        self.K = np.array([[f, 0, cx], [0, f, yh], [0, 0, 1.0]]); self.Ki = np.linalg.inv(self.K)
        self.n_in = -self.n_out; self.d_wall = self.n_in @ P0

    def floor_y(self, x):
        """wall/floor seam in 2x px"""
        if self.v.get("vx") is None: return self.v["floor_y"] * SS
        sx, fy = self.v["seam"] * SS, self.v["floor_y"] * SS
        return self.yh + (fy - self.yh) * (self.vx - x) / (self.vx - sx)

    def u_of_x(self, x_src):
        """metres along the wall for source image column x (1x px)"""
        r = np.array([(x_src * SS - self.cx) / self.f, 0.0, 1.0])
        X = r * (self.d_wall / (self.n_in @ r))
        return (X - self.P0) @ self.a

    @staticmethod
    def _proj_raw(X, f, cx, yh):
        return np.array([f * X[0] / X[2] + cx, f * X[1] / X[2] + yh])

    def proj(self, X):
        X = np.atleast_2d(X)
        return np.stack([self.f * X[:, 0] / X[:, 2] + self.cx, self.f * X[:, 1] / X[:, 2] + self.yh], 1)

    def wall_pt(self, u, v, d=0.0):
        return self.P0 + u * self.a + v * self.up + d * self.n_out

    def H_plane(self, d_off, T):
        d = self.d_wall - d_off
        M = np.eye(3) - np.outer(T, self.n_in) / d
        return self.K @ M @ self.Ki


# ---------------------------------------------------------------- frame geometry
CANVAS = 1.25      # m, square canvas
GAP = 0.012        # float gap
FACE = 0.025       # frame face width
DEPTH = 0.065       # frame depth off wall
CANVAS_D = 0.042   # canvas surface depth off wall
ABOVE_SOFA = 0.22  # gap between sofa back and frame bottom


def frame_rects(cam):
    v = cam.v
    half_c = v["canvas_m"] / 2
    half_o = half_c + GAP + FACE
    vc = v["bottom_m"] + half_o
    uc = (cam.u_of_x(v["wall_x"][0]) + cam.u_of_x(v["wall_x"][1])) / 2 + v.get("u_off", 0.0)
    def rect(h, d):
        return np.array([cam.wall_pt(uc - h, vc + h, d), cam.wall_pt(uc + h, vc + h, d),
                         cam.wall_pt(uc + h, vc - h, d), cam.wall_pt(uc - h, vc - h, d)])
    return dict(vc=vc, uc=uc, half_o=half_o,
                outer_wall=rect(half_o, 0), outer_front=rect(half_o, DEPTH),
                inner_front=rect(half_c + GAP, DEPTH), canvas=rect(half_c, CANVAS_D),
                gap_back=rect(half_c + GAP, 0.004))


# ---------------------------------------------------------------- textures
def load_painting(path, size=1254):
    p = np.asarray(Image.open(path).convert("RGB"), np.float32) / 255
    return cv2.resize(p, (size, size), interpolation=cv2.INTER_AREA)


def srgb2lin(x): return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def lin2srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def light_painting(tex, wall_rgb_lin_mean, k_reflect=0.30, strength=0.84):
    """Re-light the canvas with the wall's light: brightness + colour cast of the room."""
    lin = srgb2lin(tex)
    light = wall_rgb_lin_mean / k_reflect
    lum = light.mean()
    light = light / lum * min(lum, 1.15)               # overall exposure
    tint = light / light.mean()
    tint = 1 + (tint - 1) * 0.55
    lin = lin.mean(2, keepdims=True) + (lin - lin.mean(2, keepdims=True)) * 0.88
    out = lin * (light.mean() * strength) * tint
    return lin2srgb(out)


def relief(tex):
    """Normal-ish map from luminance, for raking light."""
    g = cv2.GaussianBlur(cv2.cvtColor(tex, cv2.COLOR_RGB2GRAY), (0, 0), 1.6)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    return gx, gy


# ---------------------------------------------------------------- clean plate
def clean_plate(rgb, alpha, baseline_fn):
    """Remove the foreground: wall part rebuilt column-by-column, floor part inpainted."""
    H, W = alpha.shape
    m = (alpha > 0.04).astype(np.uint8) * 255
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    out = rgb.copy()
    ys = np.arange(H)
    wall_fill = np.zeros_like(rgb)
    wall_mask = np.zeros((H, W), np.uint8)
    for x in range(W):
        col = m[:, x] > 0
        if not col.any():
            continue
        yb = int(baseline_fn(x))
        top = np.argmax(col)
        if top >= yb or top < 40:
            continue
        ref = rgb[max(0, top - 60):top - 6, x].astype(np.float32)
        base = ref.mean(0)
        sl = (ref[-10:].mean(0) - ref[:10].mean(0)) / max(len(ref) - 10, 1)  # vertical gradient
        rows = np.arange(top - 6, yb)
        vals = base + sl[None, :] * np.clip(rows - (top - 33), 0, 400)[:, None] * 0.6
        wall_fill[rows, x] = np.clip(vals, 0, 255)
        wall_mask[rows, x] = 255
    wmf = (wall_mask > 0).astype(np.float32)
    num = cv2.GaussianBlur(wall_fill.astype(np.float32) * wmf[:, :, None], (0, 0), 9)
    den = cv2.GaussianBlur(wmf, (0, 0), 9)[:, :, None]
    wall_fill = num / np.maximum(den, 1e-4)          # normalised blur: no dark rim
    wm = (wall_mask > 0) & (m > 0)
    soft = cv2.GaussianBlur((wm * 1.0).astype(np.float32), (0, 0), 4)[:, :, None]
    soft = np.where(wm[:, :, None], np.maximum(soft, 0.999) if False else soft, 0)
    o_ = out.astype(np.float32)
    o_ = o_ * (1 - soft) + wall_fill * soft
    out = np.clip(o_, 0, 255).astype(np.uint8)
    floor_m = ((m > 0) & ~wm).astype(np.uint8) * 255
    out = cv2.inpaint(out, floor_m, 15, cv2.INPAINT_TELEA)
    # add back fine wall grain so the patch isn't plastic
    noise = (np.random.default_rng(1).normal(0, 1.4, out.shape)).astype(np.float32)
    o = out.astype(np.float32); o[wm] += noise[wm]
    return np.clip(o, 0, 255).astype(np.uint8)
