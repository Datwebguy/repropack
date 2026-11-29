// Records docs/demo.mp4: a captioned ~2 minute walkthrough of the running app on real scan data.
// Prerequisites: `npm run demo:server` and `npm run demo:seed` (the bundled sample sites, scanned for real). Needs ffmpeg.
// Usage: REPROPACK_ADMIN_PASSWORD=demo node scripts/demo-video.mjs
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";

const base = process.env.REPROPACK_URL ?? "http://127.0.0.1:8787";
const W = 1280, H = 760;
const tmp = "out/demo-mp4";
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } } });
await ctx.addInitScript(() => localStorage.setItem("rp-theme", "light"));
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const api = async (p) => (await ctx.request.get(base + p)).json();

/** A caption bar drawn over the app. Narration only: it never changes what the app shows. */
async function caption(text, ms = 3200) {
  await page.evaluate((t) => {
    let el = document.getElementById("__demo_caption");
    if (!el) {
      el = document.createElement("div");
      el.id = "__demo_caption";
      el.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:1040px;z-index:2147483647;background:rgba(17,24,39,.92);color:#fff;font:500 17px/1.45 Inter,system-ui,sans-serif;padding:11px 18px;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.25);pointer-events:none;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
  await wait(ms);
}
async function card(title, lines, ms = 4200) {
  await page.setContent(`<html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1115;font-family:Inter,system-ui,sans-serif;color:#e5e7eb">
    <div style="max-width:900px;padding:0 40px"><div style="font-size:44px;font-weight:700;color:#fff;letter-spacing:-.5px">${title}</div>
    ${lines.map((l) => `<div style="font-size:21px;line-height:1.5;margin-top:14px;color:#cbd5e1">${l}</div>`).join("")}</div></body></html>`);
  await wait(ms);
}

await card("ReproPack", ["Find application problems, keep the evidence, and hand engineers a report they can act on.", "Every report is rendered by Hyper Elements templates: Email, Page, Document (PDF) and Canvas (image)."], 5000);

await page.goto(base);
await page.fill("input[type=password]", process.env.REPROPACK_ADMIN_PASSWORD ?? "demo");
await page.click("button[type=submit]");
await page.waitForSelector("h1:has-text('Projects')");
await caption("Projects: each one is an application you own or are authorised to test. Both here are sample sites shipped in the repo, broken on purpose and labelled as test fixtures.", 5200);

await page.click("button:has-text('New project') >> nth=0");
await wait(700);
await caption("Creating a project requires confirming you are authorised to scan it. Private, internal and cloud-metadata addresses are refused on the server.", 4800);
await page.keyboard.press("Escape");
await wait(500);

const projects = await api("/api/projects");
const fx = projects.find((p) => p.name.startsWith("Synthetic fixture site"));
const inst = projects.find((p) => p.name.startsWith("Synthetic instrumented"));

await page.goto(`${base}/projects/${fx.id}`);
await wait(1500);
await caption("Overview of a real, bounded headless-browser scan: same-origin only, GET only, no logins, no form submissions.", 4600);

const scans = await api(`/api/projects/${fx.id}/scans`);
const scanList = Array.isArray(scans) ? scans : scans.scans ?? [];
if (scanList[0]) {
  await page.goto(`${base}/scans/${scanList[0].id}`);
  await wait(1400);
  await caption("Each scan states its coverage: pages visited, checks run, what was skipped and why, and its limitations.", 4200);
  await page.mouse.wheel(0, 600);
  await wait(2000);
}

await page.goto(`${base}/projects/${fx.id}/issues`);
await wait(1400);
await caption("Findings are grouped into issues by fingerprint. Severity and confidence are computed by documented rules and kept separate.", 4600);
await page.locator("[aria-label^='Issues.']").focus().catch(() => {});
for (let i = 0; i < 4; i++) { await page.keyboard.press("j"); await wait(260); }

const fxIssues = await api(`/api/projects/${fx.id}/issues`);
const list = Array.isArray(fxIssues) ? fxIssues : fxIssues.issues ?? [];
const pick = list.find((i) => /broken|link|image|500/i.test(i.title)) ?? list[0];
await page.goto(`${base}/issues/${pick.id}`);
await wait(1500);
await caption("Every statement is labelled: observed, correlated, inferred or suggested. Missing information is listed, never invented.", 4800);
await page.mouse.wheel(0, 700);
await wait(2200);
await caption("Evidence keeps its source, capture time and redaction state: screenshots, console output, network metadata.", 4200);
await page.mouse.wheel(0, -700);
await wait(600);

const iIssues = await api(`/api/projects/${inst.id}/issues`);
const ilist = Array.isArray(iIssues) ? iIssues : iIssues.issues ?? [];
const corr = ilist.find((i) => i.ruleId === "backend-error-span") ?? ilist[0];
await page.goto(`${base}/issues/${corr.id}`);
await wait(1500);
await caption("With the browser SDK and OpenTelemetry connected, a backend error span is linked to the browser-side failure by a deterministic rule. Correlation, not proven cause.", 5600);
await page.mouse.wheel(0, 600);
await wait(2400);
await page.mouse.wheel(0, -600);
await wait(500);

await page.evaluate(() => window.scrollTo(0, 0));
await page.locator("button:has-text('Resolution note')").first().click();
await page.locator("[role=dialog]").waitFor({ state: "visible", timeout: 10000 });
await wait(700);
await caption("A resolution is only accepted when a later scan no longer observes the issue. Until then ReproPack refuses it.", 4800);
await page.keyboard.press("Escape");
await wait(500);

await page.click("text=Generate report");
await page.waitForURL(/\/reports\//, { timeout: 120000 });
await wait(1200);
await caption("Generate report: one canonical record, four Hyper Elements templates, each checked by its own rules before rendering.", 5000);
await page.mouse.wheel(0, 500);
await wait(2400);
await page.mouse.wheel(0, -500);
for (const [t, text] of [
  ["Email", "Email root: an incident update with preview text, plain-text part and link-domain rules. Previewed, never sent."],
  ["Document", "Document root: a printable A4 or Letter handoff, rendered as a PDF with react-pdf."],
  ["Canvas", "Canvas root: a share card for a ticket or chat, measured so text fits and never overflows."],
]) {
  await page.click(`button:has-text("${t}") >> nth=0`);
  await wait(900);
  await caption(text, 4200);
}

await card("Built with Hyper Elements", [
  "Six templates: IncidentEmail, ReportPage, ReportDocument, IssueCard, TriageNote, ResolutionNote.",
  "Typed fields, approved blocks, link and layout rules, and hyper-elements check with zero warnings.",
  "Run it yourself: npm run demo:server, then npm run demo:seed.",
], 6000);

await page.close();
await ctx.close();
await b.close();
const webm = `${tmp}/${readdirSync(tmp).find((f) => f.endsWith(".webm"))}`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", "docs/demo.mp4"]);
console.log("docs/demo.mp4 written");
