// Makes the share picture. Needs the server on 3936. Muted.
import { chromium } from "@playwright/test"; const b = await chromium.launch({ channel: "chrome", args: ["--mute-audio", "--use-angle=metal"] }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto("http://localhost:3936/"); await p.waitForSelector(".field.live"); await p.addStyleTag({ content: ".top .set,.card{display:none!important}.name{font-size:34px!important}" }); await p.waitForTimeout(1500);
await p.evaluate(() => { [48, 55, 60, 64, 67, 72, 76].forEach((n, i) => setTimeout(() => window.play.field.strike(n, 0.9, "you", true), i * 130)); }); await p.waitForTimeout(1500); await p.screenshot({ path: "src/app/opengraph-image.jpg", type: "jpeg", quality: 86 }); await b.close();
