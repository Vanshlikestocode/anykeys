import { Piano } from "./audio"; import { Net } from "./net"; import { Player, moveFrom, type Mood } from "./player";
export type Who = "you" | "partner" | "plain";
export type Heard = { notes: number[]; force: number; who: Who };
type Tap = { at: number; place: number; force: number };
export const ZONES = 10;
/** Everything between a hand and a note. No React, no 3D. */
export class Instrument {
  piano: Piano | null = null; player: Player | null = null;
  duet = true; ready = false; thought = 0; taps: Tap[] = [];
  private bytes: Promise<ArrayBuffer> | null = null; private starting: Promise<void> | null = null; private volumeNow = 0.8;
  private lastZone = -1; private lastAt = 0; private phrase: Tap[] = []; private timers: number[] = []; private wait = 0; private rec: MediaRecorder | null = null;
  constructor(private mood: Mood, private on: { heard: (h: Heard) => void; state: (s: "idle" | "tuning" | "ready" | "failed" | "answering" | "replaying") => void }) {}
  /** Fetch early, make no sound: audio only exists after a tap. */
  prefetch() {
    this.bytes ??= fetch("/model.bin").then((r) => { if (!r.ok) throw new Error(`model ${r.status}`); return r.arrayBuffer(); });
    this.bytes.catch(() => { this.bytes = null; });
    return this.bytes;
  }
  /** Model only, no audio: lets the scene show real odds before anyone taps. */
  async wake() { const b = await this.prefetch(); if (this.player) return; this.player = new Player(new Net(b), this.mood); for (let i = 0; i < 12; i++) this.player.press(1, 0.2, 0.5, 0.5); this.player.setMood(this.mood); }
  start(): Promise<void> {
    return (this.starting ??= (async () => {
      this.on.state("tuning");
      try {
        this.piano = new Piano(); this.piano.volume(this.volumeNow); void this.piano.ctx.resume();
        const ok = new Promise<void>((yes, no) => { this.piano!.load("/piano", yes).catch(no); });
        await this.wake(); await ok; this.ready = true; this.on.state("ready");
      } catch (e) { this.starting = null; this.on.state("failed"); throw e; }
    })());
  }
  setMood(m: Mood) { this.mood = m; this.hush(); this.player?.setMood(m); }
  volume(v: number) { this.volumeNow = v; this.piano?.volume(v); }
  hush() { this.timers.forEach(clearTimeout); this.timers = []; clearTimeout(this.wait); this.piano?.hush(); this.phrase = []; this.taps = []; this.lastZone = -1; }
  private sound(notes: number[], force: number, who: Who) { notes.forEach((n, i) => this.piano?.note(n, i ? force * 0.8 : force)); this.on.heard({ notes, force, who }); }
  /** place 0..1 along the field, force 0..1. place null: one-switch play. */
  press(place: number | null, force: number) {
    const now = performance.now();
    if (!this.ready || !this.player) { this.start().then(() => { if (performance.now() - now < 4000) this.press(place, force); }, () => {}); return; }
    this.stopOthers(); if (this.piano!.ctx.state === "suspended") void this.piano!.ctx.resume();
    const gap = this.lastAt ? Math.min(6, (now - this.lastAt) / 1000) : 1; this.lastAt = now;
    let notes: number[], at = place ?? 0.5; const t0 = performance.now();
    if (place === null) notes = this.player.tap(gap, force);
    else { const z = Math.min(ZONES - 1, Math.floor(place * ZONES)); notes = this.player.press(moveFrom(this.lastZone < 0 ? 0 : z - this.lastZone), gap, force, place); this.lastZone = z; }
    this.thought = performance.now() - t0; this.sound(notes, force, "you"); if (place === null) at = Math.random();
    const tap = { at: now, place: at, force }; this.phrase.push(tap); this.taps.push(tap); if (this.taps.length > 64) this.taps.shift();
    clearTimeout(this.wait);
    const gaps = this.gaps(), mean = gaps.length ? gaps.reduce((a, b) => a + b) / gaps.length : 0.5;
    this.wait = window.setTimeout(() => this.listen(), Math.max(1100, Math.min(2600, mean * 2600)));
  }
  private gaps() { return this.phrase.slice(1).map((p, i) => (p.at - this.phrase[i].at) / 1000); }
  private listen() {
    const n = this.phrase.length, gaps = this.gaps(), forces = this.phrase.map((p) => p.force); this.phrase = [];
    if (!this.duet || n < 4) return;
    this.say(this.player!.answer(gaps, forces, Math.min(12, Math.max(6, n))));
  }
  private say(a: ReturnType<Player["answer"]>) {
    this.on.state("answering");
    for (const x of a) this.timers.push(window.setTimeout(() => this.sound(x.notes, x.force, "partner"), x.at * 1000));
    this.timers.push(window.setTimeout(() => { this.on.state("ready"); this.lastZone = -1; }, a[a.length - 1].at * 1000 + 600));
  }
  /** The partner goes first, for anyone who wants to hear it before touching anything. */
  async lead() { await this.start(); this.stopOthers(); clearTimeout(this.wait); this.phrase = []; this.say(this.player!.answer([0.42, 0.42, 0.21, 0.21, 0.84], [0.5, 0.35, 0.6], 10)); }
  private stopOthers() { if (this.timers.length) { this.timers.forEach(clearTimeout); this.timers = []; this.on.state("ready"); } }
  /** Your own last taps, on the white keys of an ordinary piano: what your hands did without the model. */
  plain() {
    const t = this.taps.slice(-24); if (!t.length || !this.ready) return 0;
    this.stopOthers(); clearTimeout(this.wait); this.phrase = []; this.on.state("replaying");
    const white: number[] = []; for (let n = this.mood.low; n <= this.mood.high; n++) if ([0, 2, 4, 5, 7, 9, 11].includes(n % 12)) white.push(n);
    let at = 0; t.forEach((x, i) => { if (i) at += Math.min(1200, x.at - t[i - 1].at); this.timers.push(window.setTimeout(() => this.sound([white[Math.round(x.place * (white.length - 1))]], x.force, "plain"), at)); });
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
  close() { this.hush(); this.stopRecord(); void this.piano?.ctx.close(); }
}
