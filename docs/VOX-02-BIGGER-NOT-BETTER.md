# VOX-02 · "Bigger, Not Better" · Script and frame-by-frame build spec

Revision 1 · 2026-12-13 · Status: **script only, not built** (build only when Anandu says go).

This document holds everything an AI coding agent needs to build this video in this repo without asking questions. Read it top to bottom once, then build in the order of §12.

Tags: **[V]** a value checked against a repo file or project doc · **[M]** to be measured during the build (method given) · **[D]** design decision.

---

## 0. Video ID card

| Field | Value |
|---|---|
| Video ID | **VOX-02** |
| Working title | Bigger, Not Better |
| Remotion composition id | `VoxScaleRule` |
| Code folder | `src/vox2/` (new). Reuse `src/vox/VoxKit.tsx` by import, do not copy. |
| Format | 1080 × 1920, 30 fps, h264 crf 18, yuv420p (CLAUDE.md render settings, unchanged) |
| Length | **47.0 s nominal = 1410 frames.** The real length comes from the measured voiceover (§5): `end = lastWordEnd + 3.0 s`. |
| Voice | LuxTTS, saved voice `reel`, run tag `vox3`, via `luxtts-voice.yml` only (never run TTS in the sandbox) |
| Render | New workflow `.github/workflows/render-vox-scale.yml`, a copy of `render-vox-explainer.yml` (keeps the step that commits the MP4 to `renders/`, because this session cannot download GitHub artifacts) |
| Audience | Kerala homeowners, interior designers, resort and hotel owners |
| One idea | Rooms look expensive because the painting is the **right size**, not because the art is better. We size every canvas to the wall. |
| What changed from VOX-01 | New paintings (heliconia, seascape, banana leaf, figures); resort **and** home rooms; **no graph-paper grid anywhere**: backgrounds are primed linen canvas; very large type filled with real paint texture in several colours; Vox masking tricks (text behind furniture, cutouts, 3D layer spread); a scroll-stopping first frame; every painting shown with its real size; measuring graphics drawn to the inch. |

---

## 1. The hook (first 3 seconds)

The **first frame (frame 0) already carries the hook.** No fade in, no entrance animation on frame 0. Someone scrolling sees, on a still frame:

> A resort living room with a big heliconia painting. The word **HOTELS** in huge cream serif letters sits *behind* the sofa and *behind* the painting, as if painted on the wall. Caption pill: **HOTELS DON'T**.

Spoken hook, starting at frame 6: **"Hotels don't hang better art than you. They hang it bigger."**

Why it stops the scroll:
1. **It pokes at the viewer's pride.** "Than you" makes it personal, and the next line pays it off fast.
2. **It drops a myth.** "It's not the art" goes against what people assume.
3. **The masked word is unusual.** Text sitting behind a sofa doesn't look like a normal Reel overlay, so the eye stops to work it out.
4. **Each beat pays off quickly.** The word "BIGGER" is on screen by 3.7 s, and the first measurement lands by 6 s.

Back-up hooks, if you want to A/B test: "Your painting isn't wrong. It's just small." · "Why resort walls look expensive (it's one number)."

---

## 2. Story (6 beats)

| # | Beat | Time (nominal) | What the viewer learns |
|---|---|---|---|
| 1 | **Hook** | 0.0–4.5 s | Hotels hang bigger art than you do. |
| 2 | **Proof** | 4.5–14.0 s | Resort painting 54" over an 84" sofa = **64%**. A typical home: 36" over 84" = **43%**. |
| 3 | **The rule** | 14.0–22.9 s | Art spans **⅔ to ¾** of what's beneath it. The resort bedroom, spa and penthouse all obey it (71%, 61%, 69%). |
| 4 | **The fix + 3D** | 22.9–34.4 s | We size the canvas to your wall: 60" × 40" = **71%**. The room splits into 3D layers and the painting becomes part of the room. |
| 5 | **Craft** | 34.4–40.4 s | At that size you see every knife ridge. Hand-painted in Kerala, for homes and resorts. |
| 6 | **Call to action** | 40.4–47.0 s | Send us your wall width; we tell you the size. End card. |

---

## 3. Voiceover script (LuxTTS)

Read like a Vox narrator: curious, warm, slightly amused, never salesy. Keep the delivery continuous: the gaps come from the fixed pause grid, never from slow reading.

Write this as `public/audio/vox-scale/lines-vox3.json` (each line with `dur` so LuxTTS calibrates the speed; target about 2.6 words/s, as VOX-01's vox2 take showed this voice sounds natural there).

| id | Line (exactly as spoken) | Words | `dur` (s) | Beat |
|---|---|---|---|---|
| l01 | Hotels don't hang better art than you. | 7 | 2.40 | Hook |
| l02 | They hang it bigger. | 4 | 1.30 | Hook |
| l03 | This resort painting is fifty-four inches wide. | 7 | 2.60 | Proof |
| l04 | The sofa under it: eighty-four. | 5 | 1.90 | Proof |
| l05 | Sixty-four percent. | 2 | 1.20 | Proof |
| l06 | In a lot of homes, it's closer to forty. | 9 | 2.40 | Proof |
| l07 | Designers use one rule. | 4 | 1.40 | Rule |
| l08 | Art should span two-thirds to three-quarters of what sits beneath it. | 12 | 3.90 | Rule |
| l09 | Bedroom. Spa. Penthouse. Same rule. | 5 | 2.40 | Rule |
| l10 | So we size every canvas to your wall. | 8 | 2.40 | Fix |
| l11 | Sixty inches. Seventy-one percent. | 5 | 2.40 | Fix |
| l12 | Now the painting isn't hanging on the room. | 8 | 2.50 | Fix |
| l13 | It's part of it. | 4 | 1.20 | Fix |
| l14 | At that size, you see every ridge of the knife. | 10 | 3.00 | Craft |
| l15 | Hand-painted in Kerala, for homes and resorts. | 7 | 2.60 | Craft |
| l16 | Send us your wall width. We'll tell you the size. | 10 | 3.00 | CTA |

Total: 107 words.

**Pause grid** (passed to the assembler as arguments, see §12 step 3):
- Lead: **0.2 s**. The hook speaks almost immediately; VOX-01 used 0.8 s.
- Sentence gap: 0.35 s.
- Beat gap: 0.6 s, between l02/l03, l06/l07, l09/l10, l13/l14 (this one is **1.2 s**, the breath after the 3D payoff), and l15/l16.
- Tail: 3.0 s (end card hold).

**Nominal line starts:** l01 0.20 · l02 2.95 · l03 4.85 · l04 7.80 · l05 10.05 · l06 11.60 · l07 14.40 · l08 16.15 · l09 20.40 · l10 23.40 · l11 26.15 · l12 29.15 · l13 32.00 · l14 34.40 · l15 37.75 · l16 40.95. End 47.0 s.

**Number honesty check [V]:**
- Resort living: 54 ÷ 84 = 64%.
- Home (wrong): 36 ÷ 84 = 43% ("closer to forty").
- Rule: ⅔ and ¾ of 84" are 56" and 63".
- Bedroom: 54 ÷ 76 = 71%. Spa: 40 ÷ 66 = 61%. Penthouse: 66 ÷ 96 = 69%.
- Home (fixed): 60 ÷ 84 = 71%.

Sources: `claude/reel-image-generation-prompts.md` Part 3 for the resort sizes, and `src/ToT/config.ts` room R4 for the home sizes. **Every number on screen is computed from inches in code, never typed as text.**

---

## 4. Design system

### 4.1 Backgrounds: primed linen canvas (replaces the grid paper)

Component `CanvasBG` (new). **Never draw grid lines anywhere in this video.**

| Layer (bottom → top) | Source | Setting |
|---|---|---|
| 1 Base colour | – | `variant="cream"`: `#e8dfd0` · `variant="ink"`: `#1b1511` (the raw back of a canvas) |
| 2 Linen weave | `public/tot/img/linen.jpg` (2400×1200, grey linen) **[V]** | `objectFit: cover`, scale 1.15, `mixBlendMode: multiply` on cream at opacity 0.55, `soft-light` on ink at 0.35. Draw once per shot; it never moves except a 1.5% drift matching the shot's camera direction. |
| 3 Gesso unevenness | `public/weave-noise.png` **[V]** | Blurred 40 px, multiply, 0.12 opacity: large soft patches like hand-brushed primer |
| 4 Canvas edge | drawn | A 26 px darker band (multiply `#00000014`) on the left and right frame edges, like the canvas folding round a stretcher bar. Cream variant only. |
| 5 Grain | VOX-01 `Grain` | Same as VOX-01 |
| 6 Vignette | Onda `vignette` if it fits, else a radial gradient | 18% at the corners |

### 4.2 Colour

| Role | Hex | Use |
|---|---|---|
| Paper | cream `#e8dfd0` | Canvas cards, big type on dark |
| Ink | `#1b1511` | Dark canvas, body type on cream |
| Hot accent | burnt orange `#d85a30` | Caption pill, laser line, torn labels, "wrong" numbers |
| Annotation ink | emerald `#1d9e75` | Serif annotation words, "right" numbers, hand arrows on cream |
| Precision gold | `#c8a870` | Dimension lines, corner brackets, ⅔–¾ band |
| Rose | `#d4537e` | The word YOU, sticker dashes |
| Sky blue | `#378add` | One word only: **KERALA** (S16), as the single cool surprise |

**Rule:** one hot accent per shot (orange), one annotation colour (emerald or gold), everything else is photograph or canvas.

### 4.3 Type: bigger, and filled with real paint

Fonts already self-hosted in `public/fonts/vox/` **[V]**: Fraunces 400, 400 italic, 600; Work Sans 500, 600. Add **Fraunces 900** (OFL) as a woff2 from the same source. No network fonts: the render must work offline.

| Style | Font | Size at 1080 wide | Fill | Used in |
|---|---|---|---|---|
| **Wall word** (depth-masked) | Fraunces 900, caps, tracking −2% | 300–380 px | Solid cream `#f3ece0` at 92% with 6% multiply of `linen.jpg`, so it looks painted on the wall | S01 HOTELS, S02 YOU (rose), S16 HAND-PAINTED |
| **Paint word** | Fraunces 900, caps | 260–420 px | **Clipped painting texture** (`background-clip: text`) with a crop of a real painting, plus a 2 px inner shadow so the letters look like knife-cut impasto | S03 BIGGER (heliconia red), S06 64% (banana-leaf green), S08 ⅔–¾ (gold), S12 71% (emerald) |
| **Counter numerals** | Work Sans 600, tabular figures | 240–360 px | Paint-filled, as above | ratio counters |
| Caption pill | Work Sans 600 caps | **58 px** (VOX-01 used about 46: bigger, as asked) | cream on burnt orange pill | all shots |
| Annotation | Fraunces 400 lowercase / 400 italic | 64–80 px | emerald on cream, gold on dark | layer labels, "too small" |
| Dimension label | Work Sans 600, tabular | 34 px | ink on gold pill, or gold on ink pill | all measurements |

**Paint-fill texture map [V] (files exist):**
- BIGGER → `tot/img/N2.jpg` (heliconia, red and petrol), crop on the red petals.
- 64% → `tot/img/N8.jpg` (banana leaf, green).
- ⅔–¾ → `tot/img/P5.jpg` (burgundy with gold leaf), crop on the gold seam.
- 71% → `tot/img/P1.jpg` (teal knife strokes).
- KERALA → `art/c4-seascape-silver.jpg`, tinted toward sky blue.

**Outline-to-paint entrance** (Vox A "CUTS" hollow → solid): the word appears first as a 4 px outline in its colour (frames 0–3), then the paint texture wipes in left to right behind the outline over 8 frames **on twos**, then the outline fades out over 4 frames.

### 4.4 Captions

Reuse `CaptionPill` from `src/vox/VoxKit.tsx`. Changes:
- Text 58 px.
- **Pill centre at y = 1430**, not VOX-01's 1612: Instagram's caption and buttons cover the bottom ~22% (y > 1498) **[D]**.
- Text switches **1 frame before** each cut (`cutAt = at + 1`, as in VOX-01).
- Chunks of 1–3 words, never ending on a small word (VOX-01 carry rule; re-test it on every line of this script).

### 4.5 Motion rules (Vox, measured in VOX-01's reverse-engineering doc)

1. **Hard cuts only.** No dissolve, wipe, slide or blur at a cut.
2. **Overlays animate on twos** (`twos(frame)`); photographs and camera moves stay smooth at 30 fps.
3. Easing: `cubic-bezier(.22,1,.36,1)` (brand default), sampled on twos for overlays.
4. **Motion carries across cuts:** a camera push in shot N continues in the same direction in shot N+1.
5. **Punch-ins** (hard scale jump to 1.08 on the cut frame) split any shot over 1.6 s, as in VOX-01's `punchScale`. Not in S14 (the 3D hold) or S18.
6. Target **≥ 34 cuts per minute** (Vox measured 37–41), counting punch-ins. This plan has 18 shots + 12 punch-ins = 30 cuts in 47 s ≈ 38/min.

---

## 5. Masking and precision toolkit (new components)

Build these in `src/vox2/kit/`. Each one is pure: it takes a frame plus props and uses no `Math.random` or `Date.now`.

### M1 · `DepthWord`: text between the wall and the furniture (Vox B "VOX behind the cable car")
Stack: `room background plate` → **word** → `painting layer` → `foreground furniture cutout` → overlays.
- The word sits on the wall plane, so it scales and drifts with the **background** layer's parallax, not with the screen.
- The painting and furniture cutouts cover it, so parts of the letters disappear behind the sofa and the frame. That is the effect.
- Shadow: the furniture cutout casts a 20 px blurred, 25% black drop shadow down and right onto the word. This sells the depth.

### M2 · `PaintWord`: letters filled with a painting (§4.3)

### M3 · `SpotMask`: Vox "this is bad"
Everything outside a feathered rectangle (feather 30 px) drops to 55% brightness and 35% saturation over 4 frames on twos. Used to isolate a painting or a sofa.

### M4 · `Cutout`: a subject lifted out of the room onto canvas (Vox "foreground on white")
The same pixel cutout as the parallax layer, placed on `CanvasBG cream` with a soft contact shadow under it.

### M5 · `LayerSpread3D`: Vox "space them out in 3D"
Three layers (wall plate, painting, furniture) as planes inside a CSS 3D scene: `perspective: 1800px`, parent `rotateY(-32deg) rotateX(8deg)`, on `CanvasBG ink`.
- Z offsets go from 0 to `[-500, 0, +420]` px over 24 frames (eased, smooth, not on twos, because these are photos).
- Hold 18 frames.
- Return to 0 over 14 frames while the parent rotation goes back to 0, landing exactly on the S14 framing so the cut to S14 is invisible apart from the labels disappearing.
- Fallback if CSS 3D renders badly with `--gl=swangle`: fake it in 2D with `scale` + `translate` per layer and a skew of −8°.

### M6 · `BrushReveal`
Reuse the bristle-edged brush reveal from the This-or-This reel, `src/ToT/brush.ts` (CLAUDE.md mentions `src/BrushStroke.tsx`, but that file does not exist; `brush.ts` is the working one). Left to right, 20 frames.

### M7 · `MeasureKit` (the "very precise" layer, specific to our niche)
Every element below takes **inches** and a room calibration `{ppi, floorY, cx}` and converts to pixels itself.

| Element | Look | Animation (frames are relative to the element's start) |
|---|---|---|
| **LaserLevel** | 2 px line `#d85a30`, 10 px glow of the same colour at 35%, a small bright dot travelling at its head | Draws left to right across the full wall in 10 frames, smooth (a laser doesn't step). Holds, then fades over 6 frames on twos. |
| **CornerBrackets** | Four L-brackets, 36 px arms, 3 px gold stroke, at the painting's four corners | Each bracket starts 40 px outside its corner and snaps in over 4 frames on twos, landing with a 6% overshoot then settling (on twos). Order: top-left, top-right, bottom-right, bottom-left, 2 frames apart. A "tick" SFX on each landing. |
| **Crosshair** | Thin gold + at the painting centre, 60 px, with a readout pill `CENTRE 67.0 IN` below it | Pops on twos over 4 frames. The readout digits roll on twos from 0.0 to the value over 10 frames. |
| **DimLine** | Gold 2 px line, 14 px end ticks, label pill in the middle (`54 IN`) | The line grows from its centre outwards over 8 frames on twos; the ticks pop on the last frame; the label pill scales 0.6→1.0 over 4 frames. |
| **RatioCounter** | A paint-filled number + `%` (§4.3) | Counts from 0 to the target over 14 frames, **on twos**, in whole numbers, easing out. On landing: a 1-frame white flash on the digits (opacity 0.6) and a "settle" SFX. |
| **VerdictTag** | Torn label (`TornLabel` from VoxKit): orange `✕ TOO SMALL` or emerald `✓ RIGHT SIZE` | Stepped entrance, 6 frames, ±2° rotation |
| **TapeMeasure** (S17 only) | A yellow-gold tape blade with inch ticks (every inch a tick, every 12 a number), a metal hook on the left | Pulls out left to right across the screen over 18 frames, smooth, with a slight overshoot back of 6 px. Numbers on the blade are real inches at a 20 px/in scale. |

### M8 · `MacroCallout`: precision on texture
A leader line from a ridge to a label `≈ 4 MM OF PAINT`, plus two tiny parallel gold ticks across the ridge height. Draws on twos over 8 frames.

---

## 6. Assets

### 6.1 Files used (all exist in `public/`) [V]

| Key | File | Size | Shot | Role |
|---|---|---|---|---|
| RESORT_LIVING | `reel/img/living.jpg` | 1184×2612 | S01, S04, S05 | Resort living room, heliconia 54"×54" over an 84" sofa |
| RESORT_BED | `reel/img/bedroom.jpg` | 1180×2612 | S10a | Seascape 54"×32" over a 76" king bed |
| RESORT_SPA | `reel/img/spa.jpg` | 1184×2612 | S10b | Banana leaf 40"×54" over a 66" console |
| RESORT_PENT | `reel/img/penthouse.jpg` | 1196×2612 | S10c | Figures 66"×48" over a 96" sofa |
| RESORT_LOBBY | `reel/img/lobby.jpg` | 1180×2612 | S16 | Lobby, 72" canvas, lounge chairs |
| HOME_OAT | `tot/img/R4.jpg` | 2160×3840 | S02, S07, S11–S14 | Home living room, empty wall, 84" sofa (calibrated) |
| HOME_LIGHT | `tot/img/R4_light.png` | 540×960, L | S12–S14 | Window-light map laid over the painting (multiply/screen) so it sits in the room's light |
| HELICONIA | `tot/img/N2.jpg` | 1536×1024 (3:2) | S02, S07, S12–S15 | The home painting, flat. Shown at 36"×24" (wrong) and 60"×40" (right). Both are 3:2, so the image is never distorted. |
| TEX_* | `tot/img/N8.jpg`, `P1.jpg`, `P5.jpg`, `art/c4-seascape-silver.jpg` | – | type fills | §4.3 |
| LINEN | `tot/img/linen.jpg`, `weave-noise.png` | – | backgrounds | §4.1 |

**Crop rule for the 1184-wide resort images:** they are taller than 9:16. Scale to 1080 wide (×0.912), giving 2382 px tall, then crop to 1920 with the painting on the upper third line (painting centre at y ≈ 640). Record each crop's `offsetY` in `src/vox2/rooms.ts`.

### 6.2 Calibration (how inches become pixels)

**HOME_OAT [V]** (from `src/ToT/config.ts`, room R4, measured on the 2160-wide image):
- ppi 15.94, floorY 2748, cx 1058, sofa back x 389→1728 = 84", sofa back top 32".
- In 1080×1920 output (×0.5): **ppi 7.97, floorY 1374, cx 529, sofa x 194.5→864, sofa top y = 1374 − 32×7.97 = 1119.**

| Painting state | Size | Bottom edge | Output pixels (x0, y0 → x1, y1) |
|---|---|---|---|
| Wrong (S02, S07) | 36"×24" | 44" (hung too high, 12" over the sofa) | w 287, h 191 → **(385.5, 832) → (672.5, 1023)** |
| Right (S12 on) | 60"×40" | 40" (8" over the sofa) | w 478, h 319 → **(290, 736) → (768, 1055)** |

Check: 60" wide leaves 12" of the sofa on each side; the top edge is at 80"; centre 60" ✓ (eye level).

**Resort images [M]:** calibrate each image yourself, the same way ToT did:
1. Find the furniture's top edge in pixels (sofa back, headboard, console top) by sampling the luminance edge at three x positions.
2. Find its left and right ends: `ppi = (x1 − x0) / furnitureWidthIn`.
3. Cross-check: the painting's measured pixel width ÷ ppi should come out within ±3" of the doc's inches (54, 54, 40, 66). If it is off by more, **trust the doc's inches for the numbers on screen** and fit the brackets to the painting's real pixel edges, so the graphics always hug the real frame. Write all values to `src/vox2/rooms.ts` with a comment saying how each was measured.

### 6.3 Asset preparation (cutouts), done once, before animation

Same method as VOX-01's `layer-fg.png` and `layer-bg.jpg` (OpenCV GrabCut with hand-placed FG/BG rectangles, then inpaint the hole). Script: `scripts/vox2/make_layers.py`. Run it in the sandbox; it is image processing, not a model.

| Output | From | Contents | Notes |
|---|---|---|---|
| `public/vox2/living-bg.jpg` | RESORT_LIVING | Wall, floor and ceiling with **the painting and the furniture inpainted out** | Needed so a depth-masked word can sit behind them. Inpaint the painting area with the wall colour (Telea, radius 9) and then a 2× linen-grain match. |
| `public/vox2/living-art.png` | RESORT_LIVING | The painting and its frame only (rectangle crop with a 2 px feathered alpha) | |
| `public/vox2/living-fg.png` | RESORT_LIVING | Sofa, coffee table, chair, vessel (RGBA) | GrabCut. Check the sofa top edge for a halo; erode the alpha 1 px. |
| `public/vox2/oat-bg.jpg` | HOME_OAT | Wall and floor without the sofa (inpainted) | `fgSeamY` 2215 at 2160 wide [V] marks the furniture zone |
| `public/vox2/oat-fg.png` | HOME_OAT | Sofa, table, rug edge (RGBA) | |
| `public/vox2/lobby-bg.jpg`, `lobby-fg.png` | RESORT_LOBBY | Wall and canvas / lounge chairs | For S16's masked word |

The heliconia painting in the home room is composited (we place it), so it needs no cutout. Give it a **frame**: 1.25" warm-oak float frame (10 px at output), a 3 px shadow gap, and a drop shadow down and right (blur 18 px, 22% black, offset 6, 10), then multiply HOME_LIGHT over it at 40%.

---

## 7. Shot list: every frame

Times are **nominal** (from §3). In code, anchor every cut to a voice line, e.g. `cutAt('l03', 0.0)`, as VOX-01 did with `timeline.ts`, so the measured take moves everything automatically. Frame numbers below are at 30 fps from the start of the film.

Columns:
- **Frames:** start–end inclusive.
- **Camera:** the photo layer move (smooth). Punch frames are hard cuts to scale 1.08.
- **Overlays:** on twos unless marked smooth.

---

### BEAT 1 · HOOK

#### S01 · Resort living room · "HOTELS" behind the sofa · F0–F65 (0.00–2.20 s)
- **VO:** l01 "Hotels don't hang better art than you." (from F6).
- **Layers:** `living-bg` → DepthWord **HOTELS** → `living-art` → `living-fg` → captions.
- **Camera (smooth):** 3-layer parallax dolly-in, **already moving at F0** (no static start). Base drift 40 px/s down-right. Layer speeds: bg 1.0×, art 1.6×, fg 2.6× (VOX-01 reverse-engineering §3). Scale bg 1.00→1.04, art 1.00→1.05, fg 1.00→1.07 over the shot.
- **F0:** the full word HOTELS is already on screen. It is **not** animated in, because this is the thumbnail frame.
  - Fraunces 900 caps, 340 px, cream `#f3ece0` 92%.
  - Centred at x 540, baseline y 1180, so the top of the letters is around 930.
  - The painting (about y 330–820 after the crop) covers nothing of it, but the sofa (top at about y 1080 after the crop) covers the bottom ~100 px of the letters. That covered bottom is what shows the depth.
  - The caption pill shows HOTELS DON'T.
- **F0–F65:** the word drifts with the bg layer (1.0×), so the sofa slides across the letters. No other change.
- **Captions:**
  - F0: HOTELS DON'T
  - F26: HANG BETTER
  - F45: ART THAN
  - F65: YOU (1 frame before the cut)
- **SFX:** room tone with a soft low "whoomp" at F0 (−24 dB).
- **Punch:** F38, scale to 1.08 on the art + word, origin 50% 35% (on "better").

#### S02 · Home living room · "YOU" · F66–F88 (2.20–2.95 s)
- **VO:** end of l01 "…you."
- **Layers:** `oat-bg` → DepthWord **YOU** → small heliconia (36×24) → `oat-fg`.
- **Camera:** same down-right drift as S01 (motion carry), parallax as S01.
- **YOU:**
  - Fraunces 900, 380 px, **rose `#d4537e`** at 90%.
  - Centred x 540, baseline y 1200, so the sofa (top y 1119) hides the bottom of the letters.
  - On F66 it is already fully visible (hard cut, no entrance).
- **The small painting:** at (385.5, 832)–(672.5, 1023). It looks timid, with a lot of empty wall. That is the point.
- **Grade:** none. This room must look nice, just under-dressed.
- **Captions:** F66: YOU. F88: THEY HANG

#### S03 · Canvas card · "BIGGER." · F89–F134 (2.95–4.50 s)
- **VO:** l02 "They hang it bigger." (l02 starts at 2.95; "bigger" ≈ 3.55–4.10).
- **Background:** CanvasBG cream.
- **Main element:** PaintWord **BIGGER.**
  - Fraunces 900, 300 px, filled with the heliconia red crop. Centred x 540, y 880.
  - Outline-to-paint entrance: F89–F92 outline only, orange 4 px; F93–F100 paint wipes in left to right (on twos); F101–F104 the outline fades.
  - The word itself **scales 0.92 → 1.0** on twos from F89 to F99, so it feels like it pushes towards you.
- **Precision element:** a DimLine under the word spanning its exact ink width.
  - Draws F104–F111. Label pill `54 IN` at F112.
  - Then the line **stretches** to 120% width over F118–F126 (on twos) while the label rolls 54 → 60.
  - This plants "bigger = a number".
- **Captions:** F89: THEY HANG. F104: IT BIGGER. F134: THIS RESORT.
- **SFX:** a dry paper "thump" at F93; a tick at F111; a short ruler "zip" F118–F126.

---

### BEAT 2 · PROOF

#### S04 · Resort living · measuring the painting · F135–F232 (4.50–7.75 s)
- **VO:** l03 "This resort painting is fifty-four inches wide." (4.85–7.45).
- **Layers:** RESORT_LIVING as 3 layers (no word).
- **Camera:** slow push-in towards the painting, smooth, scale 1.00 → 1.06, origin at the painting centre.
- **Overlays:**
  - F135: **SpotMask** dims everything outside the painting (feather 30) over F135–F142.
  - F140: **LaserLevel** across the wall at the painting's bottom edge (y = the painting's bottom), F140–F149.
  - F150: **CornerBrackets** snap onto the painting's corners, F150–F160 (four brackets, 2 frames apart).
  - F162: **Crosshair** at the centre with readout `CENTRE 67.0 IN` (67" from the doc) [V], F162–F172.
  - F190: on "fifty-four", **DimLine** above the painting, width = the painting's pixel width, label `54 IN`, F190–F201.
- **Punches:** F175 (scale 1.08, on "painting"), F205 (back to 1.0, on "inches").
- **Captions:** F135: THIS RESORT. F160: PAINTING IS. F190: FIFTY-FOUR. F208: INCHES WIDE. F232: THE SOFA.
- **SFX:** laser hum (soft, sine 880 Hz, −30 dB) F140–F149; 4 ticks F150–F160; rolling digits F162–F172; tick at F201.

#### S05 · Resort living · measuring the sofa · F233–F296 (7.75–9.88 s)
- **VO:** l04 "The sofa under it: eighty-four." (7.80–9.70).
- **Camera:** a wider framing of the same image (scale 1.0, origin 50% 60%). The push continues in the same direction: **motion carry from S04**.
- **Overlays:**
  - The painting's DimLine `54 IN` stays, re-placed for the new framing (graphic echo).
  - The SpotMask moves to the sofa (F233–F238).
  - **DimLine 84 IN** across the sofa back, x from the sofa's left end to its right end:
    - F240–F255, drawn **left to right** (not from the centre), so it reads like a tape pulled across.
    - The label `84 IN` lands at F258, on "eighty-four".
  - A thin gold vertical connects the two line ends on each side (F262–F268), showing the overhang.
- **Punch:** F268, scale 1.08 on the sofa.
- **Captions:** F233: THE SOFA. F250: UNDER IT. F262: EIGHTY-FOUR. F296: SIXTY-FOUR.

#### S06 · Canvas card · "64%" · F297–F345 (9.88–11.50 s)
- **VO:** l05 "Sixty-four percent." (10.05–11.25).
- **Background:** CanvasBG cream.
- **Main element:** RatioCounter **64%**.
  - Work Sans 600 tabular, 360 px, filled with banana-leaf green (`N8.jpg`), centred x 540, y 820.
  - Counts 0→64 F299–F312 on twos, flash at F313.
- **Under it,** a diagram: two bars at y 1120.
  - A grey ink bar for the sofa, 84 units = **840 px wide** (10 px per inch), x 120–960, 26 px tall.
  - A gold bar for the painting, 54 units = 540 px, centred on it, drawn 30 px above.
  - Both draw F300–F310 from the centre.
  - Labels `SOFA 84` and `ART 54`, Work Sans 500, 34 px.
- **Annotation:** Fraunces italic emerald "of the sofa", 70 px, at y 1010, F314.
- **Captions:** F297: SIXTY-FOUR. F318: PERCENT. F345: IN A LOT.
- **SFX:** fast rolling ticks F299–F312; a settle chime at F313.

#### S07 · Home living room · "too small" · F346–F420 (11.50–14.00 s)
- **VO:** l06 "In a lot of homes, it's closer to forty." (11.60–14.00).
- **Layers:** HOME_OAT 3-layer, with the small heliconia (36×24).
- **Camera:** slow push, the same direction as S04 (motion carry).
- **Overlays**, a faster version of S04 + S05, the same graphics re-staged as a graphic echo:
  - CornerBrackets on the small painting, F350–F358.
  - DimLine `36 IN` above it, F358–F365.
  - DimLine `84 IN` on the sofa, F366–F375.
  - RatioCounter **43%** small (140 px, burnt orange paint fill from `N5.jpg`) to the right of the painting at x 800, y 900, counting F376–F389.
  - The Vox "this is bad" moment, F392:
    - SpotMask darkens the room except the painting.
    - Fraunces 400 white "too" + **"small"** at 96 px, the word "small" on an orange highlight box, at y 640.
    - A HandArrow from the word to the painting, drawn F394–F404.
  - VerdictTag `✕ TOO SMALL` torn label at F398, bottom-right of the painting.
- **Punch:** F390 (scale 1.08 on the painting, on "forty").
- **Captions:** F346: IN A LOT. F366: OF HOMES. F378: IT'S CLOSER. F395: TO FORTY. F420: DESIGNERS USE.
- **SFX:** ticks; a low soft "mismatch" thud at F392 (−22 dB, never a cartoon buzzer).

---

### BEAT 3 · THE RULE

#### S08 · Canvas card · "ONE RULE" · F421–F474 (14.00–15.80 s)
- **VO:** l07 "Designers use one rule." (14.40–15.80).
- **Background:** CanvasBG **ink** (format alternation: dark after light).
- **Elements:**
  - A TornLabel (orange, cream Fraunces 600 caps 46 px) "THE DESIGNER'S RULE", at y 560, F425.
  - PaintWord **⅔ – ¾**: Fraunces 900, 320 px, filled with gold leaf (`P5.jpg` gold seam), centred y 900. Outline-to-paint F432–F448.
- **Punch:** F455, scale 1.08 on the fraction.
- **Captions:** F421: DESIGNERS USE. F445: ONE RULE. F474: ART SHOULD.

#### S09 · Canvas card · the rule diagram · F475–F602 (15.83–20.07 s)
- **VO:** l08 "Art should span two-thirds to three-quarters of what sits beneath it." (16.15–20.05).
- **Background:** CanvasBG cream.
- **Elements**, a sofa drawn as a single ink line (the Vox explainer-graphic format):
  - Sofa line drawing, 840 px wide (10 px/in), x 120–960, seat at y 1260, back at y 1100. Stroke 5 px ink, draw-on F478–F496 on twos.
  - **Band:**
    - Gold translucent (35%) vertical band from x = 540 − 280 to 540 + 280 (⅔ = 56" = 560 px) and a lighter band out to ±315 (¾ = 63"). Both grow from the centre F500–F512.
    - Labels above: `⅔ = 56 IN` and `¾ = 63 IN`, gold pills, F514.
  - **The painting rectangle:** a heliconia crop as a rectangle on the wall above the sofa.
    - F520–F560 (smooth), its width animates **from 36" (360 px, too small; the frame outline is orange) to 60" (600 px, inside the band; the outline turns emerald)**. Height keeps 3:2.
    - At the moment it enters the band (width ≥ 560 px), the band flashes once (1 frame, +20% opacity) and a tick sounds.
  - A RatioCounter (small, 120 px) by the painting follows its width live: 43 → 71%.
- **Punch:** F560 (scale 1.08, centred on the painting); a second at F585.
- **Captions:** F475: ART SHOULD. F498: SPAN. F512: TWO-THIRDS. F540: TO THREE-QUARTERS. F575: OF WHAT SITS. F592: BENEATH IT. F602: BEDROOM.

#### S10 · Resort montage, three rooms, one rule · F603–F686 (20.10–22.87 s)
- **VO:** l09 "Bedroom. Spa. Penthouse. Same rule." (20.40–22.80).
- **Three hard cuts**, each about 0.9 s.
- **Same layout in all three (graphic echo):**
  - The room fills the frame, smooth push-in towards the painting (1.00→1.05), always the same direction.
  - CornerBrackets snap onto the painting within the first 6 frames.
  - A RatioCounter sits in the **same screen spot**: x 800, y 280, 150 px, emerald paint fill.
- **Shots:**
  - **S10a · F603–F630:** RESORT_BED. Counter → **71%**. Small label `54 × 32 IN · OVER 76 IN BED`.
  - **S10b · F631–F658:** RESORT_SPA. Counter → **61%**. `40 × 54 IN · OVER 66 IN CONSOLE`.
  - **S10c · F659–F686:** RESORT_PENT. Counter → **69%**. `66 × 48 IN · OVER 96 IN SOFA`. At F668, a TornLabel `SAME RULE.` (orange) slams in at the centre (stepped, 4 frames).
- **Counter timing:** counts over 10 frames per shot (faster than S06) and **starts from the previous shot's value** (71 → 61 → 69), so the number rolls across the cuts. This is the motion-carry device applied to a number.
- **Captions:** F603: BEDROOM. F631: SPA. F659: PENTHOUSE. F672: SAME RULE. F686: SO WE SIZE.
- **SFX:** one shutter-like "clack" on each cut; ticks under the counter.

---

### BEAT 4 · THE FIX + 3D

#### S11 · Home living room · planning the canvas · F687–F773 (22.90–25.77 s)
- **VO:** l10 "So we size every canvas to your wall." (23.40–25.80).
- **Layers:** HOME_OAT 3-layer, **empty wall**. The small painting is gone at the hard cut, so the empty wall is the "before" state.
- **Camera:** gentle push (1.00→1.03).
- **Overlays:**
  - F690: LaserLevel at the planned bottom edge, 40" (y 1055), F690–F699.
  - F700: a second LaserLevel, vertical, at cx 529, F700–F709 (centre line).
  - F712: a **dashed outline** of the planned 60×40 canvas at (290, 736)–(768, 1055), gold, dash 18/12 px, drawn round its perimeter on twos F712–F730.
  - F732: DimLines `60 IN` (above) and `40 IN` (right side), F732–F745.
  - F748: a clearance DimLine (vertical) from the sofa top (y 1119) to the canvas bottom (y 1055), label `8 IN`, F748–F756.
  - **Size check (scale reference):** F758, a thin ink line drawing of a standing person, **64" tall = 510 px**, feet on floorY 1374, at x 40–190 (wall plane, left of the sofa), with the label `5'4"`. It draws on F758–F772. It shows how big 60" really is next to a body.
- **Punch:** F735 (scale 1.08, origin 50% 45%).
- **Captions:** F687: SO WE SIZE. F708: EVERY CANVAS. F735: TO YOUR WALL. F773: SIXTY INCHES.
- **SFX:** laser hums; a pencil-on-plaster scratch under the dashed outline; ticks.

#### S12 · Home living room · the painting arrives · F774–F857 (25.80–28.57 s)
- **VO:** l11 "Sixty inches. Seventy-one percent." (26.15–28.55).
- **Layers:** HOME_OAT 3-layer + heliconia 60×40 at (290, 736)–(768, 1055), framed (§6.3), with HOME_LIGHT multiplied over it.
- **Overlays:**
  - F774–F793: **BrushReveal** of the painting inside the dashed outline, left to right. The dashed outline fades on twos as the paint passes it.
  - F796: the dimension lines from S11 re-snap to the painting's real frame edges (2 frames).
  - F800: RatioCounter **71%**: 220 px, teal-knife paint fill (`P1.jpg`), at x 820, y 560, counting 43 → 71 F800–F813 (it starts at 43 on purpose: "from your room to ours").
  - F816: VerdictTag `✓ RIGHT SIZE`, emerald torn label, under the counter.
  - The 5'4" person line stays, at 60% opacity.
- **Punch:** F830 (scale 1.08 on the painting).
- **Captions:** F774: SIXTY INCHES. F800: SEVENTY-ONE. F818: PERCENT. F857: NOW THE PAINTING.
- **SFX:** a long soft brush swish F774–F793; ticks; a warm confirm chime at F813.

#### S13 · 3D layer spread · F858–F949 (28.60–31.67 s)
- **VO:** l12 "Now the painting isn't hanging on the room." (29.15–31.65).
- **Component:** LayerSpread3D (M5) with three layers from the finished home room: `oat-bg` (wall), the painting (framed), `oat-fg` (sofa and table), on CanvasBG ink.
- **Timing:**
  - F858: the room appears flat and whole (looks like the S12 end frame, minus overlays). This is a hard cut that **looks like no cut**, which is Vox's smoothness trick.
  - F860–F884: the parent rotates to `rotateY(-32deg) rotateX(8deg)` and the layers separate in Z to −500 / 0 / +420 (smooth, eased).
  - F872, F878, F884: serif emerald-on-dark labels pop on twos with HandArrows: "the wall", "the painting", "your sofa" (Fraunces 400 lowercase, 70 px, gold arrows).
  - F885–F902: hold; the camera orbits slowly (rotateY −32 → −26).
  - F903–F916: everything collapses back to flat, rotation to 0. The labels fade on twos.
  - F917–F949: flat, and the 3-layer parallax dolly begins (this is S14's first motion, started early so S14 is a motion carry).
- **Captions:** F858: NOW THE PAINTING. F890: ISN'T HANGING. F915: ON THE ROOM. F949: IT'S PART.
- **SFX:** a low airy "whoosh" F860–F884 (Z spread); a soft reverse whoosh F903–F916.

#### S14 · Home living room · the 3D hold (breathe) · F950–F1031 (31.67–34.40 s)
- **VO:** l13 "It's part of it." (32.00–33.20), then 1.2 s of breath.
- **Camera:** full 3-layer parallax dolly-in, the slowest move in the film. Base drift 28 px/s, speeds bg 1.0×, art 1.6×, fg 2.6×. Scale bg 1.00→1.03, art 1.00→1.045, fg 1.00→1.07. Total movement stays ≤ 6%, so no inpainted area shows.
- **Rack focus** on the cut frame: F950–F957, blur 10 → 0 px on all layers (Vox B's "SEE IT?").
- **Masked reveal (Vox "Paral"-behind-the-tree):**
  - The words **PART OF IT.** (Fraunces 900, 200 px, cream 85%) are written on the **wall plane** under the painting, baseline y 1110.
  - At F950 the sofa cutout covers them.
  - As the foreground layer drifts down and right faster than the wall (parallax), the letters are uncovered from the left, F955–F1000.
  - No animation on the text itself: **only the parallax reveals it.**
- **No other overlays. No punch-ins.**
- **Captions:** F950: IT'S PART. F975: OF IT. Pill hidden from F1000 (breath). F1031: AT THAT SIZE.
- **SFX:** room tone, music bed swells 2 dB.

---

### BEAT 5 · CRAFT

#### S15 · Macro on the paint · F1032–F1121 (34.40–37.40 s)
- **VO:** l14 "At that size, you see every ridge of the knife." (34.40–37.40).
- **Image:** HELICONIA (`N2.jpg`) scaled ×4 (a 1536 px image to about 6100 px: some softness is fine and reads as macro depth), framed on a petal edge with ridges.
- **Camera:** slow lateral pan left to right, 60 px over the shot, smooth. Add a **raking light sweep**: a 400 px wide soft white gradient band (screen, 18%) crosses the frame diagonally F1040–F1100, so the ridges catch light.
- **Overlay:** MacroCallout `≈ 4 MM OF PAINT`, F1070–F1078, pointing to a ridge.
- **Punch:** F1080 (scale 1.08, origin on the callout).
- **Captions:** F1032: AT THAT SIZE. F1060: YOU SEE. F1078: EVERY RIDGE. F1100: OF THE KNIFE. F1121: HAND-PAINTED.
- **SFX:** a palette-knife scrape (soft) F1040–F1100.

#### S16 · Resort lobby · "HAND-PAINTED" behind the chairs · F1122–F1210 (37.40–40.35 s)
- **VO:** l15 "Hand-painted in Kerala, for homes and resorts." (37.75–40.35).
- **Layers:** `lobby-bg` → DepthWord **HAND-PAINTED** (Fraunces 900, 170 px, two lines "HAND-" / "PAINTED", cream 92%, baseline y 1130 and 1290, behind the lounge chairs) → the lobby canvas → `lobby-fg`.
- **Camera:** 3-layer parallax dolly, the same direction as the film's other pushes.
- **Second word:** **KERALA** at F1150. PaintWord in **sky-blue seascape texture**, 160 px, at y 300, outline-to-paint F1150–F1162.
- **Label:** the line "for homes & resorts" in Fraunces italic emerald 72 px at y 470, F1175.
- **Punch:** F1180.
- **Captions:** F1122: HAND-PAINTED. F1150: IN KERALA. F1175: FOR HOMES. F1192: AND RESORTS. F1210: SEND US.

---

### BEAT 6 · CALL TO ACTION

#### S17 · Canvas card · tape measure CTA · F1211–F1320 (40.37–44.00 s)
- **VO:** l16 "Send us your wall width. We'll tell you the size." (40.95–43.95).
- **Background:** CanvasBG cream.
- **Elements:**
  - F1214–F1232: **TapeMeasure** pulls across the frame at y 760. The blade reads 0 to 48 inches at 20 px/in.
  - F1236: Fraunces 900 ink **YOUR WALL** (180 px) at y 560, and an orange torn label `WIDTH →` at y 900.
  - F1268: on "we'll tell you", the tape blade's numbers **roll** to a read-out `→ 60 × 40 IN` (gold DimLine pill, 60 px text) at y 1060.
  - F1285: a contact line, Work Sans 600, 52 px, ink: `WhatsApp 90377 90012`, at y 1200.
- **Punch:** F1265.
- **Captions:** F1211: SEND US. F1230: YOUR WALL WIDTH. F1268: WE'LL TELL YOU. F1290: THE SIZE. F1320: (pill hides).
- **SFX:** tape pull "zzzip" F1214–F1232, a click at the end; a tick at F1268.

#### S18 · End card · F1321–F1409 (44.03–47.00 s)
- **Background:** CanvasBG ink.
- **Elements:**
  - F1321: the wordmark **WALL DECORES** (Fraunces 600, caps, tracking +18%, 92 px, cream), centred y 860. Stepped entrance over 6 frames.
  - F1327: `Artisan · Collectives` (Fraunces italic 44 px, gold) at y 940.
  - F1333: the gold sticker treatment from the VOX-01 doc: a thin rose dashed line under the wordmark, drawn on twos.
  - F1340: `walldecores.com · @wall_decores_artisan · 9037790012` (Work Sans 500, 34 px, cream 80%) at y 1040.
  - Hold to F1409. No caption pill.
- **SFX:** music resolves on a held chord, a soft tail.

---

## 8. Shot and cut summary

| Shot | Frames | Format | Device |
|---|---|---|---|
| S01 | 0–65 | Resort photo, 3D | Depth-masked word, thumbnail frame |
| S02 | 66–88 | Home photo, 3D | Depth-masked word (rose) |
| S03 | 89–134 | Canvas card | Paint-filled word + dimension line |
| S04 | 135–232 | Resort photo | Laser, brackets, crosshair, 54 IN |
| S05 | 233–296 | Resort photo | 84 IN, motion carry |
| S06 | 297–345 | Canvas card | 64% counter + bar diagram |
| S07 | 346–420 | Home photo | "too small" spot mask, 43% |
| S08 | 421–474 | Dark canvas | Torn label, ⅔–¾ gold paint |
| S09 | 475–602 | Canvas card | Rule band, painting grows into it |
| S10a–c | 603–686 | Resort photos | Rolling counter across cuts |
| S11 | 687–773 | Home photo | Laser layout, dashed canvas, 5'4" scale person |
| S12 | 774–857 | Home photo | Brush reveal, 71%, ✓ |
| S13 | 858–949 | Dark canvas, 3D | Layer spread |
| S14 | 950–1031 | Home photo, 3D | Parallax hold, text revealed by parallax |
| S15 | 1032–1121 | Macro | Raking light, 4 mm callout |
| S16 | 1122–1210 | Resort photo, 3D | Depth-masked word + KERALA paint word |
| S17 | 1211–1320 | Canvas card | Tape measure CTA |
| S18 | 1321–1409 | Dark canvas | End card |

Format alternation (Vox device 5): photo → photo → card → photo → photo → card → photo → dark → card → photos → photo → photo → dark 3D → photo → macro → photo → card → dark. There are never three cards in a row.

---

## 9. Audio

- **Voice:** LuxTTS `reel`, tag `vox3`, lines file `public/audio/vox-scale/lines-vox3.json`. Dispatch:
  `gh api repos/ANANDUSIMON/wall-decores-motion/actions/workflows/luxtts-voice.yml/dispatches -f ref=main -f "inputs[voice]=reel" -f "inputs[lines_file]=public/audio/vox-scale/lines-vox3.json" -f "inputs[steps]=12" -f "inputs[run_tag]=vox3"`
  Check first that `public/audio/voices/reel/vox3/` doesn't already exist on origin (the workflow's commit step conflicts if it does).
- **Assembly:** `scripts/voiceover/assemble_vox.py`, generalised to take `--lead 0.2 --gap 0.35 --beat 0.6 --beat-after l13=1.2 --tail 3.0 --out-dir public/audio/vox-scale --timeline src/vox2/timeline.ts`. Keep the existing VOX-01 call working (same defaults).
- **Bed:** the same self-synthesised pad as VOX-01 (no licence issues), ducked under the voice. It lifts 2 dB in the S14 breath and resolves on the end card.
- **SFX:** synthesise in the assembler, so everything is in one file and the timing comes from `timeline.ts`: ticks, laser hum, ruler zip, brush swish, knife scrape, chime, thud, whooshes. Each is placed at the frame listed in §7 and sits −18 to −26 dB under the voice.
- **Loudness:** voice −16 LUFS, mix about −15 LUFS, true peak ≤ −1.5 dBTP.
- **Rule:** never put a SFX hit on top of a stressed number word. Ticks land between syllables, and the counter's landing chime sits after the spoken number.

---

## 10. Quality checks (run before showing a preview)

1. **No grid lines** anywhere: grep the code for `GridPaper` (it must not be imported in `src/vox2/`).
2. **Numbers:** every on-screen inch or percentage comes from `rooms.ts` inches through one `pct(w, furnW)` function. Check it gives 64, 43, 71, 61, 69, 71.
3. **Measurements line up:** stills at F200 (S04), F270 (S05), F380 (S07), F750 (S11), F820 (S12). The brackets must touch the painting frame corners within 3 px; the dimension lines must match the edges.
4. **Depth masks:** stills at F0, F70, F960, F990, F1140. The letters must be visibly covered by the furniture with a clean edge (no halo), and the word must move with the wall, not the screen.
5. **Hook frame:** export F0 as a PNG; the hook must read without sound and without motion.
6. **Captions:** inside y 1380–1480; never cover a painting or a measurement; switch 1 frame before each cut; never end on a small word.
7. **Safe zones:** nothing important above y 210, below y 1498 (except the end card's contact line, which is at 1040), or within 120 px of the right edge.
8. **Cut rate:** count hard cuts + punches ≥ 34/min with a frame-difference count (VOX-01 method: threshold 12 on 270×480 frames), because the skill's detector misses punch-ins.
9. **Steps:** overlays change only on even frames; photographs change every frame.
10. **Audio:** loudness as in §9; `verify` that the voice starts by 0.25 s.
11. **Preview first:** a half-resolution preview with audio in the sandbox (`.vox-preview/` entry, never committed) goes to Anandu **before** anything is pushed to GitHub.

---

## 11. Open items for Anandu

1. **Hook wording:** keep "Hotels don't hang better art than you" or pick a back-up from §1.
2. **The home painting:** the heliconia (`N2.jpg`) is the proposed hero. Any finished painting from the studio can replace it if it is 3:2 (or the sizes in §6.2 must be recomputed).
3. **The 5'4" scale person in S11–S12:** keep, or drop if it feels busy.
4. **The WhatsApp number on screen in S17:** confirm you want it there as well as on the end card.
5. **Length:** 47 s. For a tighter Reel (about 35 s), cut S08 and l07, shorten S09 to "Two-thirds to three-quarters", and drop l12–l13 (the 3D spread stays, silent).

---

## 12. Build order (when approved)

1. **Assets:** run `scripts/vox2/make_layers.py` to make the cutouts in §6.3, and check each with a contact sheet. Calibrate the resort images (§6.2) into `src/vox2/rooms.ts`.
2. **Voice:** write `lines-vox3.json`, dispatch LuxTTS (`vox3`), wait, pull.
3. **Assemble:** generalise and run `assemble_vox.py`, which writes `src/vox2/timeline.ts` with the measured cuts.
4. **Kit:** build the `src/vox2/kit/` components (M1–M8) and `CanvasBG`, `PaintWord`. Check each one as a still first.
5. **Shots:** build `src/vox2/VoxScaleRule.tsx`, one shot at a time, in §7 order. Register `VoxScaleRule` in `src/Root.tsx` (1080×1920, 30 fps, duration from timeline, `withAudio: true`).
6. **Checks:** run §10 on stills, then a half-resolution preview with audio. **Send it to Anandu and wait for approval.**
7. **Render:** after approval, add `render-vox-scale.yml` (a copy of `render-vox-explainer.yml`, renamed composition and output, keeping the commit-to-`renders/` step); commit and push; dispatch via REST (`gh api …/dispatches`, since GraphQL is blocked); poll; `git pull`; copy to `out/`; ffprobe (1080×1920, 30 fps, about 47 s, AAC present); deliver.
