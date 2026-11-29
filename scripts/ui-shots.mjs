// Captures UI screenshots of the running app (REPROPACK_URL, REPROPACK_ADMIN_PASSWORD).
import { chromium } from "playwright-core";
const base = process.env.REPROPACK_URL ?? "http://127.0.0.1:8787";
const out = process.argv[2] ?? "docs/screenshots";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, colorScheme: "light" });
const page = await ctx.newPage();
const get = async (path) => (await ctx.request.get(base + path)).json();
await page.goto(base);
await page.fill('input[type=password]', process.env.REPROPACK_ADMIN_PASSWORD);
await page.click('button[type=submit]');
await page.waitForSelector("text=Projects");
const projects = await get("/api/projects");
const fx = projects.find((p) => p.name.startsWith("Synthetic fixture site"));
const inst = projects.find((p) => p.name.startsWith("Synthetic instrumented"));
const shot = async (name, full = true) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
await page.waitForTimeout(500); await shot("01-projects");
await page.goto(`${base}/projects/${fx.id}`); await page.waitForSelector("text=Scan history"); await page.waitForTimeout(500); await shot("02-project-overview");
await page.goto(`${base}/projects/${fx.id}/issues`); await page.waitForSelector("table"); await shot("03-issues");
const scans = await get(`/api/projects/${fx.id}/scans`);
await page.goto(`${base}/scans/${scans[0].id}`); await page.waitForSelector("text=Coverage"); await shot("04-scan-results");
const issues = await get(`/api/projects/${fx.id}/issues`);
const pick = issues.find((i) => i.ruleId === "uncaught-exception") ?? issues[0];
await page.goto(`${base}/issues/${pick.id}`); await page.waitForSelector("text=Evidence"); await page.waitForTimeout(500); await shot("05-issue-detail");
const iIssues = await get(`/api/projects/${inst.id}/issues`);
const corr = iIssues.find((i) => i.ruleId === "backend-error-span") ?? iIssues[0];
await page.goto(`${base}/issues/${corr.id}`); await page.waitForSelector("text=Related findings"); await page.waitForTimeout(500); await shot("06-issue-correlated");
await page.goto(`${base}/projects/${inst.id}`); await page.waitForSelector("text=Data sources"); await shot("07-sources-connected");
await page.goto(`${base}/projects/${inst.id}/integrations`); await page.waitForSelector("text=Ingest key"); await shot("08-integrations");
// report
await page.goto(`${base}/issues/${pick.id}`); await page.click("text=Generate report"); await page.waitForSelector("text=Report", { timeout: 60000 }); await page.waitForTimeout(2500);
await shot("09-report-page", false);
for (const [tab, name] of [["Email", "10-report-email"], ["Document (PDF)", "11-report-document"], ["Canvas (image)", "12-report-canvas"]]) { await page.click(`role=tab[name="${tab}"]`); await page.waitForTimeout(2500); await shot(name, false); }
const rid = page.url().split("/reports/")[1];
await b.close();
console.log("report", rid);
