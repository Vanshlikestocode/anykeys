import { Chord, K, LO, NP, Net, STOP, gapBin, gapOf } from "./net";

export type Move = -3 | -2 | -1 | 0 | 1 | 2 | 3;
export type Mood = {
  id: string; name: string; line: string;
  /** Opening chords the model hears before you start (midi, highest first). This is what sets the key and character. */
  seed: number[][];
  /** Pitch classes that feel at home; others get `pull` subtracted. Gentle, so the model can still leave. */
  home: number[]; pull: number;
  low: number; high: number; // the stretch of piano under your hand (midi)
  gap: number; // seconds between seed chords: how unhurried it feels
  temp: number;
};
/** Distance between two places on the instrument -> how far the tune moves. */
export function moveFrom(deltaKeys: number): Move {
  const a = Math.abs(deltaKeys), m = a === 0 ? 0 : a === 1 ? 1 : a <= 3 ? 2 : 3;
  return (Math.sign(deltaKeys) * m || 0) as Move;
}
const SPAN = [[0, 0], [1, 2], [3, 5], [6, 24]];

export function sample(score: Float32Array, temp: number, rnd: () => number): number {
  let max = -Infinity;
  for (let i = 0; i < score.length; i++) if (score[i] > max) max = score[i];
  if (max === -Infinity) return -1;
  let sum = 0;
  const p = new Float32Array(score.length);
  for (let i = 0; i < score.length; i++) { const v = score[i] === -Infinity ? 0 : Math.exp((score[i] - max) / temp); p[i] = v; sum += v; }
  let r = rnd() * sum, last = 0;
  for (let i = 0; i < p.length; i++) { if (p[i] > 0) { last = i; r -= p[i]; if (r <= 0) return i; } }
  return last;
}
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Player {
  private prev: Chord = [60 - LO];
  private heard = false;
  /** How likely each of the 88 keys was at the last press: what the scene shows. */
  readonly odds = new Float32Array(NP);
  constructor(readonly net: Net, private mood: Mood, private rnd: () => number = Math.random) { this.setMood(mood); }
  get lastTop() { return this.prev[0] + LO; }

  setMood(m: Mood) {
    this.mood = m; this.net.reset(); this.heard = false;
    const s = m.seed.map((c) => c.map((n) => n - LO).sort((a, b) => b - a).slice(0, K));
    this.prev = s[0];
    for (let i = 1; i < s.length; i++) this.hear(s[i], m.gap);
  }
  /** Let the model hear a press somebody else chose. */
  private hear(c: Chord, gap: number) {
    const iv = c[0] - this.prev[0], a = Math.abs(iv), m = a === 0 ? 0 : a <= 2 ? 1 : a <= 5 ? 2 : 3;
    this.net.step(this.prev, gapBin(gap), 3 + Math.sign(iv) * m); this.prev = c;
  }
  /**
   * One press. move: how the tune moves; gap: seconds since the last press; force 0..1; place 0..1: where on the instrument.
   * key: the piano key (midi) actually pressed. The whole piano is then in reach, and the top note is at most 3 semitones from that key.
   * Returns midi notes, highest first. The first press of a visit starts at the place you touched.
   */
  press(move: Move, gap: number, force: number, place: number | null, key?: number): number[] {
    const { net, mood } = this, { top, low } = net, from = this.prev[0];
    const first = !this.heard; this.heard = true;
    net.step(this.prev, gapBin(gap), 3 + move);
    const lo = key ? 0 : mood.low - LO, hi = key ? NP - 1 : mood.high - LO, want = key ? key - LO : place === null ? null : lo + place * (hi - lo), near = key ? 2 : 9;
    const s = Math.sign(move), [a, b] = SPAN[Math.abs(move)];
    const score = new Float32Array(NP); let any = false;
    const fits = (i: number) => key ? Math.abs(i - want!) <= 3 : first ? Math.abs(i - (want ?? from)) <= 5 : (i - from) * (s || 1) >= a && (i - from) * (s || 1) <= b;
    for (let pass = 0; pass < 2 && !any; pass++) // second pass: the gesture ran off the end of the range, so stay inside it
      for (let i = 0; i < NP; i++) {
        const ok = i >= lo - 4 && i <= hi + 4 && (pass === 1 || fits(i));
        score[i] = ok ? top[i] : -Infinity; any ||= ok;
        if (!ok) continue;
        if (pass === 1) score[i] -= Math.abs(i - from) * 0.8;
        if (key && !first && Math.sign(i - from) !== s) score[i] -= 5; // rise when the hand rises
        if (!mood.home.includes((i + LO) % 12)) score[i] -= mood.pull;
        if (want !== null) score[i] -= ((i - want) / near) ** 2; // the same place should sound like the same place
      }
    let mx = -Infinity, sum = 0; for (const v of score) if (v > mx) mx = v;
    for (let i = 0; i < NP; i++) sum += this.odds[i] = Math.exp((score[i] - mx) / mood.temp);
    for (let i = 0; i < NP; i++) this.odds[i] /= sum;
    const out: Chord = [sample(score, mood.temp, this.rnd)];
    // Force thickens the harmony: a light touch stays thin.
    const want2 = 1 + Math.round(force * (K - 1));
    for (let k = 1; k < K; k++) {
      net.lower(out);
      for (let i = out[k - 1]; i < NP; i++) low[i] = -Infinity;
      for (let i = 0; i < NP; i++) {
        if (i + LO < 33 && out[0] - i > 4) low[i] = -Infinity;
        else if (!mood.home.includes((i + LO) % 12)) low[i] -= mood.pull;
        if (out.some((n) => n - i === 1 || n - i === 13)) low[i] -= 3; // rub a semitone only when the model insists
      }
      low[STOP] += k >= want2 ? 2.5 : -1.2 * (want2 - k) * force;
      const n = sample(low, mood.temp, this.rnd);
      if (n === STOP || n < 0) break;
      out.push(n);
    }
    this.prev = out;
    return out.map((n) => n + LO);
  }
  /** One-switch play: you give the moment and the force, the model gives the shape. */
  tap(gap: number, force: number) { this.net.next(this.prev); return this.press((sample(this.net.nextG, 0.8, this.rnd) - 3) as Move, gap, force, 0.5); }
  /** The duet partner's answer: your rhythm, its own shape, then home. Offsets in seconds. */
  answer(gaps: number[], forces: number[], count: number): { at: number; notes: number[]; force: number }[] {
    const out: { at: number; notes: number[]; force: number }[] = []; let at = 0;
    for (let i = 0; i < count; i++) {
      this.net.next(this.prev);
      const g = sample(this.net.nextG, 0.8, this.rnd) - 3;
      let gap = gaps.length ? gaps[i % gaps.length] : gapOf(sample(this.net.nextD, 0.8, this.rnd));
      gap = Math.min(1.6, Math.max(0.11, gap)); if (i) at += gap;
      const last = i === count - 1;
      const force = last ? 0.75 : 0.25 + 0.5 * (forces[i % Math.max(1, forces.length)] ?? 0.4);
      out.push({ at, notes: this.press((last && g === 0 ? -1 : g) as Move, gap, force, 0.5), force });
    }
    return out;
  }
}
