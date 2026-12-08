import { Piano } from "./audio"; import { Net } from "./net"; import { Player, type Mood, type Move } from "./player";
export type Who = "you" | "partner" | "plain";
export type Heard = { notes: number[]; force: number; who: Who };
type Tap = { at: number; key: number | null; force: number };
/** How the tune moves between two piano keys: the same seven moves the model was trained on. */
export function moveOf(semis: number): Move { const a = Math.abs(semis), m = a === 0 ? 0 : a <= 2 ? 1 : a <= 5 ? 2 : 3; return (Math.sign(semis) * m || 0) as Move; }
/** Everything between a hand and a note. No React, no 3D. */
export class Instrument {
  piano: Piano | null = null; player: Player | null = null;
  duet = true; help = true; ready = false; thought = 0; taps: Tap[] = [];
  private bytes: Promise<ArrayBuffer> | null = null; private starting: Promise<void> | null = null; private volumeNow = 0.8;
  private queued: [number | null, number, number] | null = null; closed = false; private lastKey = -1; private lastAt = 0; private phrase: Tap[] = []; private timers: number[] = []; private wait = 0; private rec: MediaRecorder | null = null;
  constructor(private mood: Mood, private on: { heard: (h: Heard) => void; state: (s: "idle" | "tuning" | "ready" | "failed" | "answering" | "replaying") => void }) {}
  /** Fetch early, make no sound: audio only exists after a tap. */
  prefetch() {
    this.bytes ??= fetch("/model.bin").then((r) => { if (!r.ok) throw new Error(`model ${r.status}`); return r.arrayBuffer(); });
    this.bytes.catch(() => { this.bytes = null; });
    return this.bytes;
  }
  /** Model only, no audio: lets the scene show real odds before anyone taps. */
  async wake() { const b = await this.prefetch(); if (this.player) return; let net: Net; try { net = new Net(b); } catch (e) { this.bytes = null; throw e; } this.player = new Player(net, this.mood); for (let i = 0; i < 12; i++) this.player.press(1, 0.2, 0.5, 0.5); this.player.setMood(this.mood); }
  start(): Promise<void> {
    return (this.starting ??= (async () => {
      this.on.state("tuning");
      try {
        this.piano = new Piano(); this.piano.volume(this.volumeNow); void this.piano.ctx.resume();
        const ok = new Promise<void>((yes, no) => { this.piano!.load("/piano", yes).then(yes, no); });
        await this.wake(); await ok; this.ready = true; this.on.state("ready");
      } catch (e) { this.starting = null; void this.piano?.ctx.close().catch(() => {}); this.piano = null; this.on.state("failed"); throw e; }
    })());
  }
  setMood(m: Mood) { this.mood = m; this.hush(); this.player?.setMood(m); }
  volume(v: number) { this.volumeNow = v; this.piano?.volume(v); }
  hush() { this.timers.forEach(clearTimeout); this.timers = []; clearTimeout(this.wait); this.piano?.hush(); this.phrase = []; this.taps = []; this.lastKey = -1; }
  private sound(notes: number[], force: number, who: Who) { notes.forEach((n, i) => this.piano?.note(n, i ? force * 0.8 : force)); this.on.heard({ notes, force, who }); }
  /** key: piano key 21..108, or null for one-button play. force 0..1. With help off, you get exactly the key you pressed. */
  press(key: number | null, force: number) {
    if (this.closed) return;
    const now = performance.now();
    if (!this.ready || !this.player) { this.queued = [key, force, now]; this.start().then(() => { const q = this.queued; this.queued = null; if (q && performance.now() - q[2] < 6000) this.press(q[0], q[1]); }, () => {}); return; }
    this.stopOthers(); if (this.piano!.ctx.state !== "running") void this.piano!.ctx.resume();
    const gap = this.lastAt ? Math.min(6, (now - this.lastAt) / 1000) : 1; this.lastAt = now;
    let notes: number[]; const t0 = performance.now();
    if (key === null) notes = this.player.tap(gap, force);
    else { notes = this.help ? this.player.press(moveOf(this.lastKey < 0 ? 0 : key - this.lastKey), gap, force, null, key) : [key]; this.lastKey = key; }
    this.thought = performance.now() - t0; this.sound(notes, force, "you"); 
    const tap = { at: now, key, force }; this.phrase.push(tap); this.taps.push(tap); if (this.taps.length > 64) this.taps.shift();
    clearTimeout(this.wait);
    const gaps = this.gaps(), mean = gaps.length ? gaps.reduce((a, b) => a + b) / gaps.length : 0.5;
    this.wait = window.setTimeout(() => this.listen(), Math.max(1100, Math.min(2600, mean * 2600)));
  }
  private gaps() { return this.phrase.slice(1).map((p, i) => (p.at - this.phrase[i].at) / 1000); }
  private listen() {
    const n = this.phrase.length, gaps = this.gaps(), forces = this.phrase.map((p) => p.force); this.phrase = [];
    if (!this.duet || !this.help || n < 4) return;
    this.say(this.player!.answer(gaps, forces, Math.min(12, Math.max(6, n))));
  }
  private say(a: ReturnType<Player["answer"]>) {
    this.on.state("answering");
    for (const x of a) this.timers.push(window.setTimeout(() => this.sound(x.notes, x.force, "partner"), x.at * 1000));
    this.timers.push(window.setTimeout(() => { this.on.state("ready"); this.lastKey = -1; }, a[a.length - 1].at * 1000 + 600));
  }
  /** The partner goes first, for anyone who wants to hear it before touching anything. */
  async lead() { await this.start(); this.stopOthers(); clearTimeout(this.wait); this.phrase = []; this.say(this.player!.answer([0.42, 0.42, 0.21, 0.21, 0.84], [0.5, 0.35, 0.6], 10)); }
  stopOthers() { if (this.timers.length) { this.timers.forEach(clearTimeout); this.timers = []; this.on.state("ready"); } }
  /** Your own last presses, exactly as pressed: what your hands did without the model. */
  plain() {
    const t = this.taps.slice(-24); if (!t.length || !this.ready) return 0;
    this.stopOthers(); clearTimeout(this.wait); this.phrase = []; this.on.state("replaying");
    let at = 0; t.forEach((x, i) => { if (i) at += Math.min(1200, x.at - t[i - 1].at); this.timers.push(window.setTimeout(() => this.sound([x.key ?? 60], x.force, "plain"), at)); });
    this.timers.push(window.setTimeout(() => this.on.state("ready"), at + 700)); return at + 700;
  }
  get canRecord() { return typeof MediaRecorder !== "undefined"; }
  record(): Promise<Blob> {
    const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((x) => MediaRecorder.isTypeSupported(x));
    const r = (this.rec = new MediaRecorder(this.piano!.stream(), type ? { mimeType: type } : undefined)), parts: Blob[] = [];
    r.ondataavailable = (e) => parts.push(e.data); r.start(1000);
    return new Promise((yes) => { r.onstop = () => yes(new Blob(parts, { type: r.mimeType })); });
  }
  stopRecord() { if (this.rec?.state !== "inactive") this.rec?.stop(); }
  close() { this.hush(); this.stopRecord(); void this.piano?.ctx.close().catch(() => {}); this.ready = false; this.closed = true; }
}
