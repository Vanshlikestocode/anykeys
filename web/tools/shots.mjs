// Muted visual review shots into ../review. Needs the server on 3936.
import { chromium } from "@playwright/test";
const out = "../review/shots"; const b = await chromium.launch({ channel: "chrome", args: ["--mute-audio", "--use-angle=metal"] });
const watch = (p) => { p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("console", m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("pageerror", String(e))); };
const go = async (p, i) => { await p.evaluate((i) => { const e = document.querySelectorAll(".scene")[i]; scrollTo(0, e.offsetTop + 60); }, i); await p.waitForTimeout(2200); };
async function story(name, opts, touch) {
  const c = await b.newContext(opts), p = await c.newPage(); watch(p); await p.goto("http://localhost:3936/"); await p.waitForTimeout(2500); const s = (n) => p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: "jpeg", quality: 82 }); await s("0");
  const { width: w, height: h } = opts.viewport; const tap = (x, y) => touch ? p.touchscreen.tap(w * x, h * y) : p.mouse.click(w * x, h * y);
  await tap(.5, .78); await p.waitForTimeout(2500); for (const x of [.4, .5, .62, .7, .55, .45]) { await tap(x, .78); await p.waitForTimeout(240); } await s("0-playing"); console.log(name, "status", await p.evaluate(() => ({ taps: play.inst.taps.length, ready: play.inst.ready, fps: Math.round(play.field.fps) })));
  for (let i = 1; i < 6; i++) { await go(p, i); if (i === 1) { await tap(.35, .62); await p.waitForTimeout(700); } await s(i); }
  console.log(name, "overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), "fps", await p.evaluate(() => Math.round(play.field.fps)));
  await p.goto("http://localhost:3936/play"); await p.waitForTimeout(2500); await tap(.5, .72); await p.waitForTimeout(1800); for (const x of [.4, .52, .6]) { await tap(x, .72); await p.waitForTimeout(200); } await s("play"); await c.close();
}
await story("desk", { viewport: { width: 1440, height: 900 } }); await story("phone", { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true); await b.close();
