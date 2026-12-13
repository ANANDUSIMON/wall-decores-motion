"""VOX-02 layer prep: split room photos into bg plate / painting / foreground cutout.
Usage: python3 scripts/vox2/make_layers.py   (run from repo root)
GrabCut with hand-placed hint bands (coordinates in source pixels), then a
column-wise wall fill so parallax never shows a hole."""
import cv2, numpy as np, json, os

OUT = 'public/vox2'
ROOMS = {
  # name: src, painting rect (x0,y0,x1,y1) or None, band where furniture meets wall,
  #       sureBG above y, sureFG below y (floor line), extra sure-FG boxes
  'living': dict(src='public/reel/img/living.jpg', art=(175, 559, 1035, 1371),
                 bandTop=1460, floor=1700, fgBoxes=[(60, 1640, 1184, 1700)]),
  'lobby':  dict(src='public/reel/img/lobby.jpg', art=(226, 537, 1068, 1371),
                 bandTop=1560, floor=1985, fgBoxes=[(110, 1700, 540, 1960), (600, 1760, 830, 1960), (920, 1720, 1180, 1960)],
                 polys=[[(690,1598),(735,1598),(742,1625),(770,1650),(776,1690),(760,1722),(712,1734),(664,1722),(648,1690),(654,1650),(682,1625)]]),
  'oat':    dict(src='public/tot/img/R4.jpg', art=None,
                 bandTop=2180, floor=2760, fgBoxes=[],
                 polys=[[(180,2760),(180,2350),(210,2315),(300,2308),(392,2308),(402,2256),(440,2244),
                         (1680,2244),(1698,2268),(1702,2308),(1860,2314),(1902,2350),(1906,2760)],
                        [(1908,2760),(1908,2428),(1950,2416),(2160,2416),(2160,2760)]]),
}

def wall_fill(img, hole):
    """Fill hole pixels: horizontal linear interpolation between nearest valid
    pixels on each row, then a soft blur restricted to the hole, then grain."""
    out = img.astype(np.float32).copy()
    H, W = hole.shape
    for y in range(H):
        row = hole[y]
        if not row.any():
            continue
        xs = np.where(~row)[0]
        if len(xs) == 0:
            continue
        for c in range(3):
            out[y, row, c] = np.interp(np.where(row)[0], xs, out[y, xs, c])
    blur = cv2.GaussianBlur(out, (0, 0), 6)
    m = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3)[..., None]
    out = out * (1 - m) + blur * m
    rng = np.random.default_rng(7)
    noise = rng.normal(0, 2.2, out.shape).astype(np.float32)
    out = np.where(hole[..., None], out + noise, out)
    return np.clip(out, 0, 255).astype(np.uint8)

def vertical_fill(img, hole):
    """Fill each column of the hole by mirroring the wall just above it."""
    out = img.copy()
    H, W = hole.shape
    for x in range(W):
        col = np.where(hole[:, x])[0]
        if len(col) == 0:
            continue
        top = col[0]
        n = H - top
        src = img[max(0, top - n):top, x]
        if len(src) == 0:
            continue
        src = src[::-1]
        reps = int(np.ceil(n / len(src)))
        fill = np.concatenate([src, src[::-1]] * reps)[:n]
        out[top:, x] = fill
    m = hole.astype(np.uint8)
    blur = cv2.GaussianBlur(out, (0, 0), 4)
    out[m > 0] = blur[m > 0]
    return out

meta = {}
for name, r in ROOMS.items():
    img = cv2.imread(r['src'])
    H, W = img.shape[:2]
    mask = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    mask[:r['bandTop']] = cv2.GC_BGD
    mask[r['floor']:] = cv2.GC_FGD
    for (x0, y0, x1, y1) in r['fgBoxes']:
        mask[y0:y1, x0:x1] = cv2.GC_PR_FGD
        cy0 = y0 + (y1 - y0) // 3
        mask[cy0:y1, x0 + (x1 - x0)//6: x1 - (x1 - x0)//6] = cv2.GC_FGD
    if r['art']:
        x0, y0, x1, y1 = r['art']
        mask[y0:y1, x0:x1] = cv2.GC_BGD
    if r.get('polys'):
        pm = np.zeros((H, W), np.uint8)
        for poly in r['polys']:
            cv2.fillPoly(pm, [np.array(poly, np.int32)], 255)
        near = cv2.dilate(pm, np.ones((41, 41), np.uint8))
        core = cv2.erode(pm, np.ones((41, 41), np.uint8))
        band = mask == cv2.GC_PR_BGD
        if not r['fgBoxes']:  # outline is the whole furniture: everything else in the band is wall
            mask[band & (near == 0)] = cv2.GC_BGD
        mask[(pm > 0) & (mask != cv2.GC_FGD)] = cv2.GC_PR_FGD
        mask[core > 0] = cv2.GC_FGD
    # grabcut on a downscaled copy for speed, then upscale
    s = 0.5
    small = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    ms = cv2.resize(mask, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(small, ms, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    fg = np.where((ms == cv2.GC_FGD) | (ms == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    fg = cv2.resize(fg, (W, H), interpolation=cv2.INTER_LINEAR)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    # keep only big components
    n, lab, st, _ = cv2.connectedComponentsWithStats((fg > 127).astype(np.uint8))
    keep = np.zeros_like(fg)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] > 4000:
            keep[lab == i] = 255
    fg = keep
    fg[r['floor']:] = 255
    alpha = cv2.erode(fg, np.ones((3, 3), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1.2)
    rgba = np.dstack([img, alpha])
    cv2.imwrite(f'{OUT}/{name}-fg.png', rgba)
    hole = fg > 20
    hole = cv2.dilate(hole.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    base = img
    if r['art']:
        x0, y0, x1, y1 = r['art']
        pad = 14
        art = img[y0:y1, x0:x1]
        cv2.imwrite(f'{OUT}/{name}-art.png', np.dstack([art, np.full(art.shape[:2], 255, np.uint8)]))
        ah = np.zeros((H, W), bool); ah[y0 - pad:y1 + pad, x0 - pad:x1 + pad] = True
        base = wall_fill(img, ah)
        meta[name] = dict(W=W, H=H, art=r['art'])
    else:
        meta[name] = dict(W=W, H=H, art=None)
    bg = vertical_fill(base, hole)
    cv2.imwrite(f'{OUT}/{name}-bg.jpg', bg, [cv2.IMWRITE_JPEG_QUALITY, 92])
    # check sheet
    vis = img.copy(); vis[alpha < 128] = (vis[alpha < 128] * 0.35).astype(np.uint8)
    k = 700 / H; sheet = np.hstack([cv2.resize(vis, (int(W*k), 700)), cv2.resize(bg, (int(W*k), 700))])
    cv2.imwrite(f'/tmp/layers_{name}.jpg', sheet)
    print(name, 'fg px', int((alpha > 128).sum()))
json.dump(meta, open(f'{OUT}/layers.json', 'w'), indent=1)
