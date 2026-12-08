// One GRU step per press, in plain typed arrays: runs inside the key handler, so there is no async hop before the sound.
export const LO = 21, NP = 88, STOP = 88, K = 4;
export const GAPS = Array.from({ length: 15 }, (_, i) => 0.06 * Math.pow(4 / 0.06, i / 14));
/** Bin of the gap (seconds) since the last press; same as numpy searchsorted. */
export function gapBin(dt: number): number { let i = 0; while (i < GAPS.length && GAPS[i] < dt) i++; return i; }
/** Gap that sits in the middle of a bin, for the duet partner's rhythm. */
export function gapOf(bin: number): number {
  if (bin <= 0) return 0.06;
  if (bin >= GAPS.length) return 4;
  return Math.sqrt(GAPS[bin - 1] * GAPS[bin]);
}
export type Chord = number[]; // pitch indices, highest first, 1..K of them

type Mat = { r: number; c: number; w: Float32Array };
type Header = { cfg: { d: number; e: number; layers: number }; tensors: { name: string; shape: number[]; at: number; scaleAt: number }[]; bytes: number };

/** out = M x (+ add into out when `add`) */
function mul(m: Mat, x: Float32Array, out: Float32Array, off = 0): void {
  const { r, c, w } = m;
  for (let i = 0, p = 0; i < r; i++) {
    let a = 0, b = 0, j = 0;
    for (; j + 3 < c; j += 4, p += 4) {
      a += w[p] * x[j] + w[p + 1] * x[j + 1];
      b += w[p + 2] * x[j + 2] + w[p + 3] * x[j + 3];
    }
    for (; j < c; j++, p++) a += w[p] * x[j];
    out[off + i] = a + b;
  }
}
const sig = (x: number) => 1 / (1 + Math.exp(-x));

export class Net {
  readonly d: number; readonly e: number; readonly layers: number;
  private t: Record<string, Mat> = {};
  h: Float32Array[];
  private x: Float32Array; private cat: Float32Array; private a: Float32Array; private b: Float32Array; private mid: Float32Array;
  readonly top = new Float32Array(NP); readonly low = new Float32Array(NP + 1);
  readonly nextG = new Float32Array(7); readonly nextD = new Float32Array(16);

  constructor(buf: ArrayBuffer) {
    const n = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Header;
    const base = 4 + n;
    if (buf.byteLength !== base + head.bytes) throw new Error("Music model file is incomplete");
    ({ d: this.d, e: this.e, layers: this.layers } = head.cfg);
    const i8 = new Int8Array(buf, base), dv = new DataView(buf, base);
    for (const s of head.tensors) {
      const r = s.shape[0], c = s.shape[1] ?? 1, w = new Float32Array(r * c);
      for (let i = 0; i < r; i++) {
        const k = dv.getFloat32(s.scaleAt + 4 * i, true);
        for (let j = 0; j < c; j++) w[i * c + j] = i8[s.at + i * c + j] * k;
      }
      this.t[s.name] = { r, c, w };
    }
    this.h = Array.from({ length: this.layers }, () => new Float32Array(this.d));
    this.x = new Float32Array(2 * this.e); this.cat = new Float32Array(this.d + this.e);
    this.a = new Float32Array(3 * this.d); this.b = new Float32Array(3 * this.d); this.mid = new Float32Array(this.e);
  }
  reset() { this.h.forEach((h) => h.fill(0)); }
  save() { return this.h.map((h) => h.slice()); }
  load(s: Float32Array[]) { s.forEach((v, i) => this.h[i].set(v)); }
  get state() { return this.h[this.layers - 1]; }

  private addRow(name: string, i: number, out: Float32Array, off = 0) {
    const m = this.t[name], p = i * m.c;
    for (let j = 0; j < m.c; j++) out[off + j] += m.w[p + j];
  }
  private chord(c: Chord, out: Float32Array, off = 0) {
    this.addRow("topemb.weight", c[0], out, off);
    for (const n of c) this.addRow("pitch.weight", n, out, off);
  }
  private linear(name: string, x: Float32Array, out: Float32Array) {
    mul(this.t[name + ".weight"], x, out);
    const b = this.t[name + ".bias"].w;
    for (let i = 0; i < b.length; i++) out[i] += b[i];
  }
  /** Hears the previous press, the gap and the gesture; fills `top` with a score for each piano key. */
  step(prev: Chord, gap: number, g: number) {
    const { x, e, d, a, b } = this;
    x.fill(0); this.chord(prev, x, 0); this.addRow("gemb.weight", g, x, e); this.addRow("demb.weight", gap, x, e);
    let inp: Float32Array = x;
    for (let l = 0; l < this.layers; l++) {
      const h = this.h[l];
      mul(this.t[`rnn.weight_ih_l${l}`], inp, a); mul(this.t[`rnn.weight_hh_l${l}`], h, b);
      const bi = this.t[`rnn.bias_ih_l${l}`].w, bh = this.t[`rnn.bias_hh_l${l}`].w;
      for (let i = 0; i < d; i++) {
        const r = sig(a[i] + bi[i] + b[i] + bh[i]), z = sig(a[d + i] + bi[d + i] + b[d + i] + bh[d + i]);
        const n = Math.tanh(a[2 * d + i] + bi[2 * d + i] + r * (b[2 * d + i] + bh[2 * d + i]));
        h[i] = (1 - z) * n + z * h[i];
      }
      inp = h;
    }
    this.cat.set(this.state); this.cat.fill(0, d); this.addRow("gemb.weight", g, this.cat, d);
    this.linear("top", this.cat, this.top);
  }
  /** Scores for the next lower note (or STOP), given the notes already chosen. */
  lower(chosen: Chord) {
    this.cat.set(this.state); this.cat.fill(0, this.d);
    for (const n of chosen) this.addRow("pitch.weight", n, this.cat, this.d);
    this.linear("low1", this.cat, this.mid); this.relu(); this.linear("low2", this.mid, this.low);
  }
  /** What a pianist would do next: fills nextG (gesture) and nextD (gap). Used by the duet partner. */
  next(c: Chord) {
    this.cat.set(this.state); this.cat.fill(0, this.d); this.chord(c, this.cat, this.d);
    this.linear("nx1", this.cat, this.mid); this.relu(); this.linear("nxg", this.mid, this.nextG); this.linear("nxd", this.mid, this.nextD);
  }
  private relu() { for (let i = 0; i < this.mid.length; i++) if (this.mid[i] < 0) this.mid[i] = 0; }
}
