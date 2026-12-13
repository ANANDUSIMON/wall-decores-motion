#!/usr/bin/env python3
"""Pre-shape every Malayalam string ColourStoryML displays into vector glyph outlines
(HarfBuzz shaping + fontTools outline extraction, Baloo Chettan 2 Bold/ExtraBold).

Why: GitHub Actions' headless-Chromium build does not shape this custom web font's
Malayalam text correctly (confirmed: identical code renders fine in one local Chromium
build, blank/broken in Remotion's own CI-downloaded build) — a browser-text-shaping
difference between builds, not a font-loading bug. Baking the shaping into static SVG
<path> data removes browser text-shaping from the picture entirely: the same vector
paths render identically on any renderer.

Writes:
  src/HookStoryML/glyphs.json  — {"<text>|<weight>": {glyphs:[{d,x,y}], width, ascent, descent, upem}}
  src/HookStoryML/widths.json — {"<text>": width-at-100px}  (same semantics as before, for beatSize())
"""
import json, re
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT = {
    700: "public/colour-ml/fonts/BalooChettan2-Bold.ttf",
    800: "public/colour-ml/fonts/BalooChettan2-ExtraBold.ttf",
}
_tt_cache = {}


def get_tt(weight):
    if weight not in _tt_cache:
        _tt_cache[weight] = TTFont(FONT[weight])
    return _tt_cache[weight]


def shape_text(text, weight):
    path = FONT[weight]
    face = hb.Face(hb.Blob.from_file_path(path))
    font = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {})

    tt = get_tt(weight)
    glyph_order = tt.getGlyphOrder()
    glyph_set = tt.getGlyphSet()
    upem = tt["head"].unitsPerEm
    ascent = tt["hhea"].ascender
    descent = tt["hhea"].descender  # negative

    cursor_x = 0.0
    glyphs = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        gname = glyph_order[info.codepoint]
        base_pen = SVGPathPen(glyph_set)
        pen = TransformPen(base_pen, (1, 0, 0, -1, 0, 0))  # flip y: font-space (y-up) -> SVG-space (y-down)
        glyph_set[gname].draw(pen)
        d = base_pen.getCommands()
        if d:
            glyphs.append({"d": d, "x": round(cursor_x + pos.x_offset, 1), "y": round(-pos.y_offset, 1)})
        cursor_x += pos.x_advance
    return {"glyphs": glyphs, "width": round(cursor_x, 1), "ascent": ascent, "descent": descent, "upem": upem}


src = open("src/HookStoryML/config.ts", encoding="utf-8").read()
beat_lines = sorted({l for m in re.finditer(r"lines: \[(.*?)\]", src) for l in re.findall(r'"(.*?)"', m.group(1))})
entries = [(l, 800) for l in beat_lines]
# End-card text (ColourStoryML.tsx EndType component) — not extractable by the same regex
# (plain JSX text, not a config.ts array), so listed explicitly; keep in sync with that file.
entries += [
    ("നിങ്ങളുടെ ചുമരിന്", 700),
    ("ജീവൻ നൽകാൻ,", 800),
    ("ഇന്നുതന്നെ മെസ്സേജ് ചെയ്യൂ!", 800),
    ("വാൾ ഡെക്കോർസ്!", 800),
]

out = {}
widths100 = {}
for text, weight in entries:
    shaped = shape_text(text, weight)
    out[f"{text}|{weight}"] = shaped
    widths100[text] = round(shaped["width"] / shaped["upem"] * 100, 1)

json.dump(out, open("src/HookStoryML/glyphs.json", "w", encoding="utf-8"), ensure_ascii=False)
json.dump(widths100, open("src/HookStoryML/widths.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(entries), "entries shaped ->", len(json.dumps(out)), "bytes")
