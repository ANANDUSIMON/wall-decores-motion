# Vox Style: Reverse Engineering, Spec and Storyboard for Wall Decores

Revision 1 · 2026-12-13 · Source: two Vox vertical videos you supplied (A: "How does Vox make their cuts look so smooth", 20.5s; B: "How Vox makes images look like videos", 37.4s), both 1080x1920, 23.98 fps, VP9, re-encoded by YouTube.

Evidence tags: **[M]** measured from pixels/audio · **[O]** observed in frames · **[I]** inferred · **[D]** design decision for our video (not something Vox does).

How it was measured: every frame extracted (491 + 896), per-frame difference series for cut/hold detection, consecutive-frame strips around ~28 cuts, template-tracking and optical flow on layer patches, full-resolution colour sampling, ebur128 loudness, and the newly installed `reverse-engineering-video` skill (`revideo analyze`) as a cross-check on cuts, palette and rhythm.

---

## 1. The finding in one paragraph

Vox's "smooth" look is not made by transitions. There are **no dissolves, wipes or blurs at any cut [M]**: 14 of 14 detected transitions in A and 23 of 23 in B are hard cuts. The smoothness comes from **continuity across the cut**: (1) captions sit in one fixed screen position and often start one frame before the cut, so the eye never leaves them; (2) a moving object is cut mid-motion, at its peak speed, so the motion carries through; (3) the same graphic idea is re-staged in a new shot (a cyan diamond appears in the corner right after a cut); (4) narration runs continuously underneath and the picture is cut to the words. On top of that, **overlay animation is "stepped" (held for 2 frames, so 12 fps inside a 24 fps film) [M]**, which gives the hand-made, tactile feel. The "images look like video" trick (B) is a **parallax 2.5D camera move on a still photo**, cut into 3 depth layers, which maps directly onto a painting hung in a room.

---

## 2. Edit anatomy (measured)

| Property | Video A (cuts) | Video B (parallax) |
|---|---|---|
| Length | 20.48s | 37.37s |
| Shots (tool / manual) | 15 / 11 | 24 / 22 |
| Cuts per minute | 41 | 37 |
| Average shot length | 1.37s (manual 1.86s) | 1.56s (median 1.27s) |
| Shortest / longest | 0.25s / 3.96s | 0.33s / 6.17s |
| Transition types | 100% hard cut | 100% hard cut |
| Hook (first cut) | 1.88s | 6.17s (one long hero shot, no cut in first 3s) |
| Near-duplicate frames (diff < 0.3) | 23% | 40% (more stepped animation) |
| Loudness | -17.8 LUFS, true peak -3.4 dBTP, LRA 2.5 | -19.6 LUFS, true peak -0.3 dBTP, LRA 4.6 |
| Cuts landing on music beat | n/a | 30% at ~71 BPM, so **cuts follow speech, not music** |

Pacing curve (cuts per 5s window): A `[3,4,1,6,0]`, B `[0,3,5,5,1,5,3,1]`. Both open with a calm hook, rise to a dense middle (5 cuts/5s), then **breathe on a long final shot** (A ends with 0 cuts; B holds a 4.1s talking-head/payoff shot at 21s and a 2.1s shot to the end).

### 2.1 The seven cut devices

1. **Hard cut, one frame, no effect.** Confirmed by strips at A f45, 88, 152, 185, 225, 320, 360, 405, 441, 471 and B f46, 148, 174, 204, 244, 297, 316, 374, 392, 412, 429, 474, 508, 607, 625, 665, 705, 799.
2. **Caption bridge.** The caption pill stays in the same position and its text often changes one frame *before* the picture cuts (A: "SET YOUR KEYFRAMES" f151, cut f152; "FIRST OBJECT" f185, cut f186; "IN AND OUT." f225, cut f226). The caption leads the cut by 1 frame [M].
3. **Motion carry.** A moving object (yellow circle, cyan square) is cut while at peak velocity and picked up mid-motion in the next shot. The tutorial's own point: cut at the peak of the velocity curve [O].
4. **Graphic echo.** A graphic seen in shot N reappears in the corner of shot N+1 (cyan diamond after the f185 cut) [O].
5. **Alternation.** Dark animated explainer graphic ↔ phone-filmed screen recording ↔ photo/collage. The format changes at nearly every cut, but position of caption and rhythm of speech stay fixed [O].
6. **Punch-in or rack-focus on the cut frame** (B): blur-to-sharp at ~2.0s ("SEE IT?"), small push/scale on a few cut frames [O].
7. **Long hold to breathe.** One 4s+ shot after the densest stretch [M].

### 2.2 Stepped animation ("on twos") [M]

Frame-difference series alternate zero and non-zero on every other frame during overlay animation:

- B f41–52: `15.0, 0.0, 29.2, 0.0, 38.1, 0.0, 29.1, 0.0, 16.8, 0.0, 15.4`
- B f198–208: `0.0, 24.9, 0.2, 31.6, 0.1, 38.1, 0.1, 69.3, 0.0, 9.7`
- A f12–30 ("CUTS" outline to solid): `0.1, 7.2, 0.1, 4.5, 0.0, 3.3, 0.0, 1.4 …` (magnitudes decay = ease-out, but only every 2nd frame changes)

So: animate overlays (titles, labels, arrows, caption entrances) at **12 fps inside the 24/30 fps timeline**, with a normal ease curve sampled every 2nd frame. The photo/camera move underneath stays **smooth at full frame rate** (the strips show no stepping on the photo parallax). This split, stepped graphics over smooth photography, is the Vox signature.

---

## 3. The 2.5D parallax recipe (Video B)

What the video does, in order [O]:
1. Hero photo (cable car over mountains) with a slow diagonal camera drift, a rack-focus blur-to-sharp at ~2s.
2. Shows the *flat* version ("this is bad", darkened/desaturated, orange highlight box, hand-drawn curved arrow).
3. Names the layers on white-background cutouts: **foreground / midground / background** in blue serif with hand-drawn arrows.
4. Shows the layer stack (Photoshop panel), fills hidden areas with clone stamp (a white blob, then cloned-in mountain).
5. Spreads the layers in 3D Z (After Effects 3D layers, Z positions such as `776, 960, -1500`), then moves the camera: slow dolly in, which "immerses" the viewer.

Measured on the hero shot, f66–f139 (3.0s), tracked at 270px width and scaled up [M, moderate confidence]:

| Layer | Travel (at 1080w) | Direction | Note |
|---|---|---|---|
| Midground (cable car) | ~108 px over 3.0s | down-right | high match confidence (0.8–0.97) |
| Background (mountains) | ~65 px over 3.0s | down-right, same direction | ratio ≈ 0.6 of midground |
| Foreground (rock) | not reliable | – | patch match confidence fell to 0.45–0.69 (repetitive rock texture), so **we do not quote a number** |

Layers move the same way at different speeds (nearer = more), with a gentle zoom (scale 0.97–1.0 across tracked windows) that reads as a dolly. Design values for us **[D]**: background 1.0x, midground 1.6x, foreground 2.6x of a base drift of ~40 px/s at 1080 wide, plus 3–5% total scale growth over the shot, ease-in-out (never linear), and a maximum total scale/parallax of ~6% so no hidden-area hole is revealed (this is why Vox needs clone-stamp only on bigger moves).

---

## 4. Styling bible (what the frames show)

### 4.1 Colour (sampled at full resolution)
- Vox A: dark panel `#161616`–`#1E1E1E` (39% of frame), paper `#DAD8D3`, caption pill red `#DD2020`, cyan velocity curve, yellow sticker, blue-violet clip bars.
- Vox B: paper white `#F0F0F1`, near-black `#171616`, sky `#B6CBD3`, rock `#BAA289`, torn-label orange `#FC530E`, serif annotation blue `#588AAB`, caption pill `#302C29` at ~65% opacity with white text.
- Rule that matters more than the hexes: **one hot accent (red or orange) for labels and captions, one cool annotation ink (blue), everything else neutral paper/black/photo.**

### 4.2 Type
- Captions: condensed bold sans, all caps, white, in a rounded pill, bottom-centre, 1-3 words per chunk, median caption hold 0.75s in A [M]. A uses a solid red pill; B uses a dark translucent pill.
- Titles: light/regular **serif** (Vox's own is a Tiempos-like serif) with **letter-spaced white caps** on dark slides ("CUTTING THE CURVE"). Italic serif for the emphasised word ("*effect*").
- Annotation words ("foreground", "midground"): serif, lowercase, annotation blue, never bold.
- Hierarchy trick: outline-to-solid fill on a keyword ("CUTS" hollow → solid) and a single coloured word inside a serif line ("SMOOTH" in blue).

### 4.3 Layer furniture
- **Torn-paper label**: orange rectangle with ragged edges and a small diamond cut-out, light serif text ("from vox", "Look at this / Vox / Animation"), slight rotation.
- **Hand-drawn arrow**: single curved stroke with an open arrowhead, drawn on (stroke reveal) on twos, in yellow on dark or ink on white.
- **Highlight box**: orange/yellow rectangle behind a word (marker-pen look).
- **Cutout on white**: isolated subject on pure white with soft shadow-less edge for layer explanations.
- **Texture**: faint graph-paper grid on cream (intro of A), 1-2% film grain on dark panels, scratched/dusty overlay on the CLIP slide.
- **Sticker**: the logo as a yellow sticker with a red dashed line, slightly off-axis.

### 4.4 Camera and screen
- Screen-recording shots are **filmed off a monitor with a phone**, with slight perspective and zoom-ins, not clean captures [O]. The tool tags these "handheld", which confirms the hand-held feel. (The tool's per-shot camera labels, such as "pan_right+tilt_down", are mostly zooms into screens, not real pans.)
- Zoom-ins land on the exact UI element being named, at the moment it is named.

### 4.5 Sound
- Continuous narration, no silence gaps, level -18 to -20 LUFS with 2.5-4.6 LU range [M]. Music bed ≈ 71 BPM, quiet; cuts follow speech, not the beat.
- Our narration plan (continuous, §3A pause grid) already matches this. Keep it.

---

## 5. Skill audit (what we have, and where each is used)

| Need in this video | Skill / library | Status |
|---|---|---|
| Frame-level teardown, cuts, palette, rhythm, replica scoring | `reverse-engineering-video` (**newly installed**, MIT, runs locally, no telemetry) | installed; `revideo compare` to score our render against Vox |
| Method for layer-by-layer reading and diffing | `reverse-any-video` (HyperFrames, Pro-gated) | method only; not run (Pro + outside the Remotion pipeline) |
| Shot direction, story shape | `video-shotcraft`, `animation-studio` (story shapes), `scripting-and-storyboarding` | used for this storyboard |
| Motion language, easing, anticipation | `motion-art-direction`, `animation-principles` | stepped-twos easing, settle/overshoot rules |
| Camera, parallax layers, focal points | `shot-composition` | §3 layer plan |
| Colour and gradients | `color-motion` | brand palette mapping §6 |
| Cut timing against speech | `beat-sync-editing` | caption-leads-cut rule, hold-after-peak |
| Backgrounds (paper grid, grain) | `motion-background`, Onda `grain-overlay`, `mesh-gradient`, `vignette`, `ken-burns`, `parallax` | reuse before hand-rolling |
| Entrances | Onda `blur-reveal`, `word-stagger`, `underline`, `highlight`, `draw-on` | highlight box, arrow draw-on |
| Wordmark sting | `logo-animation` | end card |
| Captions | `remotion-captions` + our own `CaptionPill` | fixed-position pill |
| Remotion code | `remotion-best-practices`, `remotion-markup`, `remotion-video` | interpolate-in-style rules |
| Voice | LuxTTS / ElevenLabs "Viraj" (user to pick) | pending your choice |
| Social packaging | `social-media-skills:reels-script`, `instagram-reels-publishing`, `hook-writer` | caption/cover/hook pass at the end |
| Not used | HyperFrames family, `style-sampling`, `figma`, `slideshow` | outside this pipeline per CLAUDE.md |

**Gap found:** we have no component for stepped (on-twos) animation, torn-paper labels, hand-drawn arrows, or a persistent caption pill. Four small components to write (§7). No new library needed.

---

## 6. Mapping Vox's devices to Wall Decores

Colour mapping **[D]**: keep the *roles*, swap the hues to our brand.

| Vox role | Vox value | Wall Decores value |
|---|---|---|
| Hot accent (caption pill, torn label) | red `#DD2020` / orange `#FC530E` | burnt orange `#d85a30` |
| Annotation ink | blue `#588AAB` | emerald `#1d9e75` (reads better on teak and cream) |
| Paper | white / `#DAD8D3` | cream `#e8dfd0` |
| Dark panel | `#161616` | warm ink `#1b1511` |
| Hairline / curve | cyan | gold `#c8a870` |
| Sticker | yellow logo sticker | gold wordmark sticker with dashed rose `#d4537e` line |

Type mapping **[D]**: condensed bold sans caps for captions (use Work Sans 600 caps, already self-hosted, or add Barlow Condensed); Fraunces for titles and annotations (already self-hosted; use 400 for annotation words, 400 italic for the emphasis word).

Content mapping:
- Vox "cutting the curve" graph → our **swatch-to-painting match**: a colour curve/strip pulled from the room, with the painting's colours sliding to meet it.
- Vox "foreground / midground / background" → our room: **sofa and cushions / painting wall / window and ceiling**.
- Vox screen recording → a phone-filmed shot of our swatch board or catalogue page.
- Vox talking head → optional, only if you film Achan or yourself; otherwise a hand-on-canvas shot.

---

## 7. New components to build (checked against what the repo has)

Existing and reusable: fonts (Fraunces, Work Sans), `stepped()` helper, `Grain`, room photos and card images in `public/vox-explainer/`, Onda components in `src/components/onda/`.

Missing, to write (all inline-interpolate, Remotion rules):
1. `CaptionPill` : fixed bottom-centre (y 1500 of 1920), burnt-orange pill, cream condensed caps, 1-3 word chunks from `timeline.ts`; **text switches 1 frame before the cut frame**; never moves between shots.
2. `Stepped2s` wrapper / `steppedFrame(frame)` = `frame - (frame % 2)` applied to overlay animation only.
3. `TornLabel` : SVG path with ragged edge + notch, rotation ±2°, serif text, entrance on twos with 6% overshoot.
4. `HandArrow` : SVG stroke-dashoffset draw-on on twos, round cap, gold on dark / emerald on cream.
5. `ParallaxRoom` : 3 stacked cutout layers with the §3 speed ratios + 3-5% scale growth, plus a `rackFocus` prop (blur 14px to 0 over 8 frames).
6. `HighlightBox` : marker rectangle behind a word (Onda `highlight` first; write only if it does not match).

**Asset task (blocking for the parallax):** cut the room photo into foreground (sofa + cushions), midground (wall + painting), background (window / ceiling). Hidden-area fill is only needed if the move exceeds ~6%. We have a pixel-aligned pair (`before.png` / `after.png`), which lets us make the painting layer exactly.

---

## 8. Video spec, "How We Pick Your Painting", Vox-style cut (v2)

- Format 1080x1920, 30 fps, ~76s (keep narration and `timeline.ts`; same VO plan and pause grid as the existing spec §3A).
- Renders: GitHub Actions only, h264 crf 18, per CLAUDE.md. Do not push until you approve the preview.
- Principles carried over from Vox: hard cuts only; caption pill persistent; every cut lands on a narration word; overlays on twos, photography smooth; dense middle, long final hold.
- Cut budget: ~38 cuts/min target = about 47 cuts in 76s, average shot 1.6s, **hold at least one 4s shot at the end** and one 3s+ shot in the opening.

## 9. Description

A calm, cream-and-teak explainer that looks hand-assembled. It opens on a room whose painting is wrong, names what the room already says (teak, linen, terracotta) with torn-paper labels and hand-drawn arrows, then pulls colour swatches out of the photo and slides three candidate paintings against them. The wrong ones drop out; the right one locks in with a slow parallax push into the finished room. Captions never move. Nothing dissolves. The only polish is the narration's steady pace and a camera that drifts like it has weight.

## 10. Storyboard (beat → Vox device → shot list)

Beat times from `timeline.ts`: Hook 0–22.1s · Read 22.1–37.2s · Choose 37.2–56.0s · Match 56.0–69.4s · Close 69.4–76.2s. Line text is in the existing spec §3.

**HOOK, 0–22.1s: "this room is wrong"** (opening: calm, 3s+ first shot, then ramp)
| # | Time | Shot | Vox device |
|---|---|---|---|
| 1 | 0.0–3.4 | `room-wrong` full band, 2% slow push, 14px rack-focus to sharp at 0.7s; torn label "Look at this" (orange, -2°) steps in on twos at 1.0s | opening label + rack focus (B) |
| 2 | 3.4–5.0 | punch-in on the wrong painting, rose outline draws on (stepped), hand arrow from the label | arrow draw-on |
| 3 | 5.0–6.4 | flat version: desaturate 100% + darken 25%, highlight box behind "this is wrong" | "this is bad" flat shot (B) |
| 4 | 6.4–8.0 | tag TEAK appears on the wood, caption pill carries over the cut | caption bridge |
| 5 | 8.0–9.6 | tag LINEN on the sofa, cut at peak of the push | motion carry |
| 6 | 9.6–11.0 | tag TERRACOTTA on the cushions | graphic echo (tag style repeats) |
| 7–11 | 11.0–22.1 | alternate: room wide / three swatch chips / empty wall; a held 3s shot on the empty wall before the beat gap | alternation, breathe |

**READ, 22.1–37.2s: "the room tells you"** (dense: ~8 cuts)
`room-empty` + swatch strip pulled from sampled pixels (stepped slide-out of each chip, 6 frames); connector dots between photo and chips; bracket around the three; each chip named with serif annotation + hand arrow (emerald); cut on each colour word; one hold on the finished strip at the end of the beat.

**CHOOSE, 37.2–56.0s: "three paintings, one answer"** (densest: ~14 cuts)
Three cards step in on twos (abstract, landscape, lotus). Dark panel `#1b1511` with letter-spaced caps title "CUTTING THE CURVE"-style: **"THE MATCH CURVE"**, gold curve with dashed rose centre line; the two wrong cards desaturate and shrink, the chosen card gets a burnt-orange outline. Line 14 "A riverside landscape, full of golden light." gets a close-up push on the card. Cut on the peak of each card's slide-in.

**MATCH, 56.0–69.4s: "see it on the wall"** (payoff: 2.5D parallax)
`room-right` as a 3-layer ParallaxRoom. 56.0–58.2: flat (no parallax) with label "before". 58.2: cut to the same shot with parallax on and a **slow dolly in (4% scale over 8s)**. Dashed bezier lines connect swatches to the painting, "MATCHED" tag steps in on twos at the moment the painting colours align. One 3.5s uninterrupted shot in the middle (the hold).

**CLOSE, 69.4–76.2s: "not decoration, completion"** 
Cut to warm-ink panel; serif "Not decoration." then italic "*Completion.*" (outline-to-solid fill on twos); wordmark sticker (gold, rose dashed line); contact line from CLAUDE.md. Final 4s hold, caption pill leaves last.

### 10.1 Per-shot rules
- Caption text switches **1 frame before** the cut; pill never moves.
- Overlay entrances: 6 frames, 3 steps (existing `stepped(frame,start,6,3)`); camera/photo moves are continuous.
- No dissolves, no blur at cuts, no wipes. Easing `cubic-bezier(.22,1,.36,1)` for overlays, ease-in-out for camera.
- Every cut is on a word boundary from measured VO, never on estimated timings.

---

## 11. Verification plan
1. Re-render the preview at 540x960 locally (sandbox Chromium), verify no layout collisions on stills at each beat.
2. `revideo analyze` our render and `revideo compare` against `vox-cuts` and `vox-parallax` runs: target 100% hard cuts, ASL 1.4-1.8s, 35-40 cuts/min, near-duplicate frame share 25-40%.
3. Frame-diff series on our overlay animations must show the alternating 0/non-zero pattern; photography layers must not.
4. Only after you approve the preview: workflow entry, push, VO generation on Actions, measured timings, final 1080x1920 render.

## 12. Open items
- Voice choice (LuxTTS reference clip or ElevenLabs "Viraj") and approval of the existing preview.
- Layer cutouts for the room photo (asset task, §7).
- Caption font: Work Sans 600 caps (have) vs Barlow Condensed (new, 1 font file).
- Whether to include a hand/canvas close-up or a talking head (needs footage).
- Not measured (stated honestly): Vox's exact fonts, foreground parallax speed, and per-shot easing curves beyond the stepped pattern.
