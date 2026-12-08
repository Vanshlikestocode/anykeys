// Silent walkthrough video into ../review, using Chrome's own frames and the system ffmpeg. Needs the server on 3936.
import { chromium } from "@playwright/test"; import { mkdtempSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { execFileSync } from "node:child_process";
const b = await chromium.launch({ channel: "chrome", args: ["--mute-audio", "--use-angle=metal"] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.goto("http://localhost:3936/"); await p.waitForTimeout(3500); const dir = mkdtempSync(join(tmpdir(), "walk-")), s = await p.context().newCDPSession(p), list = [];
s.on("Page.screencastFrame", (f) => { const n = join(dir, `${list.length}.jpg`); writeFileSync(n, Buffer.from(f.data, "base64")); list.push([n, f.metadata.timestamp]); s.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
await s.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 1280, maxHeight: 800 });
for (const x of [.5, .4, .45, .5, .58, .54, .48, .62, .5]) { await p.mouse.move(1280 * x, 650, { steps: 6 }); await p.mouse.click(1280 * x, 650); await p.waitForTimeout(300); } await p.waitForTimeout(5500);
const end = await p.evaluate(() => document.body.scrollHeight - innerHeight); for (let y = 0; y <= end; y += 24) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(40); } await p.waitForTimeout(3500); await s.send("Page.stopScreencast"); await b.close();
writeFileSync(join(dir, "l.txt"), list.map(([n, t], i) => `file '${n}'\nduration ${Math.max(0.01, (list[i + 1]?.[1] ?? t + 0.1) - t).toFixed(4)}`).join("\n"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "l.txt"), "-vf", "fps=30,scale=1280:-2", "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", "../review/walkthrough.mp4"]); rmSync(dir, { recursive: true }); console.log("frames", list.length);
