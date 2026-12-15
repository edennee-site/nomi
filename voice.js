const mic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6"/></svg>';
const square = '<i class="nv-stop" aria-hidden="true"></i>';
const PCM_RATE = 16000, SILENCE_SECONDS = 10, MAX_DESCRIPTION = 3000, MAX_SECONDS = 120;
const ctxType = () => window.AudioContext || window.webkitAudioContext;
const asset = (path) => {
  const url = new URL(path, import.meta.url);
  url.search = new URL(import.meta.url).search;
  return url;
};
function waveFile(pcm, rate) {
  const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)), write = (o, x) => b.setUint32(o, x, true);
  write(0, 0x46464952); write(4, b.byteLength - 8); write(8, 0x45564157); write(12, 0x20746d66);
  write(16, 16); write(20, 0x00010001); write(24, rate); write(28, rate * 2);
  write(32, 0x00100002); write(36, 0x61746164); write(40, b.byteLength - 44);
  for (let i = 0; i < pcm.length; i++) {
    const x = Math.max(-1, Math.min(1, pcm[i]));
    b.setInt16(44 + i * 2, Math.round(x * (x < 0 ? 32768 : 32767)), true);
  }
  return b.buffer;
}

export function mountVoice(text, { tr, sheet, onLock, onText, transcribe }) {
  if (!ctxType() || !window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia || !transcribe) return;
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
  const meter = document.createElement("div");
  meter.className = "nv-meter";
  meter.setAttribute("aria-hidden", "true");
  meter.append(document.createElement("i"));
  copy.append(meter, progress);
  row.append(button, copy);
  const note = document.createElement("div");
  note.className = "nv-note";
  note.setAttribute("role", "status");
  box.after(row, note);

  let mode = "idle", alive = true, take = null, running = null, locked = false;
  const meterTo = (part = null) => {
    meter.classList.toggle("nv-meter-known", part !== null);
    if (part !== null) meter.style.setProperty("--nv-part", Math.max(0, Math.min(1, part)));
  };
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
      ? '<span class="nv-pulse" aria-hidden="true"><i></i><i></i><i></i></span>' : mic;
    wave.hidden = timer.hidden = mode !== "record";
    meter.hidden = progress.hidden = mode !== "decode";
    meterTo();
    progress.textContent = "";
    if (mode === "record") {
      timer.textContent = "0:00";
      bars.forEach((b) => b.style.setProperty("--nv-level", ".12"));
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
      running.ctrl.abort();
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

  const decode = async (pcm, rate, interrupted = false) => {
    if (!inView()) return;
    setMode("decode");
    setNote("");
    const ctrl = new AbortController();
    const current = { ctrl, timeout: setTimeout(() => ctrl.abort(), 50000) };
    running = current;
    let words;
    try { words = await transcribe(waveFile(pcm, rate), ctrl.signal); }
    catch (e) {
      if (inView() && running === current) {
        finishWith(e?.message === "voice_quota" ? "Диктовка временно недоступна. Можешь ввести текст вручную."
          : "Не удалось преобразовать запись. Попробуй ещё раз или введи текст.");
      }
      return;
    } finally {
      clearTimeout(current.timeout);
      if (running === current) running = null;
    }
    if (!inView()) return;
    if (ctrl.signal.aborted) return finishWith("Не удалось преобразовать запись. Попробуй ещё раз или введи текст.");
    if (!words) return finishWith("Не расслышал речь. Попробуй ещё раз.");
    const existing = text.value, join = existing && !/\s$/.test(existing) ? " " : "";
    setMode("idle");
    text.value = existing + join + words;
    onText();
    setNote(interrupted ? "Вставил распознанную часть. Не удалось обработать всю запись."
      : text.value.length > MAX_DESCRIPTION ? "Вставил весь текст. Для подсчёта разбей его на несколько описаний."
      : "Проверь текст перед подсчётом.");
    box.classList.remove("nv-text-ready");
    requestAnimationFrame(() => { if (inView()) box.classList.add("nv-text-ready"); });
  };

  const finish = (r, auto = false, interrupted = false) => {
    if (take !== r || mode !== "record") return;
    take = null;
    release(r);
    if (!inView()) return;
    if (!r.heard && (auto || r.peak < .002)) return finishWith("Не расслышал речь. Попробуй ещё раз.");
    const len = Math.min(MAX_SECONDS * r.rate, auto ? Math.min(r.length, r.last + Math.round(r.rate * .45)) : r.length);
    if (len < r.rate / 2) return finishWith("Не расслышал речь. Попробуй ещё раз.");
    const pcm = new Float32Array(len);
    let pos = 0;
    for (const chunk of r.chunks) {
      if (pos >= len) break;
      const part = chunk.length > len - pos ? chunk.subarray(0, len - pos) : chunk;
      pcm.set(part, pos);
      pos += part.length;
    }
    r.chunks.length = 0;
    decode(pcm, r.rate, interrupted);
  };
  const captureChunk = (r, { data }) => {
    if (take !== r || mode !== "record" || !inView() || !(data instanceof Float32Array) || !data.length) return;
    r.chunks.push(data);
    r.length += data.length;
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const level = Math.sqrt(sum / data.length), threshold = Math.min(.03, Math.max(.0035, r.noise * 2.25));
    r.peak = Math.max(r.peak, level);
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
    if (r.length >= MAX_SECONDS * r.rate) { finish(r); return; }
    if (r.length - r.painted >= r.rate * .06) {
      r.painted = r.length;
      const target = Math.max(.12, Math.min(1, (Math.sqrt(level) - .017) * 3.3));
      r.motion += (target - r.motion) * (target > r.motion ? .42 : .23);
      r.wave.push(r.motion);
      r.wave.shift();
      bars.forEach((b, i) => {
        const v = (r.wave[i] * 2 + (r.wave[i - 1] ?? r.wave[i]) + (r.wave[i + 1] ?? r.wave[i])) / 4;
        const taper = .54 + .46 * Math.sin(Math.PI * i / (bars.length - 1));
        const height = .12 + Math.max(0, v - .12) * taper;
        b.style.setProperty("--nv-level", height.toFixed(3));
      });
    }
  };
  button.onclick = async () => {
    if (!inView() || text.readOnly && mode === "idle") return;
    if (mode === "record" && take) { finish(take); return; }
    if (mode !== "idle") return;
    document.activeElement?.blur();
    setNote("");
    setMode("permission");
    const r = { chunks: [], length: 0, rate: PCM_RATE, noise: .0018, loud: 0, heard: false, last: 0, painted: 0, peak: 0, motion: .12,
      wave: Array(bars.length).fill(.12), ctx: null, stream: null, source: null, node: null };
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
      r.source = r.ctx.createMediaStreamSource(stream);
      r.node = new AudioWorkletNode(r.ctx, "nomi-voice-capture", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      r.node.port.onmessage = (e) => captureChunk(r, e);
      r.node.connect(r.ctx.destination);
      r.source.connect(r.node);
      r.stream.getAudioTracks().forEach((track) => track.addEventListener("ended", () => {
        if (take !== r) return;
        if (mode === "record" && r.peak >= .002) finish(r, false, true);
        else { take = null; release(r); finishWith("Запись остановилась. Нажми, чтобы начать заново."); }
      }, { once: true }));
      setMode("record");
      setNote("Запись до двух минут. Для остановки нажми квадрат.");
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
  setNote("Запись отправляется на сервер для расшифровки.");
  return cancel;
}
