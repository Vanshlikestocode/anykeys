import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { Net } from "../../src/engine/net";
const f = JSON.parse(readFileSync("tests/parity.json", "utf8")), b = readFileSync("public/model.bin");
const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const near = (a: Float32Array, e: number[]) => e.forEach((v, i) => expect(Math.abs(a[i] - v)).toBeLessThan(0.002));
test("browser engine gives the same scores as Python", () => {
  const n = new Net(buf);
  f.prev.forEach((p: number[], i: number) => { n.step(p, f.d[i], f.g[i]); near(n.top, f.top[i]); n.lower([f.cur[i][0]]); near(n.low, f.low0[i]); n.next(f.cur[i]); near(n.nextG, f.ng[i]); near(n.nextD, f.nd[i]); });
});
test("a cut-off model file is refused", () => { expect(() => new Net(buf.slice(0, buf.byteLength - 8))).toThrow("incomplete"); });
