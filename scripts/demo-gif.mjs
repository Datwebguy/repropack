// Records docs/demo.gif: a ~20 s tour of the running app (real data). Needs ffmpeg.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
const base = process.env.REPROPACK_URL ?? "http://127.0.0.1:8787";
const tmp = "out/demo-video";
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 760 }, recordVideo: { dir: tmp, size: { width: 1280, height: 760 } } });
await ctx.addInitScript(() => localStorage.setItem("rp-theme", "light"));
const page = await ctx.newPage();
const get = async (p) => (await ctx.request.get(base + p)).json();
await page.goto(base);
await page.fill("input[type=password]", process.env.REPROPACK_ADMIN_PASSWORD);
await page.click("button[type=submit]");
await page.waitForSelector("h1:has-text('Projects')");
await page.waitForTimeout(1500);
const projects = await get("/api/projects");
const fx = projects.find((p) => p.name.startsWith("Synthetic fixture site"));
const inst = projects.find((p) => p.name.startsWith("Synthetic instrumented"));
await page.click(`text=${fx.name} >> nth=0`); await page.waitForTimeout(2200);
await page.click("a:has-text('Issues') >> nth=0"); await page.waitForTimeout(1500);
await page.locator("[aria-label^='Issues.']").focus();
for (let i = 0; i < 4; i++) { await page.keyboard.press("j"); await page.waitForTimeout(250); }
await page.keyboard.press("Control+k"); await page.waitForTimeout(500); await page.keyboard.type("orders", { delay: 60 }); await page.waitForTimeout(900); await page.keyboard.press("Escape");
const iIssues = await get(`/api/projects/${inst.id}/issues`);
const corr = iIssues.find((i) => i.ruleId === "backend-error-span");
await page.goto(`${base}/issues/${corr.id}`); await page.waitForTimeout(1800);
await page.mouse.wheel(0, 500); await page.waitForTimeout(1200); await page.mouse.wheel(0, -500); await page.waitForTimeout(500);
await page.click("text=Generate report"); await page.waitForURL(/\/reports\//, { timeout: 90000 }); await page.waitForTimeout(2500);
for (const t of ["Email", "Document", "Canvas"]) { await page.click(`button:has-text("${t}") >> nth=0`); await page.waitForTimeout(2000); }
await page.close();
await ctx.close();
await b.close();
const webm = `${tmp}/${readdirSync(tmp).find((f) => f.endsWith(".webm"))}`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-vf", "fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", "docs/demo.gif"]);
console.log("docs/demo.gif written");
