import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { serveStatic } from "@hono/node-server/serve-static";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { z } from "zod";
import type { DB } from "./db.js";
import { json } from "./db.js";
import { createProject, hashKey, rowToProject, startScan, ValidationError } from "./projects.js";
import { runScan, clampConfig } from "./scanner/scan.js";
import type { GuardOptions } from "./security/ssrf.js";
import { audit, mergeIssues, splitIssue, recomputeIssue } from "./issues/engine.js";
import { rowToEvent, rowToEvidence, rowToIssue } from "./issues/store.js";
import { ingestFrontend, ingestOtlpLogs, ingestOtlpTraces, sdkPayload } from "./telemetry/ingest.js";
import { buildReportViewModel, saveReport } from "./reports/build.js";
import { renderCanvasReport, renderDocumentHtml, renderDocumentReport, renderEmailReport, renderPageReport, ReportError } from "./reports/render.js";
import type { ReportViewModel } from "./reports/viewModel.js";
import { createNote, noteInput, NoteRefused } from "./reports/notes.js";
import { SEVERITIES, STATUSES } from "../shared/types.js";

export interface AppOptions {
  db: DB;
  dataDir: string;
  adminPassword: string;
  sessionSecret?: string;
  guard: GuardOptions;
  webDir?: string;
  publicDir?: string;
  /** Test hook: run scans inline and return when complete. */
  scanRunner?: (scanId: string) => Promise<void>;
}

const SESSION_TTL_MS = 12 * 3600_000;

export function createApp(opts: AppOptions) {
  const { db, dataDir, guard } = opts;
  const secret = opts.sessionSecret ?? randomBytes(32).toString("hex");
  const app = new Hono();
  // Last line of defence: bad client input is a 400, never a 500 with a stack trace.
  app.onError((e, c) => {
    if (e instanceof SyntaxError) return c.json({ error: "Malformed JSON body." }, 400);
    if (e instanceof z.ZodError) return c.json({ error: "Invalid input.", issues: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
    if (e instanceof ValidationError) return c.json({ error: e.message }, 400);
    console.error(e);
    return c.json({ error: "Internal error." }, 500);
  });
  const running = new Map<string, AbortController>();
  const buckets = new Map<string, { n: number; reset: number }>();
  const limit = (key: string, max: number, windowMs: number) => {
    const now = Date.now();
    const b = buckets.get(key);
    if (!b || b.reset < now) {
      buckets.set(key, { n: 1, reset: now + windowMs });
      return true;
    }
    b.n += 1;
    return b.n <= max;
  };

  const sign = (exp: number) => `${exp}.${createHmac("sha256", secret).update(String(exp)).digest("base64url")}`;
  const valid = (tok: string | undefined) => {
    if (!tok) return false;
    const [exp, mac] = tok.split(".");
    if (!exp || !mac || Number(exp) < Date.now()) return false;
    const want = createHmac("sha256", secret).update(exp).digest("base64url");
    return want.length === mac.length && timingSafeEqual(Buffer.from(want), Buffer.from(mac));
  };

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    if (!c.res.headers.has("Content-Security-Policy")) c.header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'");
  });

  // ------------------------------------------------------------------ auth
  app.post("/api/auth/login", async (c) => {
    if (!limit(`login:${c.req.header("x-forwarded-for") ?? "local"}`, 10, 5 * 60_000)) return c.json({ error: "Too many attempts. Try again later." }, 429);
    const body = await c.req.json().catch(() => ({}));
    const a = Buffer.from(String(body.password ?? ""));
    const b = Buffer.from(opts.adminPassword);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return c.json({ error: "Invalid password." }, 401);
    setCookie(c, "rp_session", sign(Date.now() + SESSION_TTL_MS), { httpOnly: true, sameSite: "Strict", path: "/", maxAge: SESSION_TTL_MS / 1000, secure: c.req.url.startsWith("https:") });
    return c.json({ ok: true });
  });
  app.post("/api/auth/logout", (c) => {
    deleteCookie(c, "rp_session", { path: "/" });
    return c.json({ ok: true });
  });
  app.get("/api/health", (c) => c.json({ ok: true, version: "0.1.0" }));

  // Public: SDK file and ingest endpoints (authenticated by project ingest key).
  const publicDir = opts.publicDir ?? resolve("public");
  app.get("/sdk/repropack.js", (c) => {
    c.header("Content-Type", "application/javascript; charset=utf-8");
    c.header("Cache-Control", "public, max-age=300");
    c.header("Access-Control-Allow-Origin", "*");
    return c.body(readFileSync(join(publicDir, "repropack.js"), "utf8"));
  });

  const projectByKey = (c: Context) => {
    const key = c.req.header("x-repropack-key");
    if (!key) return null;
    const row = db.prepare("SELECT * FROM projects WHERE ingest_key_hash = ?").get(hashKey(key));
    return row ? rowToProject(row) : null;
  };
  const cors = (c: Context, projectOrigin: string | null) => {
    const origin = c.req.header("origin");
    if (origin && projectOrigin && origin === projectOrigin) {
      c.header("Access-Control-Allow-Origin", origin);
      c.header("Vary", "Origin");
    }
  };
  app.options("/api/ingest/frontend", (c) => {
    c.header("Access-Control-Allow-Methods", "POST, OPTIONS");
    c.header("Access-Control-Allow-Headers", "content-type, x-repropack-key");
    c.header("Access-Control-Allow-Origin", c.req.header("origin") ?? "*");
    c.header("Access-Control-Max-Age", "600");
    return c.body(null, 204);
  });
  app.post("/api/ingest/frontend", async (c) => {
    const project = projectByKey(c);
    if (!project) return c.json({ error: "Unknown ingest key." }, 401);
    const origin = c.req.header("origin");
    const projectOrigin = new URL(project.baseUrl).origin;
    if (origin && origin !== projectOrigin) return c.json({ error: "Origin is not the project's approved origin." }, 403);
    cors(c, projectOrigin);
    if (!limit(`ingest:${project.id}`, 240, 60_000)) return c.json({ error: "Rate limit exceeded." }, 429);
    const text = await c.req.text();
    if (text.length > 64 * 1024) return c.json({ error: "Payload too large." }, 413);
    const parsed = sdkPayload.safeParse(json(text, null));
    if (!parsed.success) return c.json({ error: "Invalid payload.", issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
    const n = ingestFrontend(db, project, parsed.data);
    return c.json({ accepted: n }, 202);
  });
  for (const [path, fn] of [
    ["/v1/traces", ingestOtlpTraces],
    ["/v1/logs", ingestOtlpLogs],
  ] as const) {
    app.post(path, async (c) => {
      const project = projectByKey(c);
      if (!project) return c.json({ error: "Unknown ingest key. Send it as the x-repropack-key header." }, 401);
      if (!(c.req.header("content-type") ?? "").includes("json")) return c.json({ error: "Only OTLP/HTTP JSON is supported (Content-Type: application/json). Protobuf is not supported." }, 415);
      if (!limit(`otlp:${project.id}`, 120, 60_000)) return c.json({ error: "Rate limit exceeded." }, 429);
      const text = await c.req.text();
      if (text.length > 512 * 1024) return c.json({ error: "Payload too large." }, 413);
      const body = json<any>(text, null);
      if (!body) return c.json({ error: "Invalid JSON." }, 400);
      const r = fn(db, project, body);
      return c.json({ partialSuccess: { rejectedSpans: 0, rejectedLogRecords: 0 }, accepted: r.accepted, ignoredNonErrors: r.ignored });
    });
  }

  // Everything else under /api requires a session.
  app.use("/api/*", async (c, next) => {
    if (!valid(getCookie(c, "rp_session"))) return c.json({ error: "Authentication required." }, 401);
    if (["POST", "PATCH", "DELETE", "PUT"].includes(c.req.method)) {
      const origin = c.req.header("origin");
      if (origin && new URL(origin).host !== new URL(c.req.url).host) return c.json({ error: "Cross-origin request refused." }, 403);
    }
    await next();
  });
  app.get("/api/auth/me", (c) => c.json({ user: "admin" }));

  const ACTOR = "admin";
  const err = (c: Context, e: unknown) => {
    if (e instanceof SyntaxError) return c.json({ error: "Malformed JSON body." }, 400);
    if (e instanceof z.ZodError) return c.json({ error: "Invalid input.", issues: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
    if (e instanceof ValidationError) return c.json({ error: e.message }, 400);
    if (e instanceof ReportError) return c.json({ error: e.message }, 422);
    console.error(e);
    return c.json({ error: "Internal error." }, 500);
  };

  // -------------------------------------------------------------- projects
  const projectStats = (id: string) => {
    const issues = db.prepare("SELECT severity, status FROM issues WHERE project_id = ?").all(id) as { severity: string; status: string }[];
    const last = db.prepare("SELECT id, status, finished_at FROM scans WHERE project_id = ? ORDER BY created_at DESC LIMIT 1").get(id) as any;
    const sdk = db.prepare("SELECT COUNT(*) c, MAX(timestamp) t FROM events WHERE project_id = ? AND source = 'frontend-sdk'").get(id) as any;
    const otlp = db.prepare("SELECT COUNT(*) c, MAX(timestamp) t FROM events WHERE project_id = ? AND source IN ('otlp-trace','otlp-log')").get(id) as any;
    return {
      scanCount: (db.prepare("SELECT COUNT(*) c FROM scans WHERE project_id = ?").get(id) as any).c,
      lastScan: last ? { id: last.id, status: last.status, finishedAt: last.finished_at } : null,
      openIssues: issues.filter((i) => i.status === "open" || i.status === "investigating").length,
      totalIssues: issues.length,
      bySeverity: Object.fromEntries(SEVERITIES.map((s) => [s, issues.filter((i) => i.severity === s && i.status !== "resolved" && i.status !== "ignored").length])),
      sources: {
        scanner: { connected: true, detail: "Built-in. Public-page inspection only." },
        frontendSdk: { connected: sdk.c > 0, events: sdk.c, lastEventAt: sdk.t },
        opentelemetry: { connected: otlp.c > 0, events: otlp.c, lastEventAt: otlp.t },
      },
    };
  };
  app.get("/api/projects", (c) => c.json(db.prepare("SELECT * FROM projects ORDER BY created_at DESC").all().map((r: any) => ({ ...rowToProject(r), stats: projectStats(r.id) }))));
  app.post("/api/projects", async (c) => {
    try {
      const body = z
        .object({ name: z.string(), baseUrl: z.string(), environment: z.string().optional(), authorisationConfirmed: z.boolean(), targetKind: z.enum(["real", "test-fixture"]).optional(), scanConfig: z.record(z.string(), z.any()).optional() })
        .parse(await c.req.json());
      const { project, ingestKey } = await createProject(db, body as any, ACTOR, guard);
      return c.json({ project, ingestKey }, 201);
    } catch (e) {
      if (e instanceof z.ZodError) return c.json({ error: "Invalid input.", issues: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
      return err(c, e);
    }
  });
  app.get("/api/projects/:id", (c) => {
    const r = db.prepare("SELECT * FROM projects WHERE id = ?").get(c.req.param("id"));
    return r ? c.json({ ...rowToProject(r), stats: projectStats((r as any).id) }) : c.json({ error: "Not found." }, 404);
  });
  app.patch("/api/projects/:id", async (c) => {
    const id = c.req.param("id");
    const body = z.object({ scanConfig: z.record(z.string(), z.any()).optional(), name: z.string().max(80).optional(), environment: z.string().max(40).optional() }).parse(await c.req.json());
    if (!db.prepare("SELECT 1 FROM projects WHERE id = ?").get(id)) return c.json({ error: "Not found." }, 404);
    if (body.scanConfig) db.prepare("UPDATE projects SET scan_config = ? WHERE id = ?").run(JSON.stringify(clampConfig(body.scanConfig as any)), id);
    if (body.name) db.prepare("UPDATE projects SET name = ? WHERE id = ?").run(body.name, id);
    if (body.environment) db.prepare("UPDATE projects SET environment = ? WHERE id = ?").run(body.environment, id);
    return c.json(rowToProject(db.prepare("SELECT * FROM projects WHERE id = ?").get(id)));
  });
  app.post("/api/projects/:id/rotate-ingest-key", (c) => {
    const id = c.req.param("id");
    const key = `rpk_${randomBytes(24).toString("base64url")}`;
    const r = db.prepare("UPDATE projects SET ingest_key_hash = ?, ingest_key_prefix = ? WHERE id = ?").run(hashKey(key), key.slice(0, 8), id);
    if (!r.changes) return c.json({ error: "Not found." }, 404);
    audit(db, ACTOR, "project.rotate-key", id, null);
    return c.json({ ingestKey: key });
  });
  app.delete("/api/projects/:id", (c) => {
    const id = c.req.param("id");
    const scans = db.prepare("SELECT id FROM scans WHERE project_id = ?").all(id) as { id: string }[];
    for (const s of scans) rmSync(join(dataDir, "evidence", s.id), { recursive: true, force: true });
    const r = db.prepare("DELETE FROM projects WHERE id = ?").run(id);
    if (!r.changes) return c.json({ error: "Not found." }, 404);
    audit(db, ACTOR, "project.delete", id, "Project, scans, events, evidence, issues and reports deleted.");
    return c.json({ ok: true });
  });

  // ----------------------------------------------------------------- scans
  const launch = (scanId: string) => {
    const ac = new AbortController();
    running.set(scanId, ac);
    const run = opts.scanRunner ? opts.scanRunner(scanId) : runScan({ db, scanId, dataDir, guard, signal: ac.signal });
    const p = run
      .catch((e) => db.prepare("UPDATE scans SET status='failed', error=?, finished_at=? WHERE id=?").run(String(e?.message ?? e).slice(0, 300), new Date().toISOString(), scanId))
      .finally(() => running.delete(scanId));
    return p;
  };
  app.post("/api/projects/:id/scans", async (c) => {
    try {
      const scanId = startScan(db, c.req.param("id"), ACTOR);
      const p = launch(scanId);
      if (opts.scanRunner) await p;
      return c.json({ id: scanId }, 202);
    } catch (e) {
      return err(c, e);
    }
  });
  const scanRow = (r: any) => ({
    id: r.id,
    projectId: r.project_id,
    status: r.status,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    requestedBy: r.requested_by,
    config: json(r.config, {}),
    coverage: json(r.coverage, null),
    limitations: json(r.limitations, []),
    error: r.error,
    scannerVersion: r.scanner_version,
    browserVersion: r.browser_version,
  });
  app.get("/api/projects/:id/scans", (c) => c.json(db.prepare("SELECT * FROM scans WHERE project_id = ? ORDER BY created_at DESC LIMIT 50").all(c.req.param("id")).map(scanRow)));
  app.get("/api/scans/:id", (c) => {
    const r = db.prepare("SELECT * FROM scans WHERE id = ?").get(c.req.param("id"));
    if (!r) return c.json({ error: "Not found." }, 404);
    const pages = db.prepare("SELECT url, route, depth, status, title, visited_at AS visitedAt, load_ms AS loadMs, error FROM scan_pages WHERE scan_id = ? ORDER BY visited_at").all(c.req.param("id"));
    const issues = db
      .prepare("SELECT DISTINCT i.* FROM issues i JOIN events e ON e.issue_id = i.id WHERE e.scan_id = ?")
      .all(c.req.param("id"))
      .map(rowToIssue);
    return c.json({ ...scanRow(r), pages, issues });
  });
  app.post("/api/scans/:id/stop", (c) => {
    const ac = running.get(c.req.param("id"));
    if (!ac) return c.json({ error: "Scan is not running." }, 409);
    ac.abort();
    return c.json({ ok: true });
  });

  // ---------------------------------------------------------------- issues
  app.get("/api/projects/:id/issues", (c) => {
    const { status, severity, category, q } = c.req.query();
    let rows = db.prepare("SELECT * FROM issues WHERE project_id = ?").all(c.req.param("id")).map(rowToIssue);
    if (status) rows = rows.filter((i) => i.status === status);
    if (severity) rows = rows.filter((i) => i.severity === severity);
    if (category) rows = rows.filter((i) => i.category === category);
    if (q) rows = rows.filter((i) => `${i.title} ${i.shortId} ${i.affectedRoutes.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
    rows.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.lastSeenAt.localeCompare(a.lastSeenAt));
    return c.json(rows);
  });
  app.get("/api/issues/:id", (c) => {
    const r = db.prepare("SELECT * FROM issues WHERE id = ?").get(c.req.param("id"));
    if (!r) return c.json({ error: "Not found." }, 404);
    const issue = rowToIssue(r);
    const events = db.prepare("SELECT * FROM events WHERE issue_id = ? ORDER BY timestamp LIMIT 500").all(issue.id).map(rowToEvent);
    const evidence = db.prepare("SELECT * FROM evidence WHERE event_id IN (SELECT id FROM events WHERE issue_id = ?) ORDER BY captured_at LIMIT 500").all(issue.id).map(rowToEvidence);
    const related = db.prepare("SELECT l.relation, l.reason, i.id, i.short_id AS shortId, i.title, i.severity FROM issue_links l JOIN issues i ON i.id = l.related_issue_id WHERE l.issue_id = ?").all(issue.id);
    const reports = db.prepare("SELECT id, generated_at AS generatedAt FROM reports WHERE issue_id = ? ORDER BY generated_at DESC LIMIT 10").all(issue.id);
    const notes = db.prepare("SELECT id, kind, author, decision, created_at AS createdAt FROM notes WHERE issue_id = ? ORDER BY created_at DESC").all(issue.id);
    const scans = db.prepare("SELECT id, status, started_at AS startedAt FROM scans WHERE project_id = ? AND status = 'completed' ORDER BY started_at DESC LIMIT 20").all(issue.projectId);
    return c.json({ issue, events, evidence, related, reports, notes, scans });
  });
  app.patch("/api/issues/:id", async (c) => {
    const body = z.object({ status: z.enum(STATUSES).optional(), owner: z.string().max(80).nullable().optional() }).parse(await c.req.json());
    const id = c.req.param("id");
    if (!db.prepare("SELECT 1 FROM issues WHERE id = ?").get(id)) return c.json({ error: "Not found." }, 404);
    if (body.status) db.prepare("UPDATE issues SET status = ?, updated_at = ? WHERE id = ?").run(body.status, new Date().toISOString(), id);
    if (body.owner !== undefined) db.prepare("UPDATE issues SET owner = ?, updated_at = ? WHERE id = ?").run(body.owner, new Date().toISOString(), id);
    audit(db, ACTOR, "issue.update", id, JSON.stringify(body));
    return c.json(rowToIssue(db.prepare("SELECT * FROM issues WHERE id = ?").get(id)));
  });
  app.post("/api/issues/:id/merge", async (c) => {
    try {
      const { fromId } = z.object({ fromId: z.string() }).parse(await c.req.json());
      mergeIssues(db, c.req.param("id"), fromId, ACTOR);
      return c.json({ ok: true });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });
  app.post("/api/issues/:id/split", async (c) => {
    try {
      const { eventIds } = z.object({ eventIds: z.array(z.string()).min(1) }).parse(await c.req.json());
      return c.json({ newIssueId: splitIssue(db, c.req.param("id"), eventIds, ACTOR) });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });
  app.get("/api/evidence/:id/file", (c) => {
    const r = db.prepare("SELECT storage_ref, mime_type FROM evidence WHERE id = ?").get(c.req.param("id")) as { storage_ref: string | null; mime_type: string } | undefined;
    if (!r?.storage_ref) return c.json({ error: "No file for this evidence." }, 404);
    const full = resolve(dataDir, r.storage_ref);
    if (!full.startsWith(resolve(dataDir) + sep) || !existsSync(full)) return c.json({ error: "File not found." }, 404);
    c.header("Content-Type", r.mime_type);
    c.header("Cache-Control", "private, max-age=3600");
    return c.body(readFileSync(full));
  });

  // --------------------------------------------------------------- reports
  app.post("/api/issues/:id/reports", async (c) => {
    if (!db.prepare("SELECT 1 FROM issues WHERE id = ?").get(c.req.param("id"))) return c.json({ error: "Not found." }, 404);
    try {
      const vm = buildReportViewModel(db, c.req.param("id"));
      // Render all four formats now so a template failure is reported immediately, not at download time.
      const [email, page, doc, card] = await Promise.all([renderEmailReport(vm), renderPageReport(vm), renderDocumentReport(vm, "a4"), renderCanvasReport(vm)]);
      const checks = { email: email.checks, page: page.checks, document: doc.checks, canvas: card.checks };
      const id = saveReport(db, vm, checks);
      audit(db, ACTOR, "report.generate", id, vm.issue.id);
      return c.json({ id, checks, reportId: vm.reportId }, 201);
    } catch (e) {
      return err(c, e);
    }
  });
  const loadReport = (id: string): { vm: ReportViewModel; checks: unknown } | null => {
    const r = db.prepare("SELECT view_model, checks FROM reports WHERE id = ?").get(id) as { view_model: string; checks: string } | undefined;
    return r ? { vm: JSON.parse(r.view_model), checks: JSON.parse(r.checks) } : null;
  };
  app.get("/api/reports/:id", (c) => {
    const r = loadReport(c.req.param("id"));
    return r ? c.json(r) : c.json({ error: "Not found." }, 404);
  });
  const reportCsp = "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:";
  app.get("/api/reports/:id/:format", async (c) => {
    const r = loadReport(c.req.param("id"));
    if (!r) return c.json({ error: "Not found." }, 404);
    const download = c.req.query("download") === "1";
    const name = r.vm.reportId.toLowerCase();
    try {
      switch (c.req.param("format")) {
        case "page.html": {
          const o = await renderPageReport(r.vm);
          c.header("Content-Security-Policy", reportCsp);
          c.header("Content-Type", "text/html; charset=utf-8");
          return c.body(o.html);
        }
        case "email.html": {
          const o = await renderEmailReport(r.vm);
          c.header("Content-Security-Policy", reportCsp);
          c.header("Content-Type", "text/html; charset=utf-8");
          if (download) c.header("Content-Disposition", `attachment; filename="${name}.email.html"`);
          return c.body(o.html);
        }
        case "email.txt": {
          const o = await renderEmailReport(r.vm);
          c.header("Content-Type", "text/plain; charset=utf-8");
          return c.body(o.text);
        }
        case "document.html": {
          c.header("Content-Security-Policy", reportCsp);
          c.header("Content-Type", "text/html; charset=utf-8");
          return c.body(await renderDocumentHtml(r.vm, c.req.query("size") === "letter" ? "letter" : "a4"));
        }
        case "document.pdf": {
          const fmt = c.req.query("size") === "letter" ? "letter" : "a4";
          const o = await renderDocumentReport(r.vm, fmt);
          c.header("Content-Type", "application/pdf");
          c.header("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${name}.${fmt}.pdf"`);
          return c.body(o.pdf as unknown as ArrayBuffer);
        }
        case "card.png":
        case "card.svg": {
          const svg = c.req.param("format") === "card.svg";
          const o = await renderCanvasReport(r.vm, { format: svg ? "svg" : "png" });
          c.header("Content-Type", svg ? "image/svg+xml" : "image/png");
          if (download) c.header("Content-Disposition", `attachment; filename="${name}.card.${svg ? "svg" : "png"}"`);
          return c.body(o.image as unknown as ArrayBuffer);
        }
        default:
          return c.json({ error: "Unknown format." }, 404);
      }
    } catch (e) {
      return err(c, e);
    }
  });

  // ---------------------------------------------------------------- notes
  app.post("/api/issues/:id/notes", async (c) => {
    const id = c.req.param("id");
    if (!db.prepare("SELECT 1 FROM issues WHERE id = ?").get(id)) return c.json({ error: "Not found." }, 404);
    const parsed = noteInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Invalid note.", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
    try {
      return c.json(await createNote(db, id, parsed.data, ACTOR), 201);
    } catch (e) {
      if (e instanceof NoteRefused) return c.json({ error: e.message, codes: e.codes }, 422);
      return err(c, e);
    }
  });
  app.get("/api/issues/:id/notes", (c) => c.json(db.prepare("SELECT id, kind, author, decision, created_at AS createdAt, template FROM notes WHERE issue_id = ? ORDER BY created_at DESC").all(c.req.param("id"))));
  app.get("/api/notes/:id/:format", (c) => {
    const r = db.prepare("SELECT html, text FROM notes WHERE id = ?").get(c.req.param("id")) as { html: string; text: string } | undefined;
    if (!r) return c.json({ error: "Not found." }, 404);
    if (c.req.param("format") === "email.txt") {
      c.header("Content-Type", "text/plain; charset=utf-8");
      return c.body(r.text);
    }
    c.header("Content-Security-Policy", reportCsp);
    c.header("Content-Type", "text/html; charset=utf-8");
    return c.body(r.html);
  });

  // -------------------------------------------------- audit & retention
  app.get("/api/audit", (c) => c.json(db.prepare("SELECT at, actor, action, subject, detail FROM audit_log ORDER BY id DESC LIMIT 200").all()));

  // ------------------------------------------------------ static web app
  const webDir = opts.webDir ?? resolve("dist/web");
  if (existsSync(webDir)) {
    app.use("/*", serveStatic({ root: "./dist/web" }));
    app.get("*", (c) => c.html(readFileSync(join(webDir, "index.html"), "utf8")));
  }
  void recomputeIssue;
  return app;
}
