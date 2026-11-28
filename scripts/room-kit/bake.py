#!/usr/bin/env python3
"""
Room Kit bake script — THE standard way to turn a room photo into a reusable,
paintings-swappable asset set for Remotion.

Run this ONCE per room photo (per camera angle). It never touches the
painting itself — paintings are swapped at render time in Remotion by
warping painting.png into the `canvasCorners` this script measures. That
split is the whole point: calibrate a wall once, hang any number of
paintings on it forever after, across any number of reels.

Usage:
    python3 bake.py --config rooms.json --view left_corner --out ../../public/parallax-room/room-kit

Input: a JSON config (see rooms.example.json) with one calibration block per
view — the same measurements a human takes directly off the photo:
  - f, cx            : focal length + horizontal optical centre, in source px
  - top, bottom      : two points each on the wall's top edge and
                       floor/wall seam (frontal shots use yh/floor_y instead)
  - seam             : x where the sofa back meets the wall (reference column)
  - sofa_top         : y of the sofa back's top edge at that column (metres: 0.86 assumed)
  - shadow           : (du, dv) metres, cast-shadow offset from the frame
  - canvas_m         : painting size in metres (square canvas assumed)
  - above_sofa_m     : clearance between sofa back and frame bottom, metres

Output per view, under <out>/<view>/:
  - frame.png        : RGBA walnut float-frame render (sides, bevels, gap),
                        wall shadow baked in, TRANSPARENT where the canvas goes
  - room-kit.json     : canvasCorners (absolute px in the SAME pixel grid as
                        your existing plate.png / foreground.png), relight
                        coefficients, and the calibration for future re-bakes

This script does NOT regenerate plate.png / foreground.png — those come from
whatever background-removal pipeline you used (rembg + inpainting, or a
manual cutout). It only measures the wall and renders the frame that sits on
top of them.
"""
import argparse, json, os, sys
import numpy as np, cv2
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from wallcam import WallCam, frame_rects, SS

WALNUT = np.array([0.30, 0.19, 0.12])
WALNUT_SIDE = WALNUT * 0.62
GAPC = np.array([0.05, 0.04, 0.035])


def shade_face(quad3d, lightdir=np.array([-0.4, -0.8, -0.45])):
    nrm = np.cross(quad3d[1] - quad3d[0], quad3d[3] - quad3d[0]); nrm /= np.linalg.norm(nrm)
    if nrm @ -quad3d.mean(0) < 0: nrm = -nrm
    l = lightdir / np.linalg.norm(lightdir)
    return 0.55 + 0.6 * max(0, nrm @ -l)


def poly(img, pts, rgba):
    m = np.zeros(img.shape[:2], np.float32)
    cv2.fillConvexPoly(m, (pts * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    img[:] = img * (1 - m[:, :, None]) + np.asarray(rgba, np.float32)[None, None] * m[:, :, None]


def render_frame_rgba(cam, fr, size_px):
    """Frame geometry at the camera's rest position, full alpha everywhere the
    frame covers, zero alpha in the canvas window (painting goes there)."""
    W, H = size_px
    img = np.zeros((H, W, 4), np.float32)
    ow, of, inf = fr["outer_wall"], fr["outer_front"], fr["inner_front"]
    sides = [(ow[0], ow[1], of[1], of[0]), (ow[1], ow[2], of[2], of[1]),
             (ow[2], ow[3], of[3], of[2]), (ow[3], ow[0], of[0], of[3])]
    camC = np.zeros(3)  # rest position == camera at the calibration origin
    for s in sides:
        s = np.array(s); nrm = np.cross(s[1] - s[0], s[3] - s[0])
        cen = s.mean(0); outward = cen - (ow.mean(0) + of.mean(0)) / 2
        if nrm @ outward < 0: nrm = -nrm
        if nrm @ (camC - cen) > 0:
            k = shade_face(s)
            poly(img, cam.proj(s), [*(WALNUT_SIDE * k), 1])
    poly(img, cam.proj(of), [*(WALNUT * 1.05), 1])
    inner, outer = cam.proj(inf), cam.proj(of)
    poly(img, np.array([outer[0], outer[1], inner[1], inner[0]]), [*(WALNUT * 1.35), 1])
    poly(img, np.array([outer[3], outer[2], inner[2], inner[3]]), [*(WALNUT * 0.7), 1])
    poly(img, inner, [*GAPC, 1])
    # cut the canvas window fully transparent (painting renders beneath it)
    canvas = cam.proj(fr["canvas"])
    m = np.zeros((H, W), np.float32)
    cv2.fillConvexPoly(m, (canvas * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    img[:, :, 3] *= (1 - m)
    return img, canvas


def wall_shadow_mask(cam, fr, du, dv, size_px):
    """Soft cast shadow + contact shadow, as a multiply-darken alpha mask to
    bake into plate.png (the wall is static, so this never needs recompute)."""
    W, H = size_px
    vc, half_o = fr["vc"], fr["half_o"]
    sh_q = np.array([cam.wall_pt(-half_o + du, vc + half_o + dv), cam.wall_pt(half_o + du, vc + half_o + dv),
                     cam.wall_pt(half_o + du, vc - half_o + dv), cam.wall_pt(-half_o + du, vc - half_o + dv)])
    smask = np.zeros((H, W), np.float32)
    cv2.fillConvexPoly(smask, (cam.proj(sh_q) * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    px_per_m = np.linalg.norm(cam.proj(cam.wall_pt(0, 1.5))[0] - cam.proj(cam.wall_pt(0, 1.0))[0])
    smask = cv2.GaussianBlur(smask, (0, 0), max(2, px_per_m * 0.035))
    contact = np.zeros((H, W), np.float32)
    cv2.fillConvexPoly(contact, (cam.proj(fr["outer_wall"]) * 16).astype(np.int32), 1.0, cv2.LINE_AA, 4)
    contact = cv2.GaussianBlur(contact, (0, 0), max(1.5, px_per_m * 0.008))
    return 1 - 0.42 * smask - 0.25 * contact


def srgb2lin(x): return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def relight_coeffs(plate_native, canvas_px, k_reflect=0.30):
    """Sample the wall's local light colour/brightness around the frame and
    return CSS-filter-ready coefficients so the painting texture (swapped at
    render time) looks lit by THIS room, not whatever studio photographed it."""
    x0, y0 = canvas_px.min(0).astype(int); x1, y1 = canvas_px.max(0).astype(int)
    pad = int((x1 - x0) * 0.25)
    H, W = plate_native.shape[:2]
    ring = plate_native[max(0, y0 - pad):min(H, y1 + pad), max(0, x0 - pad):min(W, x1 + pad)]
    wall_lin = srgb2lin(ring.reshape(-1, 3).astype(np.float32) / 255).mean(0)
    light = wall_lin / k_reflect
    lum = float(light.mean())
    light = light / lum * min(lum, 1.15)
    tint = light / light.mean()
    tint = 1 + (tint - 1) * 0.55
    return {
        "brightness": round(float(lum * 0.84), 4),
        "tintR": round(float(tint[0]), 4),
        "tintG": round(float(tint[1]), 4),
        "tintB": round(float(tint[2]), 4),
    }


def bake(view_name, cfg, out_root, plate_path):
    cam = WallCam(cfg)
    native_w, native_h = cfg["size"]
    fr = frame_rects(cam)
    W2, H2 = cam.W, cam.H  # SS-supersampled working resolution
    frame_rgba_ss, canvas_ss = render_frame_rgba(cam, fr, (W2, H2))

    plate = np.asarray(Image.open(plate_path).convert("RGB").resize((native_w, native_h), Image.LANCZOS))
    du, dv = cfg["shadow"]
    shade = wall_shadow_mask(cam, fr, du, dv, (W2, H2))
    shade_native = cv2.resize(shade, (native_w, native_h), interpolation=cv2.INTER_AREA)
    plate_shaded = np.clip(plate.astype(np.float32) * shade_native[:, :, None], 0, 255).astype(np.uint8)

    frame_native = cv2.resize(frame_rgba_ss, (native_w, native_h), interpolation=cv2.INTER_AREA)
    canvas_native = canvas_ss / SS

    out_dir = os.path.join(out_root, view_name)
    os.makedirs(out_dir, exist_ok=True)
    Image.fromarray((np.clip(frame_native, 0, 1) * 255).astype(np.uint8), "RGBA").save(os.path.join(out_dir, "frame.png"))
    Image.fromarray(plate_shaded).save(os.path.join(out_dir, "plate.png"))

    relight = relight_coeffs(plate, canvas_native)
    corners = {
        "topLeft": canvas_native[0].round(2).tolist(),
        "topRight": canvas_native[1].round(2).tolist(),
        "bottomRight": canvas_native[2].round(2).tolist(),
        "bottomLeft": canvas_native[3].round(2).tolist(),
    }
    kit = {
        "view": view_name,
        "sourceSize": [native_w, native_h],
        "canvasCorners": corners,
        "relight": relight,
        "calibration": {k: v for k, v in cfg.items() if k != "size"},
    }
    with open(os.path.join(out_dir, "room-kit.json"), "w") as f:
        json.dump(kit, f, indent=2)
    print(f"[{view_name}] baked -> {out_dir}  (canvas corners: {corners})")
    return kit


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True, help="JSON file with one calibration block per view")
    ap.add_argument("--view", action="append", help="bake only this view (repeatable); default: all")
    ap.add_argument("--out", required=True, help="output root, e.g. public/<reel>/room-kit")
    args = ap.parse_args()

    cfg = json.load(open(args.config))
    views = args.view or list(cfg["views"].keys())
    index = {}
    for v in views:
        block = cfg["views"][v]
        index[v] = bake(v, block, args.out, block["plate_src"])
    with open(os.path.join(args.out, "index.json"), "w") as f:
        json.dump({"views": list(index.keys())}, f, indent=2)


if __name__ == "__main__":
    main()
