import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import EmailTemplate from "../src/server/reports/templates/email.js";
import PageTemplate from "../src/server/reports/templates/page.js";
import DocumentTemplate from "../src/server/reports/templates/document.js";
import CanvasTemplate from "../src/server/reports/templates/canvas.js";
import { SYNTHETIC_EXAMPLE, SYNTHETIC_SECTIONS } from "../src/server/reports/templates/example.js";
import { renderCanvasReport, renderDocumentReport, renderEmailReport, renderPageReport } from "../src/server/reports/render.js";
import { buildReportViewModel } from "../src/server/reports/build.js";
import { canvasValues, pageValues } from "../src/server/reports/toValues.js";
import { syntheticViewModel } from "../fixtures/syntheticReport.js";
import { scanFixture } from "./helpers.js";
import { APP_HOST } from "../src/server/reports/templates/shared.js";

const hasPdftotext = spawnSync("pdftotext", ["-v"]).status !== null;
const pdfText = (pdf: Uint8Array) => {
  const f = join(mkdtempSync(join(tmpdir(), "rp-pdf-")), "r.pdf");
  writeFileSync(f, pdf);
  return execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" });
};
const pngSize = (b: Uint8Array) => ({ w: Buffer.from(b).readUInt32BE(16), h: Buffer.from(b).readUInt32BE(20) });

describe("Hyper Elements templates: structure and validation", () => {
  it.each([
    ["email", EmailTemplate, "Email", "default"],
    ["page", PageTemplate, "Page", "default"],
    ["document", DocumentTemplate, "Document", "a4"],
    ["canvas", CanvasTemplate, "Canvas", "card"],
  ] as const)("%s template has one correct root and a valid example", (_n, tpl: any, root, format) => {
    expect(tpl.root).toBe(root);
    expect(tpl.id).toMatch(/^repropack\.[A-Z]/);
    expect(tpl.version).toMatch(/^\d+\.\d+\.\d+$/);
    const r = tpl.check(tpl.example, format === "default" ? undefined : { format });
    expect(r.diagnostics.filter((d: any) => d.severity === "error")).toEqual([]);
    expect(r.valid).toBe(true);
  });
  it("the four templates are distinct roots, not one template switching format", () => {
    expect(new Set([EmailTemplate.root, PageTemplate.root, DocumentTemplate.root, CanvasTemplate.root]).size).toBe(4);
  });
  it("fields reject invalid values", () => {
    const bad = (patch: Record<string, unknown>) => PageTemplate.check({ ...pageValues(syntheticViewModel()), ...patch } as never);
    expect(bad({ severity: "catastrophic" }).valid).toBe(false);
    expect(bad({ reportId: "not-a-report" }).valid).toBe(false);
    expect(bad({ title: "x".repeat(300) }).valid).toBe(false);
    expect(bad({ eventCount: -1 }).valid).toBe(false);
  });
  it("blocks enforce approved section types", () => {
    const r = PageTemplate.check({ ...SYNTHETIC_EXAMPLE, sections: [{ type: "video", src: "x" }] } as never);
    expect(r.valid).toBe(false);
    expect(r.diagnostics.some((d) => d.code === "template/value")).toBe(true);
  });
  it("email link rule refuses links outside the allowed domain", () => {
    const r = EmailTemplate.check({ ...EmailTemplate.example, issueUrl: "https://evil.example/phish" } as never);
    expect(r.valid).toBe(false);
    expect(r.diagnostics.some((d) => d.code === "template/link-domain")).toBe(true);
    expect(EmailTemplate.check({ ...EmailTemplate.example, issueUrl: `https://${APP_HOST}/issues/1` } as never).valid).toBe(true);
  });
});

describe("rendering from the canonical view model (synthetic stress inputs)", () => {
  const cases = [
    ["normal", syntheticViewModel()],
    ["many evidence items, long title, many routes", syntheticViewModel({ evidenceCount: 30, titleLength: "long", routes: 12, related: 5 })],
    ["minimal: no evidence, no reproduction, no related", syntheticViewModel({ evidenceCount: 0, reproduction: false, related: 0 })],
  ] as const;
  it.each(cases)("renders all four outputs without errors: %s", async (_n, vm) => {
    const [email, page, doc, card] = await Promise.all([renderEmailReport(vm), renderPageReport(vm), renderDocumentReport(vm), renderCanvasReport(vm)]);
    for (const c of [email.checks, page.checks, doc.checks, card.checks]) expect(c.errors).toBe(0);
    expect(doc.checks.messages.filter((m) => /document\/overflow/.test(m))).toEqual([]);
    expect(email.html).toContain(vm.issue.shortId);
    expect(email.text).toContain(vm.issue.shortId);
    expect(page.html).toContain(vm.issue.shortId);
    expect(Buffer.from(doc.pdf).subarray(0, 4).toString()).toBe("%PDF");
    expect(pngSize(card.image)).toEqual({ w: 2400, h: 1260 }); // 1200x630 at scale 2
    expect(card.rules && JSON.stringify(card.rules)).not.toMatch(/not-run/);
  });
  it("Canvas measured rules (overflow, glyph, fitted text) pass even with a very long title", async () => {
    const r = await renderCanvasReport(syntheticViewModel({ titleLength: "long", routes: 9 }));
    const status = Object.fromEntries((r.rules as any[]).map((x) => [x.rule, x.status]));
    expect(status["image/fit"]).toBe("passed");
    expect(status["image/overflow"]).toBe("passed");
  });
  it.each([
    ["non-Latin title", "Uncaught TypeError: 无法读取未定义的属性 'map' — ошибка загрузки"],
    ["emoji", "Console error: payment failed 💥 retry"],
    ["right-to-left", "خطأ في تحميل الصفحة"],
    ["unbreakable token", "Request failed: /api/" + "a".repeat(140)],
  ])("PDF and card draw only glyphs their fonts have: %s", async (_n, title) => {
    const vm = syntheticViewModel();
    (vm as any).issue.title = title;
    const [doc, card, page] = await Promise.all([renderDocumentReport(vm), renderCanvasReport(vm), renderPageReport(vm)]);
    expect(doc.checks.errors).toBe(0);
    expect(card.checks.errors).toBe(0);
    const v = canvasValues(vm).title;
    expect(v).toMatch(/^[\u0020-\u00FF\u2000-\u206F]+$/u);
    expect(v.split(" ").every((w) => w.length <= 31)).toBe(true);
    // The page keeps the full original text: only the embedded-font outputs are adapted.
    expect(page.html).toContain(title.slice(0, 16).replace(/'/g, "&#x27;").slice(0, 10));
  });
  it("represents unknown values explicitly and never invents them", async () => {
    const vm = syntheticViewModel({ evidenceCount: 0, reproduction: false, related: 0 });
    const page = await renderPageReport(vm);
    expect(page.html).toContain("Not measured");
    expect(page.html).toContain("No evidence items are attached");
    expect(page.html).toContain("No reproduction steps were captured");
    expect(page.html).toContain("None is a confirmed cause");
    expect(page.html).not.toMatch(/stack trace|root cause:/i);
  });
  it("marks test-fixture projects in every output", async () => {
    const vm = syntheticViewModel();
    const [email, page] = await Promise.all([renderEmailReport(vm), renderPageReport(vm)]);
    expect(email.html).toMatch(/Test fixture project/);
    expect(page.html).toMatch(/test fixture/i);
    // The Canvas draws text as vector paths, so its facts are verified at the values level.
    expect(canvasValues(vm).targetKind).toBe("test-fixture");
  });
});

describe("report from a real scan: one record, four consistent outputs", () => {
  let ctx: Awaited<ReturnType<typeof scanFixture>>;
  beforeAll(async () => {
    ctx = await scanFixture();
  });
  afterAll(async () => ctx.site.close());

  it("every format shows the same issue id, title, severity, confidence, event count and route", async () => {
    const issue = ctx.db.prepare("SELECT id FROM issues WHERE rule_id = 'console-error'").get() as { id: string };
    const vm = buildReportViewModel(ctx.db, issue.id);
    const [email, page, doc, card] = await Promise.all([renderEmailReport(vm), renderPageReport(vm), renderDocumentReport(vm), renderCanvasReport(vm)]);
    const sev = vm.issue.severity.toUpperCase();
    const flat = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");
    const emailT = flat(email.html);
    const pageT = flat(page.html);
    for (const t of [emailT, pageT]) {
      expect(t).toContain(vm.issue.shortId);
      expect(t).toContain(vm.issue.title);
      expect(t.toUpperCase()).toContain(sev === "INFO" ? "INFORMATIONAL" : sev);
      expect(t).toContain(vm.affectedRoutes[0]!);
    }
    expect(pageT).toContain(`Source events ${vm.issue.eventCount}`);
    expect(pageT).toContain(vm.reportId);
    expect(emailT).toContain(vm.reportId);
    // Canvas text is drawn as paths: compare the values the card template received with the other formats'.
    const cv = canvasValues(vm);
    const pv = pageValues(vm);
    for (const k of ["reportId", "issueId", "title", "severity", "status", "confidence", "verification", "primaryRoute", "routeCount", "eventCount", "lastSeen", "projectName"] as const) expect(cv[k]).toEqual(pv[k]);
    expect(cv.evidenceCount).toBe(vm.evidence.length);
    expect(pngSize(card.image)).toEqual({ w: 2400, h: 1260 });
    if (hasPdftotext) {
      const t = pdfText(doc.pdf).replace(/\s+/g, " ");
      expect(t).toContain(vm.issue.shortId);
      expect(t).toContain(vm.reportId);
      expect(t).toContain(vm.issue.title.slice(0, 40));
    }
  });
  it("report evidence is traceable: ids, source method, capture time and redaction state are present", async () => {
    const issue = ctx.db.prepare("SELECT id FROM issues WHERE rule_id = 'http-error'").get() as { id: string };
    const vm = buildReportViewModel(ctx.db, issue.id);
    expect(vm.evidence.length).toBeGreaterThan(0);
    for (const e of vm.evidence) {
      expect(e.id).toMatch(/^evd_/);
      expect(e.source).toMatch(/method:/);
      expect(e.capturedAt).toMatch(/UTC$/);
      expect(e.redaction).toBeTruthy();
    }
    expect(vm.sources.join(" ")).toMatch(/Scan scn_/);
    expect(vm.issue.affectedUsers).toBe("Not measured");
    const page = await renderPageReport(vm);
    for (const e of vm.evidence) expect(page.html).toContain(e.id);
  });
  it("renders a report for every issue in the scan without template errors", async () => {
    const ids = (ctx.db.prepare("SELECT id FROM issues").all() as { id: string }[]).map((r) => r.id);
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) {
      const vm = buildReportViewModel(ctx.db, id);
      const [e, p, d, c] = await Promise.all([renderEmailReport(vm), renderPageReport(vm), renderDocumentReport(vm), renderCanvasReport(vm)]);
      expect([e.checks.errors, p.checks.errors, d.checks.errors, c.checks.errors]).toEqual([0, 0, 0, 0]);
      expect(d.checks.messages.filter((m) => /document\/overflow/.test(m))).toEqual([]);
    }
  });
});
