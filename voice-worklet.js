// Copy one mono input in small batches. The output stays silent (no monitoring/feedback).
class NomiVoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.batch = new Float32Array(2048);
    this.used = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.batch[this.used++] = channel[i];
      if (this.used === this.batch.length) {
        const pcm = this.batch;
        this.port.postMessage(pcm, [pcm.buffer]);
        this.batch = new Float32Array(2048);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor("nomi-voice-capture", NomiVoiceCapture);
