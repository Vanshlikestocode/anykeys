// Press-to-sound delay in real Chrome, silent. Needs the production server on 3936.
import { chromium } from "@playwright/test";
const br = await chromium.launch({ channel: "chrome", args: ["--mute-audio"], headless: process.argv[2] !== "headed" });
const p = await br.newPage(); await p.goto("http://localhost:3936/lab"); await p.waitForTimeout(800); await p.mouse.click(200, 200); await p.getByText("ready").waitFor({ timeout: 30000 });
const ks = "asdfjkl;"; for (let i = 0; i < 300; i++) { await p.keyboard.press(ks[(i * 5 + (i >> 2)) % 8]); await p.waitForTimeout(60 + (i * 37) % 120); }
const l = await p.evaluate(() => ({ ...window.lab, stats: window.lab.stats() })), q = (a, f) => +[...a].sort((x, y) => x - y)[Math.floor(a.length * f)].toFixed(2);
console.log(JSON.stringify({ n: l.rows.length, p50: q(l.rows, .5), p95: q(l.rows, .95), max: q(l.rows, .9999), think50: q(l.think, .5), think95: q(l.think, .95), base: l.base, out: l.out, stats: l.stats, ua: br.version() })); await br.close();
