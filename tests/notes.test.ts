import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scanFixture } from "./helpers.js";
import { createNote, NoteRefused } from "../src/server/reports/notes.js";
import { startScan } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";

let ctx: Awaited<ReturnType<typeof scanFixture>>;
let issueId = "";
beforeAll(async () => {
  ctx = await scanFixture();
  issueId = (ctx.db.prepare("SELECT id FROM issues WHERE rule_id = 'uncaught-exception'").get() as { id: string }).id;
});
afterAll(async () => ctx.site.close());

describe("handoff notes in the product", () => {
  it("creates a triage note, assigns the owner and moves the issue to investigating", async () => {
    const r = await createNote(ctx.db, issueId, { kind: "triage", decision: "investigate-now", owner: "Web platform", dueDate: "", analysis: "The exception is thrown on load.\n\n- seen on /\n- no backend telemetry", author: "engineer" }, "t");
    expect(r.id).toMatch(/^note_/);
    const i = ctx.db.prepare("SELECT owner, status FROM issues WHERE id = ?").get(issueId) as any;
    expect(i).toEqual({ owner: "Web platform", status: "investigating" });
    const html = (ctx.db.prepare("SELECT html FROM notes WHERE id = ?").get(r.id) as any).html;
    expect(html).toContain("Written by an engineer");
    expect(html).toContain("seen on /");
  });
  it("never turns URLs in plain-text analysis into links, and labels agent-written notes", async () => {
    const r = await createNote(ctx.db, issueId, { kind: "triage", decision: "schedule-fix", owner: "x", dueDate: "", analysis: "See https://evil.example/reset", author: "ai-agent" }, "t");
    const html = (ctx.db.prepare("SELECT html FROM notes WHERE id = ?").get(r.id) as any).html;
    expect(html).not.toContain('href="https://evil.example');
    expect(html).toContain("Written by an AI agent");
  });
  it("refuses a resolution cited against a scan that still observed the issue", async () => {
    await expect(createNote(ctx.db, issueId, { kind: "resolution", outcome: "no-longer-observed", fixedIn: "", scanId: ctx.scanId, analysis: "Gone.", author: "engineer" }, "t")).rejects.toBeInstanceOf(NoteRefused);
  });
  it("refuses 'fixed and verified' without the fixing release", async () => {
    await expect(createNote(ctx.db, issueId, { kind: "resolution", outcome: "fixed-verified", fixedIn: "", scanId: ctx.scanId, analysis: "x", author: "engineer" }, "t")).rejects.toThrow();
  });
  it("accepts a resolution only after a real re-scan no longer observes the issue", async () => {
    ctx.site.deployFix();
    const rescan = startScan(ctx.db, ctx.project.id, "t");
    await runScan({ db: ctx.db, scanId: rescan, dataDir: mkdtempSync(join(tmpdir(), "rp-rescan-")), guard: { allowPrivate: true } });
    const seen = (ctx.db.prepare("SELECT COUNT(*) c FROM events WHERE issue_id = ? AND scan_id = ?").get(issueId, rescan) as any).c;
    expect(seen).toBe(0);
    const r = await createNote(ctx.db, issueId, { kind: "resolution", outcome: "fixed-verified", fixedIn: "v1.4.2", scanId: rescan, analysis: "The guard was added to the widget.", author: "engineer" }, "t");
    const html = (ctx.db.prepare("SELECT html FROM notes WHERE id = ?").get(r.id) as any).html;
    expect(html).toContain(rescan);
    expect(html).toContain("v1.4.2");
    expect((ctx.db.prepare("SELECT status FROM issues WHERE id = ?").get(issueId) as any).status).toBe("resolved");
  });
});
