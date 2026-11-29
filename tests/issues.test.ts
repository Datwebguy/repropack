import { describe, expect, it } from "vitest";
import { openDb } from "../src/server/db.js";
import { createProject } from "../src/server/projects.js";
import { ingestFrontend, ingestOtlpLogs, ingestOtlpTraces, sdkPayload } from "../src/server/telemetry/ingest.js";
import { mergeIssues, splitIssue } from "../src/server/issues/engine.js";
import { rowToIssue } from "../src/server/issues/store.js";
import { insertEvent, insertEvidence } from "../src/server/issues/store.js";
import { processEvents } from "../src/server/issues/engine.js";
import { fingerprint, normaliseMessage } from "../src/server/issues/rules.js";

async function setup() {
  const db = openDb(":memory:");
  const { project } = await createProject(db, { name: "p", baseUrl: "http://127.0.0.1:8080", authorisationConfirmed: true }, "t", { allowPrivate: true });
  return { db, project };
}
const issues = (db: any) => db.prepare("SELECT * FROM issues").all().map(rowToIssue);
const nano = (iso: string) => String(BigInt(Date.parse(iso)) * 1_000_000n);

describe("frontend SDK ingestion", () => {
  it("groups identical errors from several sessions and counts anonymous sessions, never users", async () => {
    const { db, project } = await setup();
    const ev = (sessionId: string) => ({ type: "error" as const, name: "TypeError", message: "Cannot read properties of undefined (reading 'items')", route: "/cart?token=abc", sessionId });
    ingestFrontend(db, project, sdkPayload.parse({ events: ["s1", "s2", "s3"].map(ev) }));
    const all = issues(db);
    expect(all).toHaveLength(1);
    expect(all[0].eventCount).toBe(3);
    expect(all[0].affectedSessionCount).toBe(3);
    expect(all[0].affectedUserCount).toBeNull();
    expect(all[0].affectedRoutes).toEqual(["/cart"]); // query removed
    expect(all[0].missingInformation.join(" ")).toMatch(/anonymous sessions, not users/);
  });
  it("keeps different fingerprints separate", async () => {
    const { db, project } = await setup();
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "TypeError", message: "a is not a function", route: "/" }, { type: "error", name: "RangeError", message: "Invalid array length", route: "/" }] }));
    expect(issues(db)).toHaveLength(2);
  });
  it("normalises volatile numbers/hashes so repeats group, but does not merge merely similar text", () => {
    expect(normaliseMessage("Item 4821 failed")).toBe(normaliseMessage("Item 9917 failed"));
    expect(normaliseMessage("Item 4821 failed")).not.toBe(normaliseMessage("Basket 4821 failed"));
  });
  it("redacts secrets in messages before storage", async () => {
    const { db, project } = await setup();
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "Error", message: "Login failed for dev@example.com with token=abc123secret", route: "/login" }] }));
    const stored = JSON.stringify(db.prepare("SELECT message, metadata FROM events").all()) + JSON.stringify(db.prepare("SELECT data FROM evidence").all());
    expect(stored).not.toContain("dev@example.com");
    expect(stored).not.toContain("abc123secret");
  });
  it("rejects malformed or oversized payloads", () => {
    expect(sdkPayload.safeParse({ events: [] }).success).toBe(false);
    expect(sdkPayload.safeParse({ events: [{ type: "bogus" }] }).success).toBe(false);
    expect(sdkPayload.safeParse({ events: Array(21).fill({ type: "error", message: "x" }) }).success).toBe(false);
  });
  it("marks a past resolved issue open again when it recurs", async () => {
    const { db, project } = await setup();
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "E", message: "boom", route: "/" }] }));
    const id = issues(db)[0].id;
    db.prepare("UPDATE issues SET status='resolved' WHERE id=?").run(id);
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "E", message: "boom", route: "/" }] }));
    expect(issues(db)[0].status).toBe("open");
    expect(issues(db)[0].eventCount).toBe(2);
  });
});

describe("OpenTelemetry ingestion and correlation", () => {
  const span = (over: Record<string, any> = {}) => ({
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    name: "GET /api/cart",
    startTimeUnixNano: nano("2026-11-29T12:00:00Z"),
    endTimeUnixNano: nano("2026-11-29T12:00:01Z"),
    status: { code: 2, message: "db timeout" },
    attributes: [{ key: "http.route", value: { stringValue: "/api/cart" } }, { key: "http.response.status_code", value: { intValue: 500 } }, { key: "db.password", value: { stringValue: "never-stored" } }],
    ...over,
  });
  const body = (spans: any[]) => ({ resourceSpans: [{ resource: { attributes: [{ key: "service.name", value: { stringValue: "cart-api" } }] }, scopeSpans: [{ spans }] }] });

  it("stores only error spans and an allowlist of fields", async () => {
    const { db, project } = await setup();
    const r = ingestOtlpTraces(db, project, body([span(), span({ name: "ok", status: { code: 1 }, attributes: [] })]));
    expect(r).toEqual({ accepted: 1, ignored: 1 });
    expect(JSON.stringify(db.prepare("SELECT data FROM evidence").all())).not.toContain("never-stored");
    expect(issues(db)[0].category).toBe("backend-error");
  });
  it("correlates a browser-side failed request with a backend error span by path and time window, labelled correlated", async () => {
    const { db, project } = await setup();
    const ts = "2026-11-29T12:00:00.500Z";
    insertEvent(db, { projectId: project.id, scanId: null, source: "frontend-sdk", category: "network-failure", ruleId: "sdk-failed-request", timestamp: ts, environment: "production", route: "/cart", url: "/api/cart", fingerprint: fingerprint("network-failure", "sdk-failed-request", "GET|/api/cart|500"), message: "GET /api/cart 500", detection: "measured", traceId: null, sessionId: "s1", metadata: { method: "GET", path: "/api/cart", url: "/api/cart", status: 500 } });
    processEvents(db, project.id);
    ingestOtlpTraces(db, project, body([span()]));
    const links = db.prepare("SELECT * FROM issue_links").all() as any[];
    expect(links.length).toBe(2);
    expect(links[0].relation).toBe("correlated");
    expect(links[0].reason).toMatch(/not proven causal/);
  });
  it("does not correlate the same path when the events are far apart in time", async () => {
    const { db, project } = await setup();
    insertEvent(db, { projectId: project.id, scanId: null, source: "frontend-sdk", category: "network-failure", ruleId: "sdk-failed-request", timestamp: "2026-11-29T08:00:00Z", environment: "production", route: "/cart", url: "/api/cart", fingerprint: "fp-x", message: "x", detection: "measured", traceId: null, sessionId: "s", metadata: { path: "/api/cart", url: "/api/cart", status: 500, method: "GET" } });
    processEvents(db, project.id);
    ingestOtlpTraces(db, project, body([span()]));
    expect(db.prepare("SELECT COUNT(*) c FROM issue_links").get()).toEqual({ c: 0 });
  });
  it("correlates events that share a trace id", async () => {
    const { db, project } = await setup();
    ingestOtlpTraces(db, project, body([span()]));
    ingestOtlpLogs(db, project, { resourceLogs: [{ resource: { attributes: [{ key: "service.name", value: { stringValue: "cart-api" } }] }, scopeLogs: [{ logRecords: [{ timeUnixNano: nano("2026-11-29T20:00:00Z"), severityNumber: 17, severityText: "ERROR", body: { stringValue: "pool exhausted" }, traceId: "4bf92f3577b34da6a3ce929d0e0e4736", attributes: [] }, { severityNumber: 9, body: { stringValue: "info" } }] }] }] });
    const links = db.prepare("SELECT reason FROM issue_links").all() as any[];
    expect(links.some((l) => /share trace id/.test(l.reason))).toBe(true);
  });
});

describe("manual merge and split preserve source events", () => {
  it("merge moves events and aliases the old fingerprint", async () => {
    const { db, project } = await setup();
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "E", message: "one", route: "/" }, { type: "error", name: "E", message: "two", route: "/" }] }));
    const [a, b] = issues(db);
    mergeIssues(db, a.id, b.id, "t");
    expect(issues(db)).toHaveLength(1);
    expect(issues(db)[0].eventCount).toBe(2);
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "E", message: "two", route: "/" }] }));
    expect(issues(db)).toHaveLength(1);
    expect(issues(db)[0].eventCount).toBe(3);
  });
  it("split detaches selected events into a new issue and refuses to empty the original", async () => {
    const { db, project } = await setup();
    ingestFrontend(db, project, sdkPayload.parse({ events: ["a", "b", "c"].map((s) => ({ type: "error", name: "E", message: "same", route: "/", sessionId: s })) }));
    const issue = issues(db)[0];
    const ids = (db.prepare("SELECT id FROM events WHERE issue_id = ?").all(issue.id) as any[]).map((r) => r.id);
    const n = splitIssue(db, issue.id, [ids[0]], "t");
    expect(issues(db)).toHaveLength(2);
    expect(rowToIssue(db.prepare("SELECT * FROM issues WHERE id = ?").get(n)).eventCount).toBe(1);
    expect(() => splitIssue(db, issue.id, ids.slice(1), "t")).toThrow();
    expect((db.prepare("SELECT COUNT(*) c FROM events").get() as any).c).toBe(3);
  });
});

describe("severity and confidence", () => {
  it("raises severity with documented factors when many routes are affected, without touching confidence", async () => {
    const { db, project } = await setup();
    for (const r of ["/a", "/b", "/c"]) insertEvent(db, { projectId: project.id, scanId: null, source: "scanner", category: "console-error", ruleId: "console-error", timestamp: new Date().toISOString(), environment: "p", route: r, url: null, fingerprint: "fp-scope", message: "boom", detection: "measured", traceId: null, sessionId: null, metadata: { text: "boom" } });
    const evId = (db.prepare("SELECT id FROM events LIMIT 1").get() as any).id;
    insertEvidence(db, { projectId: project.id, scanId: null, eventId: evId, kind: "console", source: "scanner", method: "test", capturedAt: new Date().toISOString(), url: null, title: "t", mimeType: "application/json", data: {}, storageRef: null, sha256: null, redactionState: "none-needed" });
    processEvents(db, project.id);
    const i = issues(db)[0];
    expect(i.severity).toBe("high");
    expect(i.severityFactors.map((f: any) => f.rule)).toEqual(["base", "scope"]);
    expect(i.confidence).toBe("high");
  });
  it("lowers confidence to low when no evidence exists, leaving severity unchanged", async () => {
    const { db, project } = await setup();
    insertEvent(db, { projectId: project.id, scanId: null, source: "scanner", category: "frontend-runtime", ruleId: "uncaught-exception", timestamp: new Date().toISOString(), environment: "p", route: "/x", url: null, fingerprint: "fp-noev", message: "E: x", detection: "measured", traceId: null, sessionId: null, metadata: { name: "E", message: "x" } });
    processEvents(db, project.id);
    const i = issues(db)[0];
    expect(i.severity).toBe("high");
    expect(i.confidence).toBe("low");
  });
});

describe("cross-source grouping", () => {
  it("groups the scanner's and the SDK's report of the same exception into one issue", async () => {
    const { db, project } = await setup();
    const fp = fingerprint("frontend-runtime", "uncaught-exception", `TypeError|${normaliseMessage("Cannot read properties of undefined (reading 'orders')")}`);
    insertEvent(db, { projectId: project.id, scanId: null, source: "scanner", category: "frontend-runtime", ruleId: "uncaught-exception", timestamp: new Date().toISOString(), environment: "p", route: "/", url: null, fingerprint: fp, message: "TypeError: Cannot read properties of undefined (reading 'orders')", detection: "measured", traceId: null, sessionId: null, metadata: { name: "TypeError", message: "Cannot read properties of undefined (reading 'orders')", source: "scanner" } });
    processEvents(db, project.id);
    ingestFrontend(db, project, sdkPayload.parse({ events: [{ type: "error", name: "TypeError", message: "Uncaught TypeError: Cannot read properties of undefined (reading 'orders')", route: "/", sessionId: "s1" }] }));
    const all = issues(db);
    expect(all).toHaveLength(1);
    expect(all[0].eventCount).toBe(2);
  });
});
