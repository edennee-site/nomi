import { env, pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js";

// Only the public runtime and model are fetched. The Float32 samples stay in this worker.
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
const MODEL = "Xenova/whisper-tiny";
const REVISION = "5332fcc35e32a33b86612b9a57a89be7906102b1";
let engine = null, busy = false;

function samples16k(input, rate) {
  if (rate === 16000) return input;
  const ratio = rate / 16000;
  const out = new Float32Array(Math.floor(input.length / ratio));
  // Average samples over each output interval (also handles fractional ratios).
  for (let i = 0; i < out.length; i++) {
    const lo = i * ratio, hi = (i + 1) * ratio, end = Math.min(input.length, Math.ceil(hi));
    let weighted = 0;
    for (let j = Math.floor(lo); j < end; j++) weighted += input[j] * (Math.min(hi, j + 1) - Math.max(lo, j));
    out[i] = weighted / ratio;
  }
  return out;
}

self.onmessage = async ({ data }) => {
  if (busy) return;
  const { id, pcm, rate, lang } = data || {};
  if (!(pcm instanceof Float32Array) || !Number.isFinite(rate) || rate < 8000 || rate > 192000 || !pcm.length || pcm.length > rate * 66) return;
  busy = true;
  try {
    if (!engine) {
      self.postMessage({ id, type: "loading" });
      engine = await pipeline("automatic-speech-recognition", MODEL, {
        revision: REVISION,
        device: "wasm",
        dtype: "q8",
        progress_callback: (p) => {
          if (p.status === "progress" && Number.isFinite(p.progress)) {
            self.postMessage({ id, type: "progress", file: p.file, loaded: p.loaded, total: p.total });
          }
        },
      });
    }
    self.postMessage({ id, type: "working" });
    const language = { ru: "russian", en: "english", uz: "uzbek", kk: "kazakh" }[lang] || "russian";
    const answer = await engine(samples16k(pcm, rate), {
      language, task: "transcribe", chunk_length_s: 24, stride_length_s: 3,
    });
    self.postMessage({ id, type: "done", text: String(answer?.text || "").trim() });
  } catch (e) {
    self.postMessage({ id, type: "error" });
  } finally {
    busy = false;
  }
};
