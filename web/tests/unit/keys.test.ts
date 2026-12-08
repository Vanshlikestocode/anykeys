import { readFileSync } from "node:fs"; import { expect, test } from "vitest";
import { moveOf } from "../../src/engine/instrument"; import { MOODS } from "../../src/engine/moods"; import { Net } from "../../src/engine/net"; import { Player, rng } from "../../src/engine/player"; import { keyFor } from "../../src/ui/keys";
const b = readFileSync("public/model.bin"), net = new Net(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
test("all 88 keys play a real note close to the key pressed", () => {
  for (const mood of MOODS) {
    const p = new Player(net, mood, rng(3)); let last = -1, far = 0;
    for (let i = 0; i < 88; i++) { const key = 21 + ((i * 37) % 88), n = p.press(moveOf(last < 0 ? 0 : key - last), 0.3, 0.6, null, key); last = key; for (const x of n) { expect(x).toBeGreaterThanOrEqual(21); expect(x).toBeLessThanOrEqual(108); } far = Math.max(far, Math.abs(n[0] - key)); }
    expect(far).toBeLessThanOrEqual(3);
  }
}, 20000);
test("with AI help the tune rises when the hand rises", () => {
  const p = new Player(net, MOODS[0], rng(5)); let last = 60, prev = p.press(0, 0.4, 0.5, null, 60)[0], ok = 0, n = 0;
  for (let i = 1; i < 200; i++) { const key = 48 + ((i * 17) % 36), x = p.press(moveOf(key - last), 0.4, 0.5, null, key)[0]; if (key !== last) { n++; ok += Math.sign(x - prev) === Math.sign(key - last) ? 1 : 0; } last = key; prev = x; }
  expect(ok / n).toBeGreaterThan(0.95);
});
test("the computer keyboard reaches both ends of the piano", () => { expect(keyFor("KeyZ", 0)).toBe(48); expect(keyFor("KeyP", 0)).toBe(76); expect(keyFor("KeyX", -2)).toBe(26); expect(keyFor("KeyI", 3)).toBe(108); expect(keyFor("KeyN", -3)).toBe(21); expect(keyFor("KeyX", 5)).toBeNull(); });
