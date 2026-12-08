/**
 * Self-hosted voiceover generation with Kokoro-82M v2 (runs locally, no API key).
 * Replaces ElevenLabs for voice only — music/SFX still come from ElevenLabs.
 *
 * Usage:
 *   node scripts/voiceover/generate.mjs --text "Line to speak" --voice af_heart
 *   node scripts/voiceover/generate.mjs --file script.txt --voice bm_george --preset broadcast
 *   node scripts/voiceover/generate.mjs --file script.txt --voice af_heart --preset human  # tuned to a real VO reference
 *   node scripts/voiceover/generate.mjs --file script.txt --voice af_heart --voice2 af_bella --blend 0.3
 *   node scripts/voiceover/generate.mjs --file script.txt --voice af_heart --preset human --breaths  # + breath insertion
 *   node scripts/voiceover/generate.mjs --file script.txt --raw   # skip mastering
 */
import { parseArgs } from "node:util";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { KokoroTTS, TextSplitterStream } from "kokoro-js";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

// Below this, loudnorm's own LRA target didn't just fail to apply fully, the
// clip is actually audibly flat/compressed into a single level.
const MIN_ACCEPTABLE_LRA_DB = 4;

const NATURAL_EQ = [
  "highpass=f=65:poles=2",
  "equalizer=f=4500:t=q:w=1.2:g=-2",
  "equalizer=f=220:t=q:w=0.8:g=1.5",
  "highshelf=f=10000:g=1",
];

const PRESETS = {
  natural: {
    eq: NATURAL_EQ,
    compressor: "acompressor=threshold=-12dB:ratio=1.5:attack=20:release=300:knee=6dB",
    echo: "aecho=0.8:0.88:15|25:0.12|0.08",
    loudnorm: "loudnorm=I=-16:TP=-1.5:LRA=7",
  },
  // Deeper low-mid warmth, rolled-off highs.
  warm: {
    eq: [
      "highpass=f=65:poles=2",
      "equalizer=f=4500:t=q:w=1.2:g=-2",
      "equalizer=f=200:t=q:w=0.8:g=2.5",
      "highshelf=f=8000:g=-1",
    ],
    compressor: "acompressor=threshold=-12dB:ratio=1.5:attack=20:release=300:knee=6dB",
    echo: "aecho=0.8:0.88:15|25:0.12|0.08",
    loudnorm: "loudnorm=I=-16:TP=-1.5:LRA=7",
  },
  // Presence boost and extra air instead of the de-essing dip.
  bright: {
    eq: [
      "highpass=f=65:poles=2",
      "equalizer=f=3000:t=q:w=1.2:g=2",
      "equalizer=f=6000:t=q:w=1.2:g=1",
      "highshelf=f=10000:g=2",
    ],
    compressor: "acompressor=threshold=-12dB:ratio=1.5:attack=20:release=300:knee=6dB",
    echo: "aecho=0.8:0.88:15|25:0.12|0.08",
    loudnorm: "loudnorm=I=-16:TP=-1.5:LRA=7",
  },
  // Tighter dynamics, no room echo, narrower loudness range.
  broadcast: {
    eq: NATURAL_EQ,
    compressor: "acompressor=threshold=-15dB:ratio=2:attack=20:release=300:knee=6dB",
    echo: null,
    loudnorm: "loudnorm=I=-16:TP=-1.5:LRA=5",
  },
  // Tuned against a real reel VO reference (ThisOrThis, Dec 2026): that
  // clip measured ~87% of its spectral energy below 1kHz (vs Kokoro's
  // flatter default tilt), natural jitter/shimmer (2-8%+ — don't smooth
  // it away), ~5-6 semitones of pitch movement, and a tight ~3dB final
  // loudness range. Pushes the warm tilt further, rolls off air/clarity
  // harder, and adds a very low-depth chorus stage purely to break up
  // Kokoro's too-perfect periodicity (real voices are never phase-locked
  // sample to sample) — not an audible doubling effect, a humanizer.
  human: {
    eq: [
      "highpass=f=65:poles=2",
      "equalizer=f=4500:t=q:w=1.2:g=-2",
      "equalizer=f=350:t=q:w=0.9:g=1",
      "equalizer=f=200:t=q:w=0.8:g=3",
      "highshelf=f=7000:g=-2.5",
    ],
    compressor: "acompressor=threshold=-12dB:ratio=1.5:attack=20:release=300:knee=6dB",
    echo: "aecho=0.8:0.88:15|25:0.12|0.08",
    // Single-voice, short-delay, slow-rate, low-depth chorus: enough to
    // de-correlate the waveform's artificial regularity, not enough to
    // be heard as a chorus/doubling effect. Keep depth/rate low — turning
    // this up reads as warble, not warmth.
    humanize: "chorus=0.6:0.9:40:0.25:0.2:1.5",
    loudnorm: "loudnorm=I=-16:TP=-1.5:LRA=6",
  },
};

function buildFilterChain(presetName) {
  const preset = PRESETS[presetName];
  if (!preset) {
    throw new Error(`Unknown --preset "${presetName}". Choose from: ${Object.keys(PRESETS).join(", ")}`);
  }
  return [
    ...preset.eq,
    preset.compressor,
    ...(preset.echo ? [preset.echo] : []),
    ...(preset.humanize ? [preset.humanize] : []),
    preset.loudnorm,
  ].join(",");
}

const BREATH_ASSET = path.resolve(path.dirname(new URL(import.meta.url).pathname), "assets", "breath.wav");

// Real speech has frequent short gaps but only breathes at a fraction of
// them — breathing on every single pause reads as hyperventilating, not
// human. Skip most detected pauses and only place a breath at every Nth.
const BREATH_EVERY_NTH_PAUSE = 3;
const BREATH_MIN_GAP_S = 0.18; // ignore pauses too short to plausibly hold a breath

function detectSilences(file) {
  const result = spawnSync(
    "ffmpeg",
    ["-i", file, "-af", `silencedetect=noise=-30dB:d=${BREATH_MIN_GAP_S}`, "-f", "null", "-"],
    { encoding: "utf-8" },
  );
  const stderr = result.stderr || "";
  const starts = [...stderr.matchAll(/silence_start:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  return starts;
}

function addBreaths(rawFile, outFile) {
  const silenceStarts = detectSilences(rawFile);
  // Never breathe at the very first gap (the read should open clean) and
  // thin the rest down to every Nth so it isn't mechanical either.
  const chosen = silenceStarts
    .slice(1)
    .filter((_, i) => i % BREATH_EVERY_NTH_PAUSE === 0);

  if (chosen.length === 0) {
    console.log("No qualifying pauses found for breath insertion — skipping.");
    fs.copyFileSync(rawFile, outFile);
    return;
  }

  console.log(`Inserting ${chosen.length} breath(s) at: ${chosen.map((s) => s.toFixed(2)).join(", ")}s`);

  const splits = chosen.map((_, i) => `[b${i}]`).join("");
  const delayAndVolume = chosen
    .map((t, i) => {
      // Small per-instance jitter so repeated breaths aren't identical.
      const volume = (0.22 + Math.random() * 0.1).toFixed(3);
      const delayMs = Math.max(0, Math.round(t * 1000) - 40); // start just before the gap
      return `[b${i}]adelay=${delayMs}|${delayMs},volume=${volume}[bb${i}]`;
    })
    .join(";");
  const mixInputs = ["[0:a]", ...chosen.map((_, i) => `[bb${i}]`)].join("");

  const filterComplex = [
    `[1:a]asplit=${chosen.length}${splits}`,
    delayAndVolume,
    `${mixInputs}amix=inputs=${chosen.length + 1}:duration=first:dropout_transition=0:normalize=0[out]`,
  ].join(";");

  execFileSync(
    "ffmpeg",
    ["-y", "-i", rawFile, "-i", BREATH_ASSET, "-filter_complex", filterComplex, "-map", "[out]", outFile],
    { stdio: "inherit" },
  );
}

function measureLoudness(file) {
  // Analysis-only loudnorm pass: feeding it back its own I/TP/LRA target
  // doesn't matter here — the "input_*" fields it prints are the *measured*
  // stats of the file as given, before any further normalization.
  const result = spawnSync(
    "ffmpeg",
    ["-i", file, "-af", "loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json", "-f", "null", "-"],
    { encoding: "utf-8" },
  );
  const match = (result.stderr || "").match(/\{[\s\S]*\}/);
  return match ? JSON.parse(match[0]) : null;
}

const { values } = parseArgs({
  options: {
    text: { type: "string" },
    file: { type: "string" },
    voice: { type: "string", default: "af_heart" },
    voice2: { type: "string" },
    blend: { type: "string", default: "0.5" },
    speed: { type: "string", default: "0.94" },
    out: { type: "string", default: "public/audio/voiceover.wav" },
    raw: { type: "boolean", default: false },
    preset: { type: "string", default: "natural" },
    breaths: { type: "boolean", default: false },
  },
});

if (!values.text && !values.file) {
  console.error('Provide --text "..." or --file <path>');
  process.exit(1);
}

const script = values.text ?? fs.readFileSync(values.file, "utf-8");
const speed = Number(values.speed);
const blend = Number(values.blend);

console.log(`Loading ${MODEL_ID} (dtype=fp32, device=cpu)...`);
const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
  dtype: "fp32",
  device: "cpu",
});

// Real speech has a real gap between phrases — concatenating chunks with
// zero silence between them (the previous behavior) reads as rushed/
// garbled and also leaves nothing for breath insertion to attach to.
// Longer pause after sentence-ending punctuation, shorter after a comma,
// with jitter so repeated gaps aren't identical.
function pauseSecondsFor(text) {
  const trimmed = text.trim();
  const last = trimmed[trimmed.length - 1];
  let base;
  if (last === "." || last === "!" || last === "?" || trimmed.endsWith("…")) {
    base = 0.32;
  } else if (last === ",") {
    base = 0.14;
  } else {
    base = 0.22;
  }
  const jitter = (Math.random() - 0.5) * 0.12; // +-60ms
  return Math.max(0.05, base + jitter);
}

async function synthesize(voice) {
  const splitter = new TextSplitterStream();
  splitter.push(script);
  splitter.close();

  const chunks = [];
  let samplingRate = null;
  // TextSplitterStream breaks the script into sentence-sized chunks so
  // pacing (pauses, intonation) stays natural instead of one long run.
  for await (const { text, audio } of tts.stream(splitter, { voice, speed })) {
    console.log(`  [${voice}] "${text}"`);
    chunks.push({ samples: audio.audio, pauseAfter: pauseSecondsFor(text) });
    samplingRate ??= audio.sampling_rate;
  }

  const gapSamples = chunks.map((c) => Math.round(c.pauseAfter * samplingRate));
  const totalLength =
    chunks.reduce((sum, c) => sum + c.samples.length, 0) +
    gapSamples.slice(0, -1).reduce((sum, n) => sum + n, 0); // no trailing gap after the last chunk

  const combined = new Float32Array(totalLength);
  let offset = 0;
  chunks.forEach((chunk, i) => {
    combined.set(chunk.samples, offset);
    offset += chunk.samples.length;
    if (i < chunks.length - 1) offset += gapSamples[i]; // leaves zeros (silence) in place
  });
  return { samples: combined, samplingRate };
}

const { RawAudio } = await import("@huggingface/transformers");
const outPath = path.resolve(values.out);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const primary = await synthesize(values.voice);
// The file mastering reads from: either the final --raw output, or an
// intermediate kept alongside the mastered file for A/B comparison.
const rawTarget = values.raw ? outPath : outPath.replace(/\.wav$/i, ".raw.wav");

if (values.voice2) {
  const secondary = await synthesize(values.voice2);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kokoro-blend-"));
  const tmp1 = path.join(tmpDir, "voice1.wav");
  const tmp2 = path.join(tmpDir, "voice2.wav");
  await new RawAudio(primary.samples, primary.samplingRate).save(tmp1);
  await new RawAudio(secondary.samples, secondary.samplingRate).save(tmp2);

  const weight1 = 1 - blend;
  const weight2 = blend;
  console.log(`Blending ${values.voice} (${weight1.toFixed(2)}) + ${values.voice2} (${weight2.toFixed(2)}) via ffmpeg amix...`);
  execFileSync(
    "ffmpeg",
    [
      "-y", "-i", tmp1, "-i", tmp2,
      "-filter_complex", `amix=inputs=2:duration=longest:dropout_transition=0:weights=${weight1} ${weight2}`,
      "-ar", String(primary.samplingRate),
      rawTarget,
    ],
    { stdio: "inherit" },
  );
  fs.rmSync(tmpDir, { recursive: true, force: true });
} else {
  await new RawAudio(primary.samples, primary.samplingRate).save(rawTarget);
}

if (values.raw) {
  console.log(`Saved ${rawTarget} (unmastered)`);
} else {
  // Breath insertion reads the TTS's own natural pauses (via silencedetect)
  // and overlays a breath sound at a thinned-out subset of them, so it must
  // run on the dry signal before compression/EQ reshapes those pause
  // boundaries.
  let masterSource = rawTarget;
  if (values.breaths) {
    const breathedTarget = rawTarget.replace(/\.raw\.wav$/i, ".breathed.wav");
    console.log("Detecting pauses for breath insertion...");
    addBreaths(rawTarget, breathedTarget);
    masterSource = breathedTarget;
    console.log(`Saved ${breathedTarget} (dry + breaths, pre-mastering)`);
  }

  const filterChain = buildFilterChain(values.preset);

  // -ar is an OUTPUT flag here, not an `aresample` filter stage: aresample
  // inside the -af chain conflicts with loudnorm's internal true-peak
  // oversampling and the output silently comes out at 192kHz instead.
  execFileSync(
    "ffmpeg",
    ["-y", "-i", masterSource, "-af", filterChain, "-ar", "48000", outPath],
    { stdio: "inherit" },
  );
  console.log(`Saved ${outPath} (preset=${values.preset}, mastered${values.breaths ? ", breaths" : ""})`);
  console.log(`Raw file kept alongside for A/B comparison: ${rawTarget}`);

  const stats = measureLoudness(outPath);
  if (stats) {
    const lra = Number(stats.input_lra);
    console.log(`Measured loudness: I=${stats.input_i} LUFS, LRA=${stats.input_lra} dB, TP=${stats.input_tp} dBTP`);
    if (Number.isFinite(lra) && lra < MIN_ACCEPTABLE_LRA_DB) {
      console.warn(
        `WARNING: measured LRA ${stats.input_lra} dB is below the ${MIN_ACCEPTABLE_LRA_DB} dB floor — ` +
        `this clip will sound flat/over-compressed. Note this is expected for a single short, evenly-paced ` +
        `test line; check a full-length script before treating it as a mastering defect.`,
      );
    }
  } else {
    console.warn("WARNING: could not parse loudnorm measurement output — skipping LRA check.");
  }
}
