#!/usr/bin/env python3
"""Measure every headline line in src/ColourStoryML/config.ts with HarfBuzz (real Malayalam
shaping, Baloo Chettan 2 @ wght 800) and write widths at 100px to widths.json."""
import json, re, uharfbuzz as hb
face = hb.Face(hb.Blob.from_file_path("public/colour-ml/fonts/BalooChettan2-VF.ttf")); font = hb.Font(face); font.set_variations({"wght": 800})
def width(s):
    b = hb.Buffer(); b.add_str(s); b.guess_segment_properties(); hb.shape(font, b, {})
    return round(sum(p.x_advance for p in b.glyph_positions) / face.upem * 100, 1)
src = open("src/ColourStoryML/config.ts", encoding="utf-8").read()
lines = sorted({l for m in re.finditer(r"lines: \[(.*?)\]", src) for l in re.findall(r'"(.*?)"', m.group(1))})
json.dump({l: width(l) for l in lines}, open("src/ColourStoryML/widths.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(lines), "lines measured")
