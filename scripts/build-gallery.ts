/**
 * Builds the static gallery in docs/ (GitHub Pages) from REAL runs:
 *  1. starts ReproPack in-process and the two bundled synthetic test sites;
 *  2. scans both for real; drives real browser sessions against the SDK-instrumented site,
 *     whose backend exports real OTLP/HTTP JSON error spans to ReproPack;
 *  3. renders Email, Page, Document and Canvas for EVERY resulting issue and counts every
 *     Hyper Elements diagnostic; runs the TriageNote agent demo; previews one email in clients;
 *  4. writes docs/index.html (a Hyper Elements Page) and docs/gallery/CHECK.md.
 * The targets are synthetic and labelled as such; every observation is real. Exits 1 on any error or warning.
 *
 * Run with: REPROPACK_PUBLIC_URL=https://datwebguy.github.io/repropack npx tsx scripts/build-gallery.ts
 */
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { serve } from "@hono/node-server";
import { chromium } from "playwright-core";
import type { AddressInfo } from "node:net";
import { openDb } from "../src/server/db.js";
import { createApp } from "../src/server/app.js";
import { createProject, startScan } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";
import { buildReportViewModel } from "../src/server/reports/build.js";
import { renderCanvasReport, renderDocumentReport, renderEmailReport, renderPageReport } from "../src/server/reports/render.js";
import { runAgentDemo } from "../src/server/reports/agentDemo.js";
import { APP_URL } from "../src/server/reports/templates/shared.js";
import { rowToIssue } from "../src/server/issues/store.js";
import { startTestSite } from "../fixtures/testSite.js";
import { startInstrumentedSite } from "../fixtures/testSiteWithTelemetry.js";
import { galleryPage } from "./gallery-page.js";
import { emailQa } from "./lib/email-qa.js";
import { verifyOutputs } from "./lib/verify.js";
import { buildHero } from "./lib/hero.js";
import { createNote } from "../src/server/reports/notes.js";
import { outline } from "@hyper-elements/react";
import EmailTemplate from "../src/server/reports/templates/email.js";
import PageTemplate from "../src/server/reports/templates/page.js";
import DocumentTemplate from "../src/server/reports/templates/document.js";
import CanvasTemplate from "../src/server/reports/templates/canvas.js";
import TriageTemplate from "../src/server/reports/templates/triage.js";
import ResolutionTemplate from "../src/server/reports/templates/resolution.js";
import { emailValues, pageValues } from "../src/server/reports/toValues.js";

const OUT = "docs/gallery";
const DATA = "out/gallery-data";
rmSync(OUT, { recursive: true, force: true });
rmSync(DATA, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const db = openDb(":memory:");
const guard = { allowPrivate: true };
const app = createApp({ db, dataDir: DATA, adminPassword: "unused-in-gallery-build", guard });
const server = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" });
await new Promise((r) => server.once("listening", r));
const apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

// 1) The defective site: a real scan.
const site = await startTestSite();
const a = await createProject(db, { name: "Synthetic fixture site (defective by design)", baseUrl: site.url, environment: "test", authorisationConfirmed: true, targetKind: "test-fixture" }, "gallery-build", guard);
await runScan({ db, scanId: startScan(db, a.project.id, "gallery-build"), dataDir: DATA, guard });

// 1b) The handoff loop on a real issue: a triage note, then a fix is deployed to the test site,
//     a real re-scan runs, and ReproPack verifies the fix before it accepts the resolution note.
const loopIssue = db.prepare("SELECT id FROM issues WHERE project_id = ? AND rule_id = 'uncaught-exception'").get(a.project.id) as { id: string };
const triage = await createNote(db, loopIssue.id, { kind: "triage", decision: "investigate-now", owner: "Web platform team", dueDate: "", author: "ai-agent", analysis: "The scanner observed an uncaught TypeError on the entry route while the page loaded.\n\n- One event, one route, with a screenshot and the exception text attached\n- Backend telemetry is not connected for this site, so any server-side cause is unconfirmed\n\nNext step: find the widget script that reads 'items' before its data arrives." }, "gallery-build");
let resolutionRefusedFirst = "";
try {
  await createNote(db, loopIssue.id, { kind: "resolution", outcome: "no-longer-observed", fixedIn: "", scanId: (db.prepare("SELECT id FROM scans WHERE project_id = ?").get(a.project.id) as any).id, author: "ai-agent", analysis: "Claiming a fix without a new scan." }, "gallery-build");
} catch (e) {
  resolutionRefusedFirst = (e as Error).message;
}
site.deployFix();
const rescanId = startScan(db, a.project.id, "gallery-build");
await runScan({ db, scanId: rescanId, dataDir: DATA, guard });
const resolution = await createNote(db, loopIssue.id, { kind: "resolution", outcome: "fixed-verified", fixedIn: "fixture-fix-1", scanId: rescanId, author: "ai-agent", analysis: "The test site was changed so the widget no longer throws, and a full re-scan ran afterwards.\n\nThe re-scan visited the entry route and recorded no uncaught exception. A new matching event would reopen the issue." }, "gallery-build");
mkdirSync(`${OUT}/notes`, { recursive: true });
for (const [name, id] of [["triage-note", triage.id], ["resolution-note", resolution.id]] as const) {
  const n = db.prepare("SELECT html, text FROM notes WHERE id = ?").get(id) as { html: string; text: string };
  writeFileSync(`${OUT}/notes/${name}.html`, n.html);
  writeFileSync(`${OUT}/notes/${name}.txt`, n.text);
}

// 2) The instrumented site: real browser sessions -> real SDK events; its backend exports real OTLP spans.
const instPort = 4600 + Math.floor(Math.random() * 300);
const b = await createProject(db, { name: "Synthetic instrumented fixture", baseUrl: `http://127.0.0.1:${instPort}`, environment: "test", authorisationConfirmed: true, targetKind: "test-fixture" }, "gallery-build", guard);
const inst = await startInstrumentedSite({ port: instPort, reproPackUrl: apiUrl, ingestKey: b.ingestKey });
const browser = await chromium.launch();
for (let n = 0; n < 3; n++) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(inst.url);
  await page.waitForTimeout(2500);
  await ctx.close();
}
await browser.close();
await runScan({ db, scanId: startScan(db, b.project.id, "gallery-build"), dataDir: DATA, guard });

// 3) Render every issue in every format.
const totals = { issues: 0, errors: 0, warnings: 0, notes: 0, files: 0 };
const entries: any[] = [];
const verifications: ReturnType<typeof verifyOutputs>[] = [];
for (const p of [a.project, b.project]) {
  const issues = db.prepare("SELECT * FROM issues WHERE project_id = ?").all(p.id).map(rowToIssue);
  issues.sort((x, y) => ["critical", "high", "medium", "low", "info"].indexOf(x.severity) - ["critical", "high", "medium", "low", "info"].indexOf(y.severity));
  for (const issue of issues) {
    const slug = `${p.name.startsWith("Synthetic instrumented") ? "instrumented" : "fixture"}-${issue.shortId.toLowerCase()}`;
    const vm = buildReportViewModel(db, issue.id);
    vm.issueUrl = `${APP_URL}/gallery/${slug}/page.html`;
    const [email, pageR, doc, card] = await Promise.all([renderEmailReport(vm), renderPageReport(vm), renderDocumentReport(vm, "a4"), renderCanvasReport(vm)]);
    const dir = `${OUT}/${slug}`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/email.html`, email.html);
    writeFileSync(`${dir}/email.txt`, email.text);
    writeFileSync(`${dir}/page.html`, pageR.html);
    writeFileSync(`${dir}/report.pdf`, doc.pdf);
    writeFileSync(`${dir}/card.png`, card.image);
    writeFileSync(`${dir}/record.json`, JSON.stringify(vm, null, 2));
    // Text outlines (every block, its width, its text) so an agent can review the layout without a browser.
    writeFileSync(`${dir}/email.outline.txt`, outline((EmailTemplate.check(emailValues(vm) as never).snapshots as any).default));
    writeFileSync(`${dir}/page.outline.txt`, outline((PageTemplate.check(pageValues(vm) as never).snapshots as any).default));
    verifications.push(verifyOutputs(dir, slug, vm));
    totals.files += 8;
    totals.issues += 1;
    const checks = { email: email.checks, page: pageR.checks, document: doc.checks, canvas: card.checks };
    for (const c of Object.values(checks)) {
      totals.errors += c.errors;
      totals.warnings += c.warnings;
      totals.notes += c.notes;
    }
    entries.push({ slug, project: p.name, shortId: issue.shortId, title: issue.title, severity: issue.severity, category: issue.category, confidence: issue.confidence, events: issue.eventCount, routes: issue.affectedRoutes.length, sources: [...new Set((db.prepare("SELECT DISTINCT source FROM events WHERE issue_id = ?").all(issue.id) as any[]).map((r) => r.source))], related: (db.prepare("SELECT COUNT(*) c FROM issue_links WHERE issue_id = ?").get(issue.id) as any).c, checks });
  }
}
await site.close();
await inst.close();
server.close();

// 3b) What each template tells whoever fills it (fields, limits, rules), for agents.
mkdirSync(`${OUT}/templates`, { recursive: true });
for (const t of [EmailTemplate, PageTemplate, DocumentTemplate, CanvasTemplate, TriageTemplate, ResolutionTemplate] as any[]) writeFileSync(`${OUT}/templates/${t.id}.describe.json`, JSON.stringify(t.describe(), null, 2));

// 4) Agent demo on a real issue.
const demoIssue = db.prepare("SELECT id FROM issues WHERE rule_id = 'uncaught-exception' LIMIT 1").get() as { id: string };
const demoVm = buildReportViewModel(db, demoIssue.id);
const demo = await runAgentDemo(demoVm);
mkdirSync(`${OUT}/agent-demo`, { recursive: true });
if (demo.acceptedHtml) writeFileSync(`${OUT}/agent-demo/accepted-triage-note.html`, demo.acceptedHtml);

// 5) Email QA for the featured issue's email: every client preview, light and dark, with findings.
const featured = entries.find((e) => e.sources.length > 1) ?? entries[0];
const qa = await emailQa(readFileSync(`${OUT}/${featured.slug}/email.html`, "utf8"), "out/email-qa", `${OUT}/email-clients`);
const clientShots = qa.results.map((r) => r.screenshot);
const verifiedChecks = verifications.flatMap((v) => v.checks);
const verifyFailed = verifications.flatMap((v) => v.checks.filter((c) => !c.ok).map((c) => `${v.slug}: ${c.what}`));
const hero = await buildHero(`${OUT}/${featured.slug}`, "docs", { shortId: featured.shortId, title: featured.title, issues: totals.issues, outputs: totals.issues * 4 });
rmSync(`${OUT}/${featured.slug}/.shots`, { recursive: true, force: true });

// 6) Reports and the gallery page.
const check = [
  "# Gallery build check",
  "",
  `Built ${new Date().toISOString()} from real scans of the two bundled synthetic test sites, real browser sessions, and real OTLP/HTTP JSON exports.`,
  "",
  `- Issues rendered: ${totals.issues} (each as Email, Page, Document/PDF and Canvas/PNG)`,
  `- Hyper Elements diagnostics across all outputs: ${totals.errors} errors, ${totals.warnings} warnings, ${totals.notes} notes`,
  `- Note guardrails: ${demo.results.filter((r) => r.ok).length} of ${demo.results.length} fills behaved as expected`,
  `- Independent verification (pdftotext, text and PNG reads): ${verifiedChecks.filter((c) => c.ok).length}/${verifiedChecks.length} checks passed`,
  `- Email QA: ${qa.results.length} client previews (light and dark), ${qa.results.filter((r) => r.issues.length).length} flagged; email ${qa.bytes.toLocaleString("en-US")} bytes, Gmail clipping budget ${qa.bytes < 102 * 1024 ? "met" : "EXCEEDED"} ([REPORT](email-clients/REPORT.md))`,
  `- Handoff loop: triage note created; a resolution citing the original scan was refused ("${resolutionRefusedFirst}"); after the fix and a real re-scan (${rescanId}) the resolution was accepted`,
  `- Hero and social images: ${hero.hero + hero.social} diagnostics`,
  "",
  "| Issue | Severity | Email | Page | Document | Canvas |",
  "|---|---|---|---|---|---|",
  ...entries.map((e) => `| ${e.shortId} ${e.title.replace(/\|/g, "/")} | ${e.severity} | ${(["email", "page", "document", "canvas"] as const).map((k) => `${e.checks[k].errors}e ${e.checks[k].warnings}w ${e.checks[k].notes}n`).join(" | ")} |`),
  "",
  ...(verifyFailed.length ? ["## Verification failures", "", ...verifyFailed.map((f) => `- ${f}`), ""] : []),
  "## Note guardrails (repropack.TriageNote, repropack.ResolutionNote)",
  "",
  "| Fill | Expected | Result |",
  "|---|---|---|",
  ...demo.results.map((r) => `| ${r.name} | ${r.expect} | ${r.ok ? "as expected" : "FAILED"} |`),
  "",
  totals.errors === 0 && totals.warnings === 0 && demo.allHeld && verifyFailed.length === 0 && qa.ok && resolutionRefusedFirst ? `ReproPack build check passed: ${totals.issues * 4} outputs, 0 errors, 0 warnings, ${totals.notes} notes; guardrails ${demo.results.length}/${demo.results.length}.` : "ReproPack build check FAILED.",
].join("\n");
writeFileSync(`${OUT}/CHECK.md`, check + "\n");
const pageHtml = await galleryPage({ entries, totals, demo: demo.results, clientShots, builtAt: new Date().toISOString(), verified: { ok: verifiedChecks.filter((c) => c.ok).length, total: verifiedChecks.length }, qa: { previews: qa.results.length, flagged: qa.results.filter((r) => r.issues.length).length, bytes: qa.bytes }, loop: { refused: resolutionRefusedFirst, rescanId } });
writeFileSync("docs/index.html", pageHtml);
if (!existsSync("docs/.nojekyll")) writeFileSync("docs/.nojekyll", "");
console.log(check.split("\n").slice(0, 9).join("\n"));
console.log(check.split("\n").at(-1));
process.exit(totals.errors === 0 && totals.warnings === 0 && demo.allHeld && verifyFailed.length === 0 && qa.ok && resolutionRefusedFirst ? 0 : 1);
