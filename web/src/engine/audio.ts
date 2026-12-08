/** Salamander Grand Piano samples (Alexander Holm, CC BY 3.0). Nothing sounds, and no audio is created, before a tap. */
const FILES = ["A0","C1","Ds1","Fs1","A1","C2","Ds2","Fs2","A2","C3","Ds3","Fs3","A3","C4","Ds4","Fs4","A4","C5","Ds5","Fs5","A5","C6","Ds6","Fs6","A6","C7","Ds7","Fs7","A7","C8"];
const midiOf = (i: number) => 21 + i * 3;
export class Piano {
  readonly ctx: AudioContext; readonly out: GainNode; private master: GainNode; private bus: GainNode; private soft: GainNode;
  private buf = new Map<number, AudioBuffer>(); private live: { g: GainNode; s: AudioBufferSourceNode; until: number }[] = [];
  private tape: MediaStreamAudioDestinationNode | null = null;
  constructor() {
    const ses = (navigator as { audioSession?: { type: string } }).audioSession; if (ses) ses.type = "playback"; // iPhones: sound even with the silent switch on
    // Smallest buffer on computers (saves 11 ms here); phones keep the safer one so they do not crackle.
    this.ctx = new AudioContext({ latencyHint: matchMedia("(pointer: coarse)").matches ? "interactive" : 0 });
    const c = this.ctx; this.out = c.createGain(); this.master = c.createGain(); this.bus = c.createGain(); this.soft = c.createGain();
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = 0.002; lim.release.value = 0.2;
    const rev = c.createConvolver(); rev.buffer = this.room(); const wet = c.createGain(); wet.gain.value = 0.32;
    // dry path skips the compressor's look-ahead delay
    this.master.connect(this.out); this.bus.connect(this.master); this.bus.gain.value = 0.62; this.soft.connect(rev); this.bus.connect(this.soft); this.soft.gain.value = 1;
    rev.connect(wet); wet.connect(lim); lim.connect(this.master); this.clip(this.out, c.destination);
  }
  private clip(from: AudioNode, to: AudioNode) { const q = this.ctx.createGain(), s = this.ctx.createWaveShaper(); q.gain.value = 0.25; s.curve = softClip(); from.connect(q).connect(s).connect(to); }
  /** A made room: decaying noise, darker as it fades. */
  private room() {
    const c = this.ctx, n = Math.floor(c.sampleRate * 2.6), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (0.55 - 0.5 * t); d[i] = y * Math.pow(1 - t, 3.2) * Math.min(1, i / 400); } }
    return b;
  }
  /** Middle of the piano first, so play can start before everything has arrived. */
  async load(base: string, onReady: () => void) {
    const order = FILES.map((_, i) => i).sort((a, b) => Math.abs(a - 13) - Math.abs(b - 13)); let n = 0, failed = 0;
    const one = async (i: number) => {
      try {
        const r = await fetch(`${base}/${FILES[i]}.mp3`); if (!r.ok) throw new Error(String(r.status));
        this.buf.set(midiOf(i), trim(await this.ctx.decodeAudioData(await r.arrayBuffer()), this.ctx));
      } catch { failed++; }
      if (++n === 8 && this.buf.size) onReady();
    };
    for (let k = 0; k < order.length; k += 8) await Promise.all(order.slice(k, k + 8).map(one));
    if (!this.buf.size) throw new Error("No piano sounds arrived");
    if (failed) console.warn(failed, "piano samples missing; using their neighbours");
  }
  get delay() { return (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0); }
  note(midi: number, vel: number, at = 0, hold = 2.6) {
    const c = this.ctx; let best = 0, bd = 99;
    for (const m of this.buf.keys()) if (Math.abs(m - midi) < bd) { bd = Math.abs(m - midi); best = m; }
    const b = this.buf.get(best); if (!b) return;
    const t = Math.max(c.currentTime, at), s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = b; s.playbackRate.value = 2 ** ((midi - best) / 12); f.type = "lowpass"; f.frequency.value = 900 + 13000 * vel * vel + (midi - 40) * 25;
    const v = 0.1 + 0.75 * vel ** 1.5; g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + hold, 0.45);
    s.connect(f).connect(g).connect(this.bus); s.start(t); s.stop(t + hold + 3);
    this.live.push({ g, s, until: t + hold + 3 }); s.onended = () => { g.disconnect(); };
    this.live = this.live.filter((x) => x.until > c.currentTime);
    while (this.live.length > 40) { const x = this.live.shift()!; x.g.gain.cancelScheduledValues(c.currentTime); x.g.gain.setTargetAtTime(0, c.currentTime, 0.03); x.s.stop(c.currentTime + 0.2); }
  }
  hush() { const t = this.ctx.currentTime; for (const x of this.live) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.08); x.s.stop(t + 0.5); } this.live = []; }
  volume(v: number) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  /** Records only what this instrument plays, before the volume control. Never the microphone. */
  stream() { if (!this.tape) { this.tape = this.ctx.createMediaStreamDestination(); this.clip(this.master, this.tape); } return this.tape.stream; }
}
/** Rounds off loud chords instead of crackling, with no look-ahead delay. Takes input at a quarter size. */
function softClip() { const n = 4097, o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); o[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); } return o; }
/** mp3 encoders add silence at the front; that silence is delay you can feel. */
export function trim(b: AudioBuffer, ctx: BaseAudioContext): AudioBuffer {
  const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.004) i++;
  i = Math.max(0, i - 40); if (!i || i > d.length / 2) return b;
  const o = ctx.createBuffer(b.numberOfChannels, b.length - i, b.sampleRate);
  for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(i), c);
  return o;
}
