import { env, pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js";

// Only the public runtime and model are fetched. The Float32 samples stay in this worker.
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
const MODELS = {
  ru: { name: "Xenova/whisper-base", revision: "64da57285918e20ea79ea5c88eed7197933abaa8" },
  other: { name: "Xenova/whisper-tiny", revision: "5332fcc35e32a33b86612b9a57a89be7906102b1" },
};
const RATE = 16000;
let engine = null, currentModel = null, busy = false;

function regions(samples) {
  const clips = [];
  for (let start = 0; start < samples.length;) {
    if (samples.length - start <= 14 * RATE) {
      clips.push({ start, end: samples.length, overlap: clips.length && clips.at(-1).end > start });
      break;
    }
    const preferred = start + 11 * RATE, step = RATE / 10;
    let quiet = -1, score = Infinity;
    for (let i = preferred - RATE; i <= preferred + RATE; i += step) {
      let sum = 0;
      // Evaluate 0.2s surrounding each possible cut (a pause, not a single quiet sample).
      for (let m = i - step; m < i + step; m += 8) sum += samples[m] * samples[m];
      const rms = Math.sqrt(sum / (step / 4));
      const cost = rms + Math.abs(i - preferred) / RATE * .001;
      if (rms < .009 && cost < score) { quiet = i; score = cost; }
    }
    const end = quiet >= 0 ? quiet : preferred;
    clips.push({ start, end, overlap: clips.length && clips.at(-1).end > start });
    start = quiet >= 0 ? quiet : end - Math.round(.85 * RATE);
  }
  return clips;
}
const word = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
function stitch(left, right, overlap) {
  if (!left || !right) return left || right;
  const a = left.split(/\s+/), b = right.split(/\s+/);
  if (overlap) {
    for (let n = Math.min(5, a.length, b.length); n > 0; n--) {
      if (a.slice(-n).every((x, i) => word(x) && word(x) === word(b[i]))) return [...a, ...b.slice(n)].join(" ");
    }
  }
  return left + " " + right;
}

self.onmessage = async ({ data }) => {
  if (busy) return;
  const { id, pcm, rate, lang } = data || {};
  if (!(pcm instanceof Float32Array) || rate !== RATE || !pcm.length) return;
  busy = true;
  let transcript = "";
  try {
    const language = { ru: "russian", en: "english", uz: "uzbek", kk: "kazakh" }[lang] || "russian";
    const model = language === "russian" ? MODELS.ru : MODELS.other;
    if (!engine || currentModel !== model) {
      self.postMessage({ id, type: "loading" });
      const previous = engine;
      engine = null;
      currentModel = null;
      if (previous) await previous.dispose();
      engine = await pipeline("automatic-speech-recognition", model.name, {
        revision: model.revision, device: "wasm", dtype: "q8",
        progress_callback: (p) => {
          if (p.status === "progress" && Number.isFinite(p.progress)) {
            self.postMessage({ id, type: "progress", file: p.file, loaded: p.loaded, total: p.total });
          }
        },
      });
      currentModel = model;
    }
    const chunks = regions(pcm);
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      self.postMessage({ id, type: "working", index: i, total: chunks.length, partial: transcript });
      const duration = (c.end - c.start) / RATE;
      const answer = await engine(pcm.subarray(c.start, c.end), {
        language, task: "transcribe", max_new_tokens: Math.max(18, Math.ceil(duration * 5 + 10)),
        repetition_penalty: 1.07,
      });
      const part = String(answer?.text || "").trim();
      transcript = stitch(transcript, part, c.overlap);
    }
    self.postMessage({ id, type: "done", text: transcript });
  } catch (e) {
    self.postMessage({ id, type: "error", partial: transcript });
  } finally {
    busy = false;
  }
};
