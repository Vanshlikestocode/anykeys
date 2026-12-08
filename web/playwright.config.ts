import { defineConfig } from "@playwright/test";
// Real Chrome, always muted. Run against the production build: lockf ... sh tools/serve.sh npx playwright test
const launchOptions = { args: ["--mute-audio", "--use-angle=metal"] };
export default defineConfig({ testDir: "tests/e2e", workers: 1, timeout: 45000, reporter: "list", use: { baseURL: process.env.BASE_URL || "http://localhost:3936", channel: "chrome", launchOptions, trace: "off" },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 900 } } }, { name: "phone", use: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }] });
