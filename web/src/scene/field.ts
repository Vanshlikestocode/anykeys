import * as T from "three";
import { LEAVES, STRAND, SKY, SEED, RAYS, FINAL, TRI } from "./shaders";
// A field of pampas grass. The front row is a piano: 88 plumes, low notes left, high notes right.
export type Palette = { hi: string; mid: string; low: string; sun: string; shade: string; leaf: string; plume: string; you: string; partner: string };
export const PALETTES: Record<string, Palette> = {
  verdigris: { hi: "#127c7c", mid: "#79c9ae", low: "#f7c588", sun: "#ffdca0", shade: "#1f0f0a", leaf: "#85460f", plume: "#eeb489", you: "#ff3a0a", partner: "#5dffd9" },
  persimmon: { hi: "#d9485f", mid: "#ff9a76", low: "#ffd5b0", sun: "#fff3d6", shade: "#0d2b2c", leaf: "#2d6a60", plume: "#f7c3bd", you: "#fff1a8", partner: "#57f0d2" },
  heather: { hi: "#6b5f9e", mid: "#d08bb0", low: "#ffcf9e", sun: "#ffe9c9", shade: "#1c1124", leaf: "#6f5a3a", plume: "#e9d3e6", you: "#ffb000", partner: "#8af0ff" },
};
export type Stage = { eye: [number, number, number]; look: [number, number, number]; sun: number; side: number; level: number };
export const STAGES: Stage[] = [
  { eye: [0, 1.45, 5.6], look: [0, 2.3, 0], sun: 0.16, side: 0.16, level: 0 },
  { eye: [0, 2.2, 7.2], look: [0, 2.75, 0], sun: 0.24, side: -0.24, level: 1 },
  { eye: [-3.9, 0.75, 4.2], look: [0.4, 2.75, -1.4], sun: 0.13, side: 0.6, level: 0 },
  { eye: [0.5, 1.35, 3.1], look: [0.2, 2.55, 0], sun: 0.2, side: 0.04, level: 0 },
  { eye: [0, 1.3, 7.4], look: [0, 3.0, 0], sun: 0.3, side: -0.35, level: 0 },
  { eye: [0, 1.1, 6.4], look: [0, 3.6, -4], sun: 0.015, side: 0.1, level: 0 },
];
const KEYS = 88, GUSTS = 8, SEEDS = 2400, LOW = 36, HIGH = 92;
const rnd = (() => { let a = 77; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => t * t * (3 - 2 * t);

export class Field {
  private r: T.WebGLRenderer; private cam = new T.PerspectiveCamera(42, 1, 0.1, 140); private scene = new T.Scene(); private rt: T.WebGLRenderTarget; private rtRay: T.WebGLRenderTarget;
  private quad = new T.Mesh(new T.BufferGeometry()); private qScene = new T.Scene(); private qCam = new T.Camera();
  private ray: T.ShaderMaterial; private fin: T.ShaderMaterial;
  private keyData = new Float32Array(KEYS * 4); private keyTex: T.DataTexture; private key: { x: number; v: number; glow: number; who: number; level: number; want: number }[] = [];
  private gust = Array.from({ length: GUSTS }, () => new T.Vector4(0, 0, 99, 0)); private gi = 0; private si = 0; private seeds!: T.BufferGeometry; private kept = 0;
  private u: Record<string, T.IUniform>; private t = 0; private last = 0; private raf = 0; private sunUp = 0; private sunWant = 0; private wind = 0.35; private pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0 };
  private target = 0; get progress() { return this.target; } set progress(v: number) { this.target = v; if (this.still && this.fin) this.draw(0); }
  private dusk: [T.Color, T.Color, T.Color][] = []; private prog = 0; fps = 0; private still: boolean; private half = 3; private seen = true; private ro: ResizeObserver; private io: IntersectionObserver; private vis = () => this.run();
  constructor(private el: HTMLElement, o: { palette?: string; still?: boolean; lite?: boolean; progress?: number } = {}) {
    this.still = !!o.still; this.progress = this.prog = o.progress ?? 0;
    this.r = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false });
    this.r.setPixelRatio(Math.min(devicePixelRatio, o.lite ? 1.5 : 1.5)); el.appendChild(this.r.domElement); this.r.domElement.setAttribute("aria-hidden", "true");
    for (let i = 0; i < KEYS; i++) this.key.push({ x: 0, v: 0, glow: 0, who: 0, level: 0.5, want: 0.5 });
    this.keyTex = new T.DataTexture(this.keyData, KEYS, 1, T.RGBAFormat, T.FloatType); this.keyTex.needsUpdate = true;
    const c = (h: string) => ({ value: new T.Color(h) }), p = PALETTES[o.palette ?? "verdigris"] ?? PALETTES.verdigris;
    this.u = { uT: { value: 0 }, uKeys: { value: this.keyTex }, uGust: { value: this.gust }, uSun: { value: new T.Vector3(0, 0.1, -1) }, uStep: { value: 0.13 }, uWind: { value: 0.35 }, uLevel: { value: 0 }, uPoint: { value: new T.Vector3(0, 1.8, 0) }, uTouch: { value: 0 }, uEye: { value: this.cam.position }, uInvVP: { value: new T.Matrix4() }, uPx: { value: 1 },
      cHi: c(p.hi), cMid: c(p.mid), cLow: c(p.low), cSun: c(p.sun), cShade: c(p.shade), cLeaf: c(p.leaf), cPlume: c(p.plume), cYou: c(p.you), cPartner: c(p.partner) };
    for (const [n, dark] of [["cHi", "#07202c"], ["cMid", "#20575c"], ["cLow", "#e0692e"], ["cSun", "#ff9a52"], ["cLeaf", "#4a1c0c"], ["cPlume", "#b56a4c"]]) this.dusk.push([this.u[n].value as T.Color, (this.u[n].value as T.Color).clone(), new T.Color(dark)]);
    this.rt = new T.WebGLRenderTarget(2, 2, { samples: 4, type: T.HalfFloatType }); this.rtRay = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType });
    this.build(!!o.lite);
    const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const sky = new T.Mesh(tri, new T.ShaderMaterial({ ...SKY, uniforms: this.u, depthWrite: false, depthTest: false })); sky.frustumCulled = false; sky.renderOrder = -1; this.scene.add(sky);
    this.ray = new T.ShaderMaterial({ vertexShader: TRI, fragmentShader: RAYS, uniforms: { t: { value: this.rt.texture }, s: { value: new T.Vector2() }, f: { value: 1 } }, depthTest: false, depthWrite: false });
    this.fin = new T.ShaderMaterial({ vertexShader: TRI, fragmentShader: FINAL, uniforms: { t: { value: this.rt.texture }, g: { value: this.rtRay.texture }, uT: this.u.uT }, depthTest: false, depthWrite: false });
    this.quad.geometry = tri; this.quad.frustumCulled = false; this.qScene.add(this.quad);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); this.size();
    this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.run(); }); this.io.observe(el); document.addEventListener("visibilitychange", this.vis); this.run();
  }
  private build(lite: boolean) {
    const ribbon = (segs: number) => { // x -1..1 across, y 0..1 along, tip closes
      const v: number[] = [], ix: number[] = []; for (let i = 0; i < segs; i++) v.push(-1, i / segs, 0, 1, i / segs, 0); v.push(0, 1, 0);
      for (let i = 0; i < segs - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = (segs - 1) * 2; ix.push(a, a + 1, a + 2);
      const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g;
    };
    const add = (g: T.InstancedBufferGeometry, a: number[], b: number[], sh: { vertexShader: string; fragmentShader: string }) => { g.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute("b", new T.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = a.length / 4; const m = new T.Mesh(g, new T.ShaderMaterial({ ...sh, uniforms: this.u, side: T.DoubleSide })); m.frustumCulled = false; this.scene.add(m); };
    // leaves: a = x z height turn, b = seed kind width key
    const la: number[] = [], lb: number[] = [], sa: number[] = [], sb: number[] = [];
    for (let i = 0; i < (lite ? 16000 : 42000); i++) { const z = 2.2 - 46 * Math.pow(rnd(), 1.7), w = 5 + (6 - z) * 0.85; la.push((rnd() * 2 - 1) * w, z, 0.5 + rnd() * 0.75, rnd() * 6.283); lb.push(rnd(), 0, 0.011 + rnd() * 0.012 + Math.max(0, -z) * 0.0012, -1); }
    // plumes: a = x z height key, b = u angle length seed
    const plume = (x: number, z: number, h: number, key: number, n: number, size: number) => { la.push(x, z, h, rnd() * 6.283); lb.push(rnd(), 1, 0.009 * size, key); for (let i = 0; i < n; i++) { sa.push(x, z, h, key); sb.push(i / n, rnd() * 6.283, size * (0.7 + 0.6 * rnd()), Math.floor(rnd() * 1000) / 1000); } };
    for (let i = 0; i < KEYS; i++) plume(i, -0.2 + (rnd() - 0.5) * 0.9, 1.15 + rnd() * 0.85, i, lite ? 170 : 400, 0.95 + rnd() * 0.25);
    for (let i = 0; i < (lite ? 170 : 460); i++) { const z = -1.6 - 34 * Math.pow(rnd(), 1.4), w = 3.5 - z * 0.8; plume((rnd() * 2 - 1) * w, z, 1.2 + rnd() * 0.8, -1, z > -8 ? (lite ? 70 : 120) : 44, 1 + Math.max(0, -z) * 0.02); }
    add(ribbon(5), la, lb, LEAVES); add(ribbon(4), sa, sb, STRAND);
    const g = (this.seeds = new T.BufferGeometry()); for (const n of ["position", "vel", "col"]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(SEEDS * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("life", new T.BufferAttribute(new Float32Array(SEEDS * 2).fill(-99), 2).setUsage(T.DynamicDrawUsage));
    const pts = new T.Points(g, new T.ShaderMaterial({ ...SEED, uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); pts.frustumCulled = false; this.scene.add(pts);
  }
  private size() {
    const w = Math.max(2, this.el.clientWidth), h = Math.max(2, this.el.clientHeight); this.r.setSize(w, h); const d = this.r.getPixelRatio();
    this.rt.setSize(w * d, h * d); this.rtRay.setSize(Math.ceil((w * d) / 3), Math.ceil((h * d) / 3)); this.cam.aspect = w / h; this.cam.fov = w < h ? 52 : 42; this.cam.updateProjectionMatrix();
    this.half = Math.tan((this.cam.fov * Math.PI) / 360) * 5.6 * this.cam.aspect; this.u.uStep.value = (this.half * 2 * (w < h ? 1.02 : 0.96)) / (HIGH - LOW); this.u.uPx.value = h * d; if (this.still) this.draw(0);
  }
  /** Which piano key is under a place across the screen, 0..1. */
  midiAt(x: number) { return LOW + x * (HIGH - LOW); }
  private keyX(i: number) { return (i - (LOW + HIGH) / 2 + 21) * this.u.uStep.value; }
  strike(midi: number, force: number, who: "you" | "partner" | "plain", lead: boolean, keep = true) {
    const i = midi - 21, k = this.key[i]; if (!k) return; const dir = who === "partner" ? -1 : 1, x = this.keyX(i), w = who === "partner" ? -1 : who === "you" ? 1 : 0.35;
    k.v += dir * (3 + 7 * force); k.glow = Math.min(1.6, 0.75 + force * 0.8); k.who = w;
    for (const s of [-2, -1, 1, 2]) { const n = this.key[i + s]; if (n) n.v += (dir * (1 + 4 * force)) / Math.abs(s); }
    if (this.still) { k.x = 0; k.v = 0; this.draw(0); window.setTimeout(() => { k.glow = 0; this.draw(0); }, 700); return; }
    if (!lead) return;
    const g = this.gust[this.gi++ % GUSTS]; g.set(x, 0, 0, dir * (0.35 + force * 0.8)); this.wind = Math.min(1.1, this.wind + 0.08 + 0.1 * force); this.sunWant = lerp(this.sunWant, (midi - 64) / 26, 0.3);
    const c = (who === "partner" ? this.u.cPartner : this.u.cYou).value as T.Color; if (who === "plain") return;
    for (let n = 0; n < 16; n++) this.seed(x + (rnd() - 0.5) * 0.15, 1.9 + rnd() * 0.6, (rnd() - 0.5) * 0.2, (rnd() * 0.7 + 0.15) * dir, 0.25 + rnd() * 0.5, -rnd() * 0.5, c, 3 + rnd() * 3);
    // one seed is kept: the tune you played stays in the sky
    if (!keep) return; const q = this.kept++, wide = this.cam.aspect < 1 ? 2.2 : 5.2, hang = ((q % 64) / 63) * 2 * wide - wide, hy = 4.3 + (midi - 48) * 0.07 + Math.floor(q / 64) * 0.25; this.seed(hang, hy, -5, x - hang, 2 - hy, 5, c, 900);
  }
  private seed(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: T.Color, life: number) {
    const i = this.si++ % SEEDS, a = this.seeds.attributes; a.position.setXYZ(i, x, y, z); a.vel.setXYZ(i, vx, vy, vz); a.col.setXYZ(i, c.r, c.g, c.b); a.life.setXY(i, this.t, life); for (const n in a) (a[n] as T.BufferAttribute).needsUpdate = true;
  }
  /** Height of each plume, 0..1, used by the story: the model's odds, or a chart. */
  levels(v: ArrayLike<number> | null) { this.key.forEach((k, i) => { k.want = v ? v[i] : 0.5; }); if (this.still) { this.key.forEach((k) => { k.level = k.want; }); this.draw(0); } }
  point(x: number, y: number, on: boolean) { this.pointer.tx = x * 2 - 1; this.pointer.ty = 1 - y * 2; this.pointer.on = on ? 1 : 0; }
  private run() { cancelAnimationFrame(this.raf); if (this.still) { this.draw(0); return; } if (document.hidden || !this.seen) return; this.last = performance.now(); const f = (n: number) => { this.raf = requestAnimationFrame(f); const dt = Math.min(0.05, (n - this.last) / 1000); this.fps = lerp(this.fps, 1000 / Math.max(1, n - this.last), 0.05); this.last = n; this.draw(dt); }; this.raf = requestAnimationFrame(f); }
  private draw(dt: number) {
    const u = this.u, P = this.pointer; this.t += dt; u.uT.value = this.still ? 12 : this.t;
    const k6 = 1 - Math.exp(-dt * 6); this.prog = this.still ? this.progress : lerp(this.prog, this.progress, 1 - Math.exp(-dt * 5)); P.x = lerp(P.x, P.tx, k6); P.y = lerp(P.y, P.ty, k6); u.uTouch.value = lerp(u.uTouch.value, P.on, k6);
    for (let i = 0; i < KEYS; i++) { const k = this.key[i]; k.v += (-k.x * 60 - k.v * 5.5) * dt; k.x += k.v * dt; k.glow *= Math.exp(-dt * 1.5); k.level = lerp(k.level, k.want, 1 - Math.exp(-dt * 7)); this.keyData.set([k.x, k.level, k.glow, k.who], i * 4); } this.keyTex.needsUpdate = true;
    for (const g of this.gust) g.z += dt; this.wind = lerp(this.wind, 0.35, 1 - Math.exp(-dt * 0.5)); u.uWind.value = this.wind; this.sunWant *= Math.exp(-dt * 0.04); this.sunUp = lerp(this.sunUp, this.sunWant, 1 - Math.exp(-dt * 1.2));
    const p = Math.max(0, Math.min(STAGES.length - 1.0001, this.prog)), A = STAGES[Math.floor(p)], B = STAGES[Math.floor(p) + 1], f = ease(p % 1), m = (a: number, b: number) => lerp(a, b, f);
    const back = this.cam.aspect < 1 ? 1.12 : 1, sway = this.still ? 0 : Math.sin(this.t * 0.31) * 0.05;
    this.cam.position.set(m(A.eye[0], B.eye[0]) + P.x * 0.22 + sway, m(A.eye[1], B.eye[1]) + P.y * 0.1 + sway * 0.4, m(A.eye[2], B.eye[2]) * back); this.cam.lookAt(m(A.look[0], B.look[0]) + P.x * 0.1, m(A.look[1], B.look[1]), m(A.look[2], B.look[2])); this.cam.updateMatrixWorld();
    const night = Math.max(0, Math.min(1, (p - 4.15) / 0.75)); for (const [v, day, dark] of this.dusk) v.copy(day).lerp(dark, night);
    u.uLevel.value = m(A.level, B.level); const el = Math.max(-0.03, m(A.sun, B.sun) + this.sunUp * 0.14); (u.uSun.value as T.Vector3).set(m(A.side, B.side), el, -1).normalize();
    (u.uInvVP.value as T.Matrix4).multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse).invert();
    const far = new T.Vector3(P.x, P.y, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); const d = (0 - this.cam.position.z) / far.z; if (d > 0) (u.uPoint.value as T.Vector3).copy(this.cam.position).addScaledVector(far, d);
    this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam);
    const s = (u.uSun.value as T.Vector3).clone().multiplyScalar(60).add(this.cam.position).project(this.cam); (this.ray.uniforms.s.value as T.Vector2).set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); this.ray.uniforms.f.value = s.z < 1 ? 1 : 0;
    this.quad.material = this.ray; this.r.setRenderTarget(this.rtRay); this.r.render(this.qScene, this.qCam); this.quad.material = this.fin; this.r.setRenderTarget(null); this.r.render(this.qScene, this.qCam);
  }
  close() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener("visibilitychange", this.vis); this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose(); }); this.ray.dispose(); this.fin.dispose(); this.rt.dispose(); this.rtRay.dispose(); this.keyTex.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
