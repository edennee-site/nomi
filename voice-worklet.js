// Record mono at 16 kHz without monitoring. Average over output intervals to keep long takes small.
class NomiVoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.batch = new Float32Array(1024);
    this.used = 0;
    this.width = sampleRate / 16000;
    this.span = 0;
    this.sum = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      let left = 1;
      while (left > 1e-7) {
        const part = Math.min(left, this.width - this.span);
        this.sum += channel[i] * part;
        this.span += part;
        left -= part;
        if (this.span + 1e-7 < this.width) continue;
        this.batch[this.used++] = this.sum / this.width;
        this.span = this.sum = 0;
        if (this.used === this.batch.length) {
          const pcm = this.batch;
          this.port.postMessage(pcm, [pcm.buffer]);
          this.batch = new Float32Array(1024);
          this.used = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("nomi-voice-capture", NomiVoiceCapture);
