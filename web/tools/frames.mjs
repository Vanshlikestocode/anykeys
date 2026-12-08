// node tools/frames.mjs out-dir url... : muted screenshots of scene frames. Needs the server on 3936.
import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", args: ["--mute-audio", "--use-angle=metal", "--enable-gpu"] }); const [, , out, ...qs] = process.argv; let i = 0;
for (const q of qs) { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 600))); p.on("pageerror", (e) => console.log(String(e)));
  await p.goto("http://localhost:3936/lab/field" + q); await p.waitForTimeout(3500); await p.evaluate(() => { const f = window.field; [[64, .8], [60, .5], [55, .5], [72, .9]].forEach(([m, v], j) => setTimeout(() => f.strike(m, v, j == 3 ? "partner" : "you", true), j * 180)); }); await p.waitForTimeout(900); console.log(q, "fps", await p.evaluate(() => Math.round(window.field.fps)));
  await p.screenshot({ path: `${out}/f${i++}.jpg`, type: "jpeg", quality: 80 }); await p.close(); } await b.close();
