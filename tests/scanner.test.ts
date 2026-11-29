import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scanFixture } from "./helpers.js";
import { rowToIssue } from "../src/server/issues/store.js";
import { json } from "../src/server/db.js";
import { createProject, startScan, ValidationError } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";
import { openDb } from "../src/server/db.js";
import { startTestSite } from "../fixtures/testSite.js";

type Ctx = Awaited<ReturnType<typeof scanFixture>>;
let ctx: Ctx;
beforeAll(async () => {
  ctx = await scanFixture();
});
afterAll(async () => ctx.site.close());

const issues = () => ctx.db.prepare("SELECT * FROM issues").all().map(rowToIssue);
const events = () => ctx.db.prepare("SELECT * FROM events").all() as any[];

describe("real scan of the synthetic test site", () => {
  it("completes and records honest coverage", () => {
    const s = ctx.db.prepare("SELECT * FROM scans WHERE id = ?").get(ctx.scanId) as any;
    expect(s.status).toBe("completed");
    expect(s.browser_version).toMatch(/^Chromium /);
    const cov = json<any>(s.coverage, null);
    expect(cov.pagesVisited).toBe(5);
    expect(cov.externalLinksChecked).toBe(false);
    expect(cov.robotsTxt).toBe("honoured");
    expect(json<string[]>(s.limitations, []).join(" ")).toMatch(/server code, databases/);
  });
  it("stays inside the approved origin and honours robots.txt and exclusions", () => {
    const paths = ctx.site.hits.map((h) => h.path);
    expect(paths).not.toContain("/private");
    expect(paths).not.toContain("/logout");
    expect(paths).not.toContain("/deleted-link");
    const cov = json<any>((ctx.db.prepare("SELECT coverage FROM scans").get() as any).coverage, null);
    expect(cov.pagesSkipped.some((p: any) => /logout/.test(p.url))).toBe(true);
  });
  it("never sends state-changing requests", () => {
    expect(ctx.site.hits.filter((h) => !["GET", "HEAD"].includes(h.method))).toEqual([]);
    expect(ctx.site.hits.some((h) => h.path === "/api/mutate")).toBe(false);
  });
  it.each([
    ["uncaught exception", (i: any) => i.ruleId === "uncaught-exception" && /Cannot read properties/.test(i.title)],
    ["console error grouped across routes", (i: any) => i.ruleId === "console-error" && i.affectedRoutes.length === 2 && i.eventCount === 2],
    ["failed fetch (HTTP 503)", (i: any) => i.ruleId === "http-error" && /503/.test(i.title)],
    ["missing stylesheet", (i: any) => i.ruleId === "asset-failed" && /stylesheet/.test(i.title)],
    ["broken image", (i: any) => i.ruleId === "asset-failed" && /image/.test(i.title)],
    ["broken link (404)", (i: any) => i.ruleId === "broken-link" && /404/.test(i.title)],
    ["server error link (500)", (i: any) => i.ruleId === "broken-link" && /500/.test(i.title)],
    ["missing title", (i: any) => i.ruleId === "title-missing"],
    ["accessibility finding from axe-core", (i: any) => i.ruleId === "axe" && /alternative text/i.test(i.title)],
    ["mobile horizontal overflow", (i: any) => i.ruleId === "horizontal-overflow" && /mobile/.test(i.title)],
  ])("detects: %s", (_n, pred) => {
    expect(issues().some(pred)).toBe(true);
  });
  it("every event has a scan reference, a timestamp and at least one evidence item", () => {
    for (const e of events()) {
      expect(e.scan_id).toBe(ctx.scanId);
      expect(Date.parse(e.timestamp)).toBeGreaterThan(0);
      const n = (ctx.db.prepare("SELECT COUNT(*) c FROM evidence WHERE event_id = ?").get(e.id) as any).c;
      expect(n).toBeGreaterThan(0);
    }
  });
  it("evidence carries source, method and redaction state; no query secrets are stored", () => {
    const rows = ctx.db.prepare("SELECT * FROM evidence").all() as any[];
    expect(rows.length).toBeGreaterThan(10);
    for (const r of rows) {
      expect(r.source).toBe("scanner");
      expect(r.method.length).toBeGreaterThan(3);
      expect(["none-needed", "query-scrubbed", "redacted", "not-collected"]).toContain(r.redaction_state);
    }
    expect(rows.some((r) => r.kind === "screenshot" && r.sha256)).toBe(true);
    expect(rows.some((r) => r.kind === "performance")).toBe(true);
  });
  it("keeps severity separate from confidence and never invents an affected-user count", () => {
    for (const i of issues()) {
      expect(i.affectedUserCount).toBeNull();
      expect(["critical", "high", "medium", "low", "info"]).toContain(i.severity);
      expect(["high", "medium", "low"]).toContain(i.confidence);
      expect(i.severityFactors.length).toBeGreaterThan(0);
      expect(i.groupingReason).toMatch(/identical fingerprint/);
      expect(i.missingInformation.join(" ")).toMatch(/Backend telemetry/);
      expect(i.suggestions.every((s) => s.startsWith("Suggestion (not a confirmed cause)"))).toBe(true);
    }
  });
});

describe("scan bounds and target policy", () => {
  it("enforces the page limit", async () => {
    const c = await scanFixture({ maxPages: 2 });
    const cov = json<any>((c.db.prepare("SELECT coverage FROM scans").get() as any).coverage, null);
    expect(cov.pagesVisited).toBe(2);
    expect(json<string[]>((c.db.prepare("SELECT limitations FROM scans").get() as any).limitations, []).join(" ")).toMatch(/page limit \(2\)/);
    await c.site.close();
  });
  it("enforces crawl depth 0 (entry page only)", async () => {
    const c = await scanFixture({ maxDepth: 0 });
    expect(json<any>((c.db.prepare("SELECT coverage FROM scans").get() as any).coverage, null).pagesVisited).toBe(1);
    await c.site.close();
  });
  it("refuses to create a project without authorisation confirmation", async () => {
    const db = openDb(":memory:");
    await expect(createProject(db, { name: "x", baseUrl: "https://example.com", authorisationConfirmed: false }, "t", { allowPrivate: false })).rejects.toBeInstanceOf(ValidationError);
  });
  it("refuses private targets by default (policy enforced server-side)", async () => {
    const site = await startTestSite();
    const db = openDb(":memory:");
    await expect(createProject(db, { name: "x", baseUrl: site.url, authorisationConfirmed: true }, "t", { allowPrivate: false })).rejects.toThrow(/Target not allowed/);
    // Even if a project row existed, the scan itself re-validates and fails closed.
    const { project } = await createProject(db, { name: "x", baseUrl: site.url, authorisationConfirmed: true }, "t", { allowPrivate: true });
    const scanId = startScan(db, project.id, "t");
    await runScan({ db, scanId, dataDir: "/tmp/rp-blocked", guard: { allowPrivate: false } });
    const s = db.prepare("SELECT status, error FROM scans WHERE id = ?").get(scanId) as any;
    expect(s.status).toBe("failed");
    expect(s.error).toMatch(/blocked by network policy/);
    expect(site.hits).toEqual([]);
    await site.close();
  });
  it("rejects a second concurrent scan", async () => {
    const db = openDb(":memory:");
    const { project } = await createProject(db, { name: "x", baseUrl: "http://127.0.0.1:8080", authorisationConfirmed: true }, "t", { allowPrivate: true });
    startScan(db, project.id, "t");
    expect(() => startScan(db, project.id, "t")).toThrow(/already running/);
  });
});
