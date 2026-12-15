const mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6"/></svg>';
const square = '<i class="nv-stop" aria-hidden="true"></i>';
const MAX_SECONDS = 60, SILENCE_SECONDS = 10;
const ctxType = () => window.AudioContext || window.webkitAudioContext;
const asset = (path) => {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url;
};
let worker = null, job = 0, retireTimer = 0;

function retireWorker(target) {
  if (!target || worker !== target) return;
  clearTimeout(retireTimer);
  target.terminate();
  worker = null;
}

export function mountVoice(text, { tr, lang, sheet, onLock, onText }) {
  if (!ctxType() || !window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia || !window.Worker) return;
  const box = text.closest(".tx-box");
  if (!box || !box.isConnected || !sheet.classList.contains("open")) return;
  const row = document.createElement("div");
  row.className = "nv-row";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "nv-btn";
  const copy = document.createElement("div");
  copy.className = "nv-copy";
  const header = document.createElement("div");
  header.className = "nv-head";
  const label = document.createElement("span"), timer = document.createElement("time");
  timer.className = "num";
  label.setAttribute("role", "status");
  header.append(label, timer);
  const wave = document.createElement("div");
  wave.className = "nv-wave";
  wave.setAttribute("aria-hidden", "true");
  const bars = Array.from({ length: 26 }, () => wave.appendChild(document.createElement("i")));
  copy.append(header, wave);
  const progress = document.createElement("div");
  progress.className = "nv-progress";
  copy.append(progress);
  row.append(button, copy);
  const note = document.createElement("div");
  note.className = "nv-note";
  note.setAttribute("role", "status");
  box.after(row, note);

  let mode = "idle", alive = true, take = null, running = null, locked = false;
  let inputWasReadonly = false;
  const inView = () => alive && row.isConnected && sheet.classList.contains("open");
  const setLabel = (s) => { const v = tr(s); if (label.textContent !== v) label.textContent = v; };
  const setNote = (s) => { note.hidden = !s; note.textContent = s ? tr(s) : ""; };
  const setMode = (next) => {
    mode = next;
    row.dataset.mode = mode;
    const lock = mode !== "idle";
    if (lock && !locked) inputWasReadonly = text.readOnly;
    if (lock !== locked) {
      locked = lock;
      text.readOnly = lock || inputWasReadonly;
      onLock(lock);
    }
    button.disabled = mode === "permission" || mode === "decode";
    button.setAttribute("aria-label", tr(mode === "record" ? "Остановить запись" : "Сказать голосом"));
    button.innerHTML = mode === "record" ? square : mode === "decode" || mode === "permission"
      ? '<span class="nv-spinner" aria-hidden="true"></span>' : mic;
    wave.hidden = timer.hidden = mode !== "record";
    progress.hidden = mode !== "decode";
    progress.textContent = "";
    if (mode === "record") {
      timer.textContent = "0:00";
      bars.forEach((b) => b.style.setProperty("--nv-level", "3px"));
    }
    setLabel({ idle: "Сказать голосом", permission: "Подключаю микрофон", record: "Идёт запись", decode: "Преобразую в текст" }[mode]);
  };
  const release = (r) => {
    if (r.node) { r.node.port.onmessage = null; try { r.node.disconnect(); } catch {} }
    if (r.source) try { r.source.disconnect(); } catch {}
    try { r.stream?.getTracks().forEach((t) => t.stop()); } catch {}
    if (r.ctx && r.ctx.state !== "closed") r.ctx.close().catch(() => {});
  };
  const finishWith = (s) => {
    if (!inView()) return;
    setMode("idle");
    setNote(s);
  };
  const cancel = () => {
    if (!alive) return;
    alive = false;
    watch.disconnect();
    window.removeEventListener("pagehide", cancel);
    document.removeEventListener("visibilitychange", backgrounded);
    if (take) { const r = take; take = null; release(r); }
    if (running) {
      clearTimeout(running.timeout);
      retireWorker(running.worker);
      running = null;
    }
    if (locked) {
      text.readOnly = inputWasReadonly;
      onLock(false);
    }
  };
  const backgrounded = () => {
    if (document.hidden && mode === "record" && take) {
      const r = take; take = null;
      release(r);
      finishWith("Запись остановилась. Нажми, чтобы начать заново.");
    }
  };
  const watch = new MutationObserver(() => { if (!inView()) cancel(); });
  watch.observe(sheet, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
  window.addEventListener("pagehide", cancel);
  document.addEventListener("visibilitychange", backgrounded);

  const decode = (pcm, rate) => {
    if (!inView()) return;
    setMode("decode");
    setNote("");
    clearTimeout(retireTimer);
    let w;
    try { w = worker || (worker = new Worker(asset("./voice-worker.js"), { type: "module" })); }
    catch { finishWith("Голосовой ввод не запустился. Введи текст вручную."); return; }
    const id = ++job;
    const done = (reset) => {
      if (running?.id !== id) return false;
      clearTimeout(running.timeout);
      running = null;
      w.onmessage = w.onerror = w.onmessageerror = null;
      if (reset) retireWorker(w);
      else retireTimer = setTimeout(() => retireWorker(w), 45000);
      return inView();
    };
    const fail = () => { if (done(true)) finishWith("Не удалось преобразовать запись. Попробуй ещё раз или введи текст."); };
    running = { id, worker: w, timeout: setTimeout(fail, 120000) };
    const files = new Map();
    w.onerror = w.onmessageerror = fail;
    w.onmessage = ({ data }) => {
      if (!inView() || data?.id !== id || running?.id !== id) return;
      if (data.type === "error") return fail();
      if (data.type === "loading") {
        setLabel("Готовлю распознавание речи");
        progress.textContent = tr("Первая загрузка может занять время.");
      } else if (data.type === "progress" && /\.onnx$/.test(data.file || "") && data.total > 0) {
        files.set(data.file, { loaded: data.loaded, total: data.total });
        if (files.size === 2) {
          const v = [...files.values()];
          const p = Math.max(0, Math.min(100, Math.floor(100 * v.reduce((a, f) => a + f.loaded, 0) / v.reduce((a, f) => a + f.total, 0))));
          progress.textContent = `${tr("Загрузка модели")} · ${p}%`;
        }
      } else if (data.type === "working") {
        setLabel("Преобразую в текст");
        progress.textContent = "";
      } else if (data.type === "done" && done(false)) {
        const words = typeof data.text === "string" ? data.text.trim() : "";
        if (!words) return finishWith("Не расслышал речь. Попробуй ещё раз.");
        const existing = text.value, join = existing && !/\s$/.test(existing) ? " " : "";
        const room = 500 - existing.length - join.length;
        if (room <= 0) return finishWith("Поле заполнено. Освободи место для текста.");
        const addition = words.slice(0, room);
        setMode("idle");
        text.value = existing + join + addition;
        onText();
        setNote(addition.length < words.length ? "Добавил часть текста: достигнут предел длины." : "Проверь текст перед подсчётом.");
      }
    };
    try { w.postMessage({ id, pcm, rate, lang }, [pcm.buffer]); } catch { fail(); }
  };

  const finish = (r, auto = false) => {
    if (take !== r || mode !== "record") return;
    take = null;
    release(r);
    if (!inView()) return;
    if (!r.heard) return finishWith("Не расслышал речь. Попробуй ещё раз.");
    const len = auto ? Math.min(r.length, r.last + Math.round(r.rate * .45)) : r.length;
    const pcm = new Float32Array(len);
    let pos = 0;
    for (const chunk of r.chunks) {
      if (pos >= len) break;
      const part = chunk.length > len - pos ? chunk.subarray(0, len - pos) : chunk;
      pcm.set(part, pos);
      pos += part.length;
    }
    r.chunks.length = 0;
    decode(pcm, r.rate);
  };
  const captureChunk = (r, { data }) => {
    if (take !== r || mode !== "record" || !inView() || !(data instanceof Float32Array) || !data.length) return;
    r.chunks.push(data);
    r.length += data.length;
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const level = Math.sqrt(sum / data.length), threshold = Math.min(.045, Math.max(.008, r.noise * 2.7));
    if (level > threshold) {
      if (++r.loud >= 2) { r.heard = true; r.last = r.length; }
    } else {
      r.loud = 0;
      r.noise = r.noise * .965 + level * .035;
    }
    const seconds = Math.floor(r.length / r.rate);
    const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    if (timer.textContent !== elapsed) timer.textContent = elapsed;
    const silence = (r.length - r.last) / r.rate;
    if (silence >= SILENCE_SECONDS) { finish(r, true); return; }
    if (seconds >= MAX_SECONDS) { finish(r); return; }
    if (r.length - r.painted >= r.rate * .075) {
      r.painted = r.length;
      r.wave.push(Math.min(27, Math.max(3, Math.round(Math.sqrt(level) * 57))));
      r.wave.shift();
      bars.forEach((b, i) => b.style.setProperty("--nv-level", r.wave[i] + "px"));
    }
  };
  button.onclick = async () => {
    if (!inView() || text.readOnly && mode === "idle") return;
    if (mode === "record" && take) { finish(take); return; }
    if (mode !== "idle") return;
    if (text.value.length >= 500) { setNote("Поле заполнено. Освободи место для текста."); return; }
    document.activeElement?.blur();
    setNote("");
    setMode("permission");
    const r = { chunks: [], length: 0, rate: 0, noise: .003, loud: 0, heard: false, last: 0, painted: 0,
      wave: Array(bars.length).fill(3), ctx: null, stream: null, source: null, node: null };
    take = r;
    try {
      const Audio = ctxType();
      r.ctx = new Audio();
      const resumed = r.ctx.resume().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
      r.stream = stream;
      if (take !== r || !inView()) { release(r); return; }
      await r.ctx.audioWorklet.addModule(asset("./voice-worklet.js"));
      let resumeTimer;
      try { await Promise.race([resumed, new Promise((_, reject) => { resumeTimer = setTimeout(() => reject(new Error("resume")), 5000); })]); }
      finally { clearTimeout(resumeTimer); }
      if (take !== r || !inView()) { release(r); return; }
      if (r.ctx.state !== "running") throw new Error("audio not running");
      r.rate = r.ctx.sampleRate;
      r.source = r.ctx.createMediaStreamSource(stream);
      r.node = new AudioWorkletNode(r.ctx, "nomi-voice-capture", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      r.node.port.onmessage = (e) => captureChunk(r, e);
      r.node.connect(r.ctx.destination);
      r.source.connect(r.node);
      r.stream.getAudioTracks().forEach((track) => track.addEventListener("ended", () => {
        if (take !== r) return;
        if (mode === "record" && r.heard) finish(r);
        else { take = null; release(r); finishWith("Запись остановилась. Нажми, чтобы начать заново."); }
      }, { once: true }));
      setMode("record");
      setNote("Нажми квадрат, чтобы закончить запись.");
    } catch (e) {
      release(r);
      if (take !== r) return;
      take = null;
      finishWith(e?.name === "NotAllowedError"
        ? "Нет доступа к микрофону. Разреши его в Telegram или введи текст."
        : "Микрофон не запустился. Попробуй ещё раз или введи текст.");
    }
  };
  row.addEventListener("click", (e) => { if (mode === "idle" && !button.contains(e.target)) button.click(); });
  setMode("idle");
  setNote("");
  return cancel;
}
