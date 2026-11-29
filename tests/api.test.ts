import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDb } from "../src/server/db.js";
import { createApp } from "../src/server/app.js";
import { runScan } from "../src/server/scanner/scan.js";
import { startTestSite } from "../fixtures/testSite.js";

let site: Awaited<ReturnType<typeof startTestSite>>;
let app: ReturnType<typeof createApp>;
let cookie = "";
let projectId = "";
let ingestKey = "";
const db = openDb(":memory:");
const dataDir = mkdtempSync(join(tmpdir(), "rp-api-"));

const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.request(path, { method, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeAll(async () => {
  site = await startTestSite();
  app = createApp({ db, dataDir, adminPassword: "correct horse", sessionSecret: "s".repeat(32), guard: { allowPrivate: true }, scanRunner: (scanId) => runScan({ db, scanId, dataDir, guard: { allowPrivate: true } }) });
});
afterAll(async () => site.close());

describe("API", () => {
  it("requires authentication for private routes but not for health", async () => {
    expect((await call("GET", "/api/projects")).status).toBe(401);
    expect((await call("GET", "/api/health")).status).toBe(200);
  });
  it("rejects a wrong password and accepts the right one", async () => {
    expect((await call("POST", "/api/auth/login", { password: "nope" })).status).toBe(401);
    const r = await call("POST", "/api/auth/login", { password: "correct horse" });
    expect(r.status).toBe(200);
    cookie = r.headers.get("set-cookie")!.split(";")[0]!;
    expect(r.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect((await call("GET", "/api/auth/me")).status).toBe(200);
  });
  it("answers malformed JSON with 400, never 500", async () => {
    const raw = (path: string, body: string, extra: Record<string, string> = {}) => app.request(path, { method: "POST", headers: { "content-type": "application/json", cookie, ...extra }, body });
    expect((await raw("/api/projects", "{not json")).status).toBe(400);
    expect((await raw("/api/auth/login", "{not json")).status).toBe(401); // read as a wrong password
    for (const [method, path] of [["PATCH", "/api/projects/nope"], ["PATCH", "/api/issues/nope"], ["POST", "/api/issues/nope/merge"], ["POST", "/api/issues/nope/split"], ["POST", "/api/issues/nope/notes"], ["POST", "/api/projects/nope/scans"], ["POST", "/api/issues/nope/reports"]]) {
      const r = await app.request(path!, { method, headers: { "content-type": "application/json", cookie }, body: "{not json" });
      expect(r.status, `${method} ${path}`).toBeLessThan(500);
    }
    expect((await raw("/api/projects", JSON.stringify({ name: 5 }))).status).toBe(400);
  });
  it("refuses cross-origin state-changing requests", async () => {
    const r = await call("POST", "/api/projects", { name: "x" }, { origin: "https://evil.example" });
    expect(r.status).toBe(403);
  });
  it("refuses to create a project without the authorisation confirmation", async () => {
    const r = await call("POST", "/api/projects", { name: "x", baseUrl: site.url, authorisationConfirmed: false });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/confirm you own/);
  });
  it("creates a project, scans it, lists persisted issues, and updates status", async () => {
    const created = await call("POST", "/api/projects", { name: "Fixture", baseUrl: site.url, authorisationConfirmed: true, targetKind: "test-fixture" });
    expect(created.status).toBe(201);
    const body = await created.json();
    projectId = body.project.id;
    ingestKey = body.ingestKey;
    expect(body.ingestKey).toMatch(/^rpk_/);
    expect(JSON.stringify(body.project)).not.toContain(ingestKey); // the key is shown once, never stored in clear
    const scan = await call("POST", `/api/projects/${projectId}/scans`);
    expect(scan.status).toBe(202);
    const { id } = await scan.json();
    const detail = await (await call("GET", `/api/scans/${id}`)).json();
    expect(detail.status).toBe("completed");
    expect(detail.pages.length).toBe(5);
    const list = await (await call("GET", `/api/projects/${projectId}/issues?severity=high`)).json();
    expect(list.length).toBeGreaterThan(0);
    const issueId = list[0].id;
    const patched = await (await call("PATCH", `/api/issues/${issueId}`, { status: "investigating" })).json();
    expect(patched.status).toBe("investigating");
    expect((await (await call("GET", `/api/issues/${issueId}`)).json()).issue.status).toBe("investigating");
    expect((await call("PATCH", `/api/issues/${issueId}`, { status: "bogus" })).status).toBeGreaterThanOrEqual(400);
  });
  it("serves screenshot evidence through an authenticated, path-confined route", async () => {
    const ev = db.prepare("SELECT id FROM evidence WHERE kind = 'screenshot' LIMIT 1").get() as { id: string };
    const r = await call("GET", `/api/evidence/${ev.id}/file`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/png");
    db.prepare("UPDATE evidence SET storage_ref = '../../etc/passwd' WHERE id = ?").run(ev.id);
    expect((await call("GET", `/api/evidence/${ev.id}/file`)).status).toBe(404);
  });
  it("generates a report and serves all four formats", async () => {
    const issue = db.prepare("SELECT id FROM issues WHERE rule_id = 'uncaught-exception'").get() as { id: string };
    const gen = await call("POST", `/api/issues/${issue.id}/reports`);
    expect(gen.status).toBe(201);
    const { id, checks } = await gen.json();
    for (const k of ["email", "page", "document", "canvas"]) expect(checks[k].errors).toBe(0);
    const types: [string, string][] = [["page.html", "text/html"], ["email.html", "text/html"], ["email.txt", "text/plain"], ["document.pdf", "application/pdf"], ["card.png", "image/png"], ["card.svg", "image/svg+xml"]];
    for (const [fmt, type] of types) {
      const r = await call("GET", `/api/reports/${id}/${fmt}`);
      expect(r.status, fmt).toBe(200);
      expect(r.headers.get("content-type")).toContain(type);
    }
    expect((await call("GET", `/api/reports/${id}/page.html`)).headers.get("content-security-policy")).toMatch(/default-src 'none'/);
    expect((await call("GET", `/api/reports/${id}/bogus`)).status).toBe(404);
  });
  it("ingest: unknown key rejected, valid SDK event becomes an issue, wrong origin refused", async () => {
    const payload = { events: [{ type: "error", name: "TypeError", message: "x is undefined", route: "/checkout", sessionId: "abc" }] };
    expect((await call("POST", "/api/ingest/frontend", payload, { "x-repropack-key": "rpk_wrong" })).status).toBe(401);
    expect((await call("POST", "/api/ingest/frontend", payload, { "x-repropack-key": ingestKey, origin: "https://evil.example" })).status).toBe(403);
    const ok = await call("POST", "/api/ingest/frontend", payload, { "x-repropack-key": ingestKey, origin: new URL(site.url).origin });
    expect(ok.status).toBe(202);
    expect(ok.headers.get("access-control-allow-origin")).toBe(new URL(site.url).origin);
    expect((await call("POST", "/api/ingest/frontend", { events: "nope" }, { "x-repropack-key": ingestKey })).status).toBe(400);
    const stats = await (await call("GET", `/api/projects/${projectId}`)).json();
    expect(stats.stats.sources.frontendSdk.connected).toBe(true);
    expect(stats.stats.sources.opentelemetry.connected).toBe(false);
  });
  it("OTLP: protobuf is refused honestly, JSON is accepted", async () => {
    const pb = await call("POST", "/v1/traces", {}, { "x-repropack-key": ingestKey, "content-type": "application/x-protobuf" });
    expect(pb.status).toBe(415);
    const ok = await call("POST", "/v1/traces", { resourceSpans: [] }, { "x-repropack-key": ingestKey });
    expect(ok.status).toBe(200);
  });
  it("deleting a project removes its data", async () => {
    expect((await call("DELETE", `/api/projects/${projectId}`)).status).toBe(200);
    for (const t of ["scans", "events", "evidence", "issues", "reports"]) expect((db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as any).c).toBe(0);
  });
});
