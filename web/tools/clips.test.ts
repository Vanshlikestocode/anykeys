// npx vitest run --config tools/vitest.config.ts : beginner-style gestures -> notes from the AI and from snap-to-scale.
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "vitest";
import { Net } from "../src/engine/net";
import { MOODS } from "../src/engine/moods";
import { Mood, Player, moveFrom, rng } from "../src/engine/player";
type G = { at: number; key: number; force: number };
/** Untrained hands: a wandering finger, uneven taps, the odd sweep. No music knowledge in here. */
function hands(seed: number, pace: number): G[] {
  const r = rng(seed), out: G[] = []; let t = 0, k = 3, dir = 1;
  while (t < 24) {
    if (r() < 0.12) dir = -dir;
    if (r() < 0.14) { for (let i = 0; i < 4 + r() * 3 && k + dir >= 0 && k + dir < 8; i++) { k += dir; out.push({ at: t, key: k, force: 0.3 + 0.2 * r() }); t += pace * 0.34 * (0.85 + 0.3 * r()); } dir = -dir; }
    else { const q = r(); k = Math.max(0, Math.min(7, k + (q < 0.2 ? 0 : q < 0.75 ? dir : dir * (2 + Math.floor(r() * 3))))); out.push({ at: t, key: k, force: out.length % 4 === 0 ? 0.75 : 0.25 + 0.3 * r() }); t += pace * (r() < 0.2 ? 2 : r() < 0.3 ? 0.5 : 1) * (0.9 + 0.2 * r()); }
  }
  return out;
}
/** Fixed scale under eight keys, with a scale triad under the harder presses: as good as rules get without being a model. */
function snap(m: Mood, g: G) {
  const s: number[] = []; for (let n = m.low; n <= m.high; n++) if (m.home.includes(n % 12)) s.push(n);
  const mid = Math.floor(s.length / 2) - 4 + g.key, n = [s[mid]];
  if (g.force > 0.45 && mid >= 4) n.push(s[mid - 2], s[mid - 4]);
  return n;
}
test("clips", () => {
  const b = readFileSync("public/model.bin"); const net = new Net(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  const clips = [];
  for (let i = 0; i < 10; i++) {
    const m = MOODS[i % MOODS.length], g = hands(100 + i, [0.5, 0.62, 0.32, 0.42, 0.55, 0.7, 0.36][i % 7]), p = new Player(net, m, rng(i + 1));
    let last = g[0];
    const ai = g.map((x, j) => { const n = p.press(j ? moveFrom(x.key - last.key) : 0, j ? x.at - last.at : 1, x.force, x.key / 7); last = x; return { at: x.at, notes: n, force: x.force }; });
    clips.push({ mood: m.name, ai, snap: g.map((x) => ({ at: x.at, notes: snap(m, x), force: x.force })) });
  }
  writeFileSync("../review/clips.json", JSON.stringify(clips));
});
