import AxeBuilder from "@axe-core/playwright"; import { expect, test, type Page } from "@playwright/test"; import { readFileSync } from "node:fs";
type W = Window & { play: { inst: { taps: { key: number }[]; ready: boolean; piano: { ctx: AudioContext; out: GainNode } | null; duet: boolean; help: boolean }; field: { fps: number; keyAt(x: number, y: number): number } | null } };
let bad: string[] = [];
test.beforeEach(({ page }) => { bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); }); });
const taps = (p: Page) => p.evaluate(() => (window as unknown as W).play.inst.taps.map((t) => t.key));
const ready = (p: Page) => p.waitForFunction(() => (window as unknown as W).play?.inst.ready, null, { timeout: 20000 });
const live = (p: Page) => p.waitForSelector(".field.live", { state: "attached", timeout: 20000 });
const wide = (p: Page) => (p.viewportSize()!.width > 700);
async function at(p: Page, x: number, y: number) { const s = p.viewportSize()!; if (wide(p)) await p.mouse.click(s.width * x, s.height * y); else await p.touchscreen.tap(s.width * x, s.height * y); }
async function play(p: Page) { await p.goto("/play"); await live(p); await at(p, 0.5, 0.62); await ready(p); await expect.poll(async () => (await taps(p)).length).toBe(1); }
const clean = () => expect(bad).toEqual([]);

test("silent until a tap, then plays within seconds", async ({ page }) => {
  await page.goto("/"); await live(page); await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as W).play.inst.piano)).toBeNull();
  const t = Date.now(); await at(page, 0.5, 0.55); await ready(page); await expect.poll(async () => (await taps(page)).length).toBe(1); expect(Date.now() - t).toBeLessThan(5000);
  expect(await page.evaluate(() => (window as unknown as W).play.inst.piano!.ctx.state)).toBe("running"); clean();
});
test("every page fits, and passes WCAG 2.2 AA checks in every scene", async ({ page }) => {
  test.setTimeout(120000);
  const audit = async (where: string) => { expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze(); expect(r.violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target + " " + (n.failureSummary ?? "")).join(" | ").slice(0, 400)}`)).toEqual([]); };
  await page.goto("/"); await live(page); for (let i = 0; i < 6; i++) { await page.evaluate((n) => scrollTo(0, document.querySelectorAll<HTMLElement>(".scene")[n].offsetTop + 60), i); await page.waitForTimeout(900); await audit(`scene ${i}`); }
  await page.goto("/play"); await live(page); await page.waitForTimeout(800); await audit("play"); clean();
});
test("buttons in view can be hit: big enough, not covered", async ({ page }) => {
  for (const url of ["/", "/play"]) { await page.goto(url); await live(page); await page.waitForTimeout(500);
    const r = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("button,a[href],[role=slider]")].flatMap((e) => { const b = e.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > innerHeight || (e as HTMLButtonElement).disabled) return []; const x = b.left + b.width / 2, y = b.top + b.height / 2, h = document.elementFromPoint(x, y), out: string[] = []; const n = `${e.textContent || e.getAttribute("aria-label")}`; if (b.left < 0 || b.right > innerWidth + 1) out.push(`${n} off screen`); if (e.getAttribute("role") !== "slider" && b.height < 24) out.push(`${n} is ${b.height}px tall`); if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && h && !e.contains(h) && !h.contains(e)) out.push(`${n} covered by ${h.className}`); return out; })); expect(r, url).toEqual([]); }
});
test("88 keys across the screen, low left to high right", async ({ page }) => {
  test.skip(!wide(page)); await play(page); const k = await page.evaluate(() => [0.02, 0.3, 0.5, 0.7, 0.98].map((x) => (window as unknown as W).play.field!.keyAt(x, 0.6))); expect([...k].sort((a, b) => a - b)).toEqual(k); expect(k[0]).toBeLessThan(26); expect(k[4]).toBeGreaterThan(103);
});
test("typing plays; it can be switched off; arrows move an octave", async ({ page }) => {
  await play(page); await page.keyboard.press("KeyA"); await page.keyboard.press("KeyZ"); await page.keyboard.press("KeyQ"); const a = await taps(page); expect(a).toContain(48); expect(a).toContain(60);
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("KeyZ"); expect((await taps(page)).at(-1)).toBe(60);
  const n = (await taps(page)).length; await page.keyboard.press("Control+KeyZ"); expect((await taps(page)).length).toBe(n);
  await page.getByText("More", { exact: true }).click(); await page.getByRole("button", { name: "Typing plays" }).click(); await page.keyboard.press("KeyZ"); expect((await taps(page)).length).toBe(n); clean();
});
test("duet answers after a pause, and stops when you play or turn it off", async ({ page }) => {
  await play(page); for (let i = 0; i < 5; i++) { await page.keyboard.press(["KeyZ", "KeyC", "KeyB", "KeyQ", "KeyE"][i]); await page.waitForTimeout(200); }
  await expect(page.getByText("Its turn. Play to interrupt.")).toBeVisible({ timeout: 5000 }); await page.waitForFunction(() => (window as unknown as { play: { inst: { piano: { live: unknown[] } } } }).play.inst.piano.live.length > 0); await page.waitForTimeout(300); const n0 = (await taps(page)).length; expect(n0).toBe(6); await page.keyboard.press("KeyZ"); await expect(page.getByText("Its turn. Play to interrupt.")).toBeHidden();
  await page.getByRole("button", { name: "Duet" }).click(); for (let i = 0; i < 5; i++) { await page.keyboard.press("KeyZ"); await page.waitForTimeout(150); } await page.waitForTimeout(3200); await expect(page.getByText("Its turn. Play to interrupt.")).toBeHidden(); clean();
});
test("record, keep, save and delete on this device", async ({ page }) => {
  await play(page); await page.getByRole("button", { name: "Record" }).click(); for (const k of ["KeyZ", "KeyC", "KeyB"]) { await page.keyboard.press(k); await page.waitForTimeout(400); }
  await page.getByRole("button", { name: /^Stop at/ }).click(); const d = page.getByRole("dialog"); await expect(d).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations.map((v) => v.id)).toEqual([]);
  expect(await d.locator("audio").evaluate((a: HTMLAudioElement) => new Promise((y) => { if (a.readyState) y(true); a.onloadedmetadata = () => y(true); a.onerror = () => y(false); }))).toBe(true);
  const [f] = await Promise.all([page.waitForEvent("download"), d.getByText("Save file").click()]); const path = await f.path(), head = readFileSync(path); expect(f.suggestedFilename()).toMatch(/^anykeys-\d{4}-\d\d-\d\d\.(m4a|webm)$/); expect(head.length).toBeGreaterThan(5000);
  const loud = await page.evaluate(async (b64) => { const a = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(a.buffer); return Math.max(...Array.from({ length: 2000 }, (_, i) => Math.abs(b.getChannelData(0)[Math.floor((i / 2000) * b.length)]))); }, head.toString("base64")); expect(loud).toBeGreaterThan(0.01);
  const n = (await taps(page)).length; await page.keyboard.press("KeyZ"); expect((await taps(page)).length).toBe(n);
  await page.keyboard.press("Escape"); await expect(d).toBeHidden(); await page.reload(); await page.getByRole("button", { name: /^Saved/ }).click(); await expect(d.locator("li")).toHaveCount(1);
  await d.getByRole("button", { name: "Delete" }).click(); await d.getByRole("button", { name: "Delete for good?" }).click(); await expect(d).toBeHidden(); await expect(page.getByRole("button", { name: /^Saved/ })).toHaveCount(0); clean();
});
test("a recording in progress is kept when you leave for the story", async ({ page }) => {
  await play(page); await page.getByRole("button", { name: "Record" }).click(); await page.keyboard.press("KeyZ"); await page.waitForTimeout(1500); await page.getByRole("link", { name: "Anykeys" }).click(); await page.waitForURL("/"); await page.waitForTimeout(800); await page.goto("/play"); await expect(page.getByRole("button", { name: /^Saved/ })).toBeVisible();
});
test("mute and volume", async ({ page }) => {
  await play(page); const g = () => page.evaluate(() => (window as unknown as W).play.inst.piano!.out.gain.value); await expect.poll(g).toBeGreaterThan(0.7); await page.getByRole("button", { name: "Mute" }).click(); await expect.poll(g).toBeLessThan(0.01); await page.getByRole("button", { name: "Unmute" }).click(); await expect.poll(g).toBeGreaterThan(0.7);
  const s = page.getByRole("slider", { name: "Volume" }); await s.focus(); await page.keyboard.press("Home"); await expect.poll(g).toBeLessThan(0.01); clean();
});
test("one button plays a tune by space, by tap and by its own button", async ({ page }) => {
  await play(page); await page.getByRole("button", { name: "One button" }).click(); await page.getByRole("button", { name: "Press", exact: true }).click(); await page.keyboard.press("Space"); await page.keyboard.press("Space"); await page.getByRole("button", { name: "AI help" }).click(); await page.keyboard.press("Space"); await expect(page.getByRole("button", { name: "One button" })).toHaveAttribute("aria-pressed", "true"); await at(page, 0.5, 0.62); await expect.poll(async () => (await taps(page)).length).toBe(6); clean();
});
test("AI help off plays exactly the key pressed", async ({ page }) => {
  await play(page); await page.getByRole("button", { name: "AI help" }).click(); await expect(page.getByRole("button", { name: "Duet" })).toBeDisabled(); await page.evaluate(() => { const i = (window as unknown as { play: { inst: { on: { heard: (h: { notes: number[] }) => void } } } }).play.inst, h = i.on.heard; (window as unknown as { got: number[][] }).got = []; i.on.heard = (x) => { (window as unknown as { got: number[][] }).got.push(x.notes); h(x); }; });
  await page.keyboard.press("KeyS"); await page.keyboard.press("KeyX"); expect(await page.evaluate(() => (window as unknown as { got: number[][] }).got)).toEqual([[49], [50]]); clean();
});
test("piano files fail: it says so, and the next press recovers", async ({ page }) => {
  await page.route("**/piano/*.mp3", (r) => r.abort()); await page.goto("/play"); await live(page); await at(page, 0.5, 0.62); await expect(page.getByText("The piano didn't load.")).toBeVisible({ timeout: 20000 }); await page.unroute("**/piano/*.mp3"); await at(page, 0.5, 0.62); await ready(page); await expect.poll(async () => (await taps(page)).length).toBe(1);
});
test("half the piano files missing: still plays", async ({ page }) => { let n = 0; await page.route("**/piano/*.mp3", (r) => (n++ < 8 ? r.abort() : r.continue())); await page.goto("/play"); await live(page); await at(page, 0.5, 0.62); await ready(page); });
test("a broken model file: it says so, no crash", async ({ page }) => { await page.route("**/model.bin", (r) => r.fulfill({ status: 200, body: "nonsense" })); await page.goto("/play"); await live(page); await at(page, 0.5, 0.62); await expect(page.getByText("The piano didn't load.")).toBeVisible({ timeout: 20000 }); await page.unroute("**/model.bin"); await at(page, 0.5, 0.62); await ready(page); });
test("no WebGL: still plays", async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith("webgl") ? null : (g as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof g; });
  await page.goto("/play"); await page.waitForTimeout(1200); await at(page, 0.5, 0.62); await ready(page); await expect.poll(async () => (await taps(page)).length).toBe(1); await page.screenshot({ path: `../review/shots/nowebgl-${wide(page) ? "desk" : "phone"}.jpg` });
});
test("losing the graphics card brings the piano back", async ({ page }) => {
  await play(page); await page.evaluate(() => (document.querySelector(".field canvas") as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext()); await page.waitForTimeout(2500); await expect(page.locator(".field.live canvas")).toHaveCount(1); await page.keyboard.press("KeyZ"); expect((await taps(page)).length).toBe(2);
});
test("reduced motion holds still but still plays", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await play(page); await page.waitForTimeout(1500); const a = await page.locator(".field").screenshot(); await page.waitForTimeout(700); expect((await page.locator(".field").screenshot()).equals(a)).toBe(true); clean();
});
test("hostile hands: 300 presses, odd link values, no crash", async ({ page }) => {
  await page.goto("/play?look=__proto__"); await live(page); await at(page, 0.5, 0.62); await ready(page); await page.evaluate(() => { const i = (window as unknown as { play: { inst: { press(k: number | null, f: number): void } } }).play.inst; for (let n = 0; n < 300; n++) i.press(n % 5 ? 21 + (n * 31) % 88 : null, (n % 10) / 9); }); await page.waitForTimeout(400); expect(await page.evaluate(() => (window as unknown as W).play.inst.ready)).toBe(true); clean();
});
test("runs at 50 frames a second or better", async ({ page }) => { await play(page); for (let i = 0; i < 8; i++) { await at(page, 0.3 + i * 0.05, 0.62); await page.waitForTimeout(250); } await page.waitForTimeout(1500); expect(await page.evaluate(() => (window as unknown as W).play.field!.fps)).toBeGreaterThan(50); });
test("keyboard alone reaches every control, focus shows, nothing talks to other sites", async ({ page, baseURL }) => {
  const out: string[] = []; page.on("request", (r) => { const u = new URL(r.url()); if (u.protocol.startsWith("http") && u.host !== new URL(baseURL!).host) out.push(r.url()); });
  const res = await page.goto("/play"); expect(res!.headers()["content-security-policy"]).toContain("default-src 'self'"); await live(page); const seen: string[] = []; for (let i = 0; i < 16; i++) { await page.keyboard.press("Tab"); const s = await page.evaluate(() => { const e = document.activeElement as HTMLElement, c = getComputedStyle(e); return e === document.body ? "" : `${e.getAttribute("aria-label") ?? e.textContent}|${c.outlineStyle !== "none" || c.boxShadow !== "none"}`; }); if (s) seen.push(s); }
  for (const n of ["Volume", "Mute", "Record", "AI help", "Duet", "One button", "More"]) expect(seen.some((s) => s.startsWith(n)), n).toBe(true); expect(seen.filter((s) => s.endsWith("false"))).toEqual([]); expect(out).toEqual([]); clean();
});
test("short and zoomed screens: nothing is cut off", async ({ page }) => {
  test.skip(!wide(page)); for (const [w, h] of [[812, 375], [320, 256], [320, 568]]) { await page.setViewportSize({ width: w, height: h }); await page.goto("/"); await page.waitForTimeout(800); await page.locator("summary").click();
    expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".pin")].filter((e) => getComputedStyle(e).overflowY === "hidden" && e.scrollHeight > e.clientHeight + 1).map((e) => e.innerText.slice(0, 40)))).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); await page.screenshot({ path: `../review/shots/short-${w}x${h}.jpg` });
    await page.goto("/play"); await page.waitForTimeout(1500); await page.screenshot({ path: `../review/shots/short-play-${w}x${h}.jpg` }); for (const n of ["Record", "One button"]) await page.getByRole("button", { name: n }).click({ trial: true });
    if (w === 812) { const box = (await page.getByRole("button", { name: "Record" }).boundingBox())!; expect(await page.evaluate((y) => (window as unknown as { play: { field: { onKeys(x: number, y: number): boolean } } }).play.field.onKeys(0.5, y / innerHeight), box.y)).toBe(false); } }
});
test("motion can be switched off and on", async ({ page }) => { await page.goto("/"); await live(page); await page.getByRole("button", { name: "Motion: on" }).click(); await page.waitForTimeout(1500); const f = await page.locator(".field").screenshot(); await page.waitForTimeout(3000); expect((await page.locator(".field").screenshot()).equals(f)).toBe(true); });
test("hiding the page mid-recording keeps it", async ({ page }) => { await play(page); await page.getByRole("button", { name: "Record" }).click(); await page.keyboard.press("KeyZ"); await page.waitForTimeout(1200); await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await expect(page.getByRole("dialog").locator("li")).toHaveCount(1); });
test("phone with a recording and the menu open: every control can be hit", async ({ page }) => { test.skip(wide(page)); await page.setViewportSize({ width: 360, height: 740 }); await play(page); await page.getByRole("button", { name: "Record" }).click(); await page.waitForTimeout(1200); await page.getByRole("button", { name: /^Stop at/ }).click(); await page.getByRole("button", { name: "Back to playing" }).click(); for (const n of ["Lower notes", "Higher notes", "Saved (1)", "Duet"]) await page.getByRole("button", { name: n }).click({ trial: true }); await page.getByText("More", { exact: true }).click(); for (const n of ["Motion", "Typing plays"]) await page.getByRole("button", { name: n }).click({ trial: true }); await page.screenshot({ path: "../review/shots/phone-more.jpg" }); });
test("sharing the link shows the name and a picture", async ({ page, request }) => { await page.goto("/"); await expect(page).toHaveTitle(/Anykeys/); const src = await page.locator('meta[property="og:image"]').getAttribute("content"); const u = new URL(src!); expect(u.protocol).toMatch(/^http/); const r = await request.get(u.pathname + u.search); expect(r.status()).toBe(200); expect(r.headers()["content-type"]).toContain("image/jpeg"); });
test("a browser that won't store recordings still lets you save one", async ({ page }) => { await page.addInitScript(() => { const p = IDBObjectStore.prototype; p.put = function (this: IDBObjectStore) { const r = this.getAll(); this.transaction.abort(); return r as unknown as IDBRequest<IDBValidKey>; }; }); await play(page); await page.getByRole("button", { name: "Record" }).click(); await page.keyboard.press("KeyZ"); await page.waitForTimeout(1200); await page.getByRole("button", { name: /^Stop at/ }).click(); await expect(page.getByRole("dialog").getByText("This browser won't keep it.")).toBeVisible(); await expect(page.getByRole("dialog").getByText("Save file")).toBeVisible(); });
