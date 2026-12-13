#!/usr/bin/env python3
"""Build background/foreground cutout pairs for VOX-02's depth-masked words (spec §6.3).

For each room: scale the source photo to 1080 wide, crop to 1920 tall at the
room's offsetY, GrabCut the furniture silhouette out of a seed rectangle,
then inpaint both the furniture footprint and (for resort rooms) the
painting rectangle to get a clean "wall + floor" background plate.

Usage: python3 -I scripts/vox2/make_layers.py
"""
import cv2
import numpy as np
import os

OUT = 'public/vox2'
os.makedirs(OUT, exist_ok=True)


def load_scaled(path, target_w=1080):
    img = cv2.imread(path)
    h, w = img.shape[:2]
    scale = target_w / w
    return cv2.resize(img, (target_w, round(h * scale)), interpolation=cv2.INTER_AREA)


def crop(img, offset_y, h=1920, w=1080):
    y0 = max(0, offset_y)
    y1 = min(img.shape[0], y0 + h)
    out = np.zeros((h, w, 3), np.uint8)
    out[: y1 - y0] = img[y0:y1, :w]
    return out


def grabcut_fg(scene, rect, iters=6):
    mask = np.zeros(scene.shape[:2], np.uint8)
    bgdModel = np.zeros((1, 65), np.float64)
    fgdModel = np.zeros((1, 65), np.float64)
    cv2.grabCut(scene, mask, rect, bgdModel, fgdModel, iters, cv2.GC_INIT_WITH_RECT)
    fg_mask = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # clean: close small holes, erode 1px to kill halo
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    fg_mask = cv2.erode(fg_mask, np.ones((3, 3), np.uint8), iterations=1)
    fg_mask = cv2.GaussianBlur(fg_mask, (5, 5), 0)
    return fg_mask


def make_bg(scene, inpaint_masks, dilate=14):
    m = np.zeros(scene.shape[:2], np.uint8)
    for region in inpaint_masks:
        if isinstance(region, tuple):
            x0, y0, x1, y1 = region
            m[y0:y1, x0:x1] = 255
        else:
            m = np.maximum(m, (region > 127).astype(np.uint8) * 255)
    m = cv2.dilate(m, np.ones((dilate, dilate), np.uint8))

    # Multiscale inpaint: Telea on a big rectangular hole over a directionally
    # lit wall produces a visible "converging diamond" artifact (the isophote
    # propagation front is visible). Downscaling heavily before inpainting
    # smooths that front below visibility, then we upsample and blend only
    # inside the (slightly eroded, feathered) hole so the sharp wall texture
    # outside the hole is untouched.
    h, w = scene.shape[:2]
    small_w = max(60, w // 10)
    small_h = round(h * small_w / w)
    small_scene = cv2.resize(scene, (small_w, small_h), interpolation=cv2.INTER_AREA)
    small_mask = cv2.resize(m, (small_w, small_h), interpolation=cv2.INTER_NEAREST)
    small_bg = cv2.inpaint(small_scene, small_mask, 5, cv2.INPAINT_TELEA)
    big_bg = cv2.resize(small_bg, (w, h), interpolation=cv2.INTER_CUBIC)

    # add back a little grain so the fill isn't a flat blur. Take the noise
    # from the inpainted candidate itself (never from the original scene,
    # which still holds the removed object's texture inside the hole).
    noise = big_bg.astype(np.int16) - cv2.GaussianBlur(big_bg, (0, 0), 8).astype(np.int16)
    big_bg = np.clip(big_bg.astype(np.int16) + (noise * 0.9).astype(np.int16), 0, 255).astype(np.uint8)

    feather = cv2.GaussianBlur(m, (31, 31), 0).astype(np.float32) / 255.0
    feather = feather[:, :, None]
    bg = (big_bg.astype(np.float32) * feather + scene.astype(np.float32) * (1 - feather)).astype(np.uint8)
    return bg


def save_fg(scene, mask, path):
    rgba = np.dstack([scene, mask])
    cv2.imwrite(path, rgba)


def room(name, src, offset_y, furn_rect, painting_rect=None):
    scaled = load_scaled(src)
    scene = crop(scaled, offset_y)
    fg_mask = grabcut_fg(scene, furn_rect)
    inpaint_regions = [fg_mask]
    if painting_rect:
        inpaint_regions.append(painting_rect)
    bg = make_bg(scene, inpaint_regions)
    cv2.imwrite(f'{OUT}/{name}-bg.jpg', bg, [cv2.IMWRITE_JPEG_QUALITY, 92])
    save_fg(scene, fg_mask, f'{OUT}/{name}-fg.png')
    cv2.imwrite(f'{OUT}/{name}-scene.jpg', scene, [cv2.IMWRITE_JPEG_QUALITY, 92])
    print(f'{name}: scene {scene.shape[1]}x{scene.shape[0]}, fg pixels {int((fg_mask>127).sum())}')


if __name__ == '__main__':
    # living: sofa + table (GrabCut seed rect), painting inpainted separately
    room('living', 'public/reel/img/living.jpg', 226,
         furn_rect=(0, 1050, 1080, 1870),
         painting_rect=(136, 250, 976, 1030))

    # oat (R4): sofa only, no painting photographed (empty wall)
    room('oat', 'public/tot/img/R4.jpg', 0,
         furn_rect=(80, 1080, 920, 1900))

    # lobby: lounge chairs, painting inpainted separately
    room('lobby', 'public/reel/img/lobby.jpg', 234,
         furn_rect=(0, 1130, 1080, 1900),
         painting_rect=(140, 230, 936, 1050))
