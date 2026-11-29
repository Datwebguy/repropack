import { chromium, type Browser, type BrowserContext, type Page, type Request as PWRequest } from "playwright-core";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DB } from "../db.js";
import { json } from "../db.js";
import type { Category, ScanConfig, ScanCoverage, DiagnosticEvent } from "../../shared/types.js";
import { validateTarget, BlockedTargetError, type GuardOptions } from "../security/ssrf.js";
import { routeOf, safeHeaders, scrubText, scrubUrl, sha256 } from "../security/redact.js";
import { fingerprint, normaliseMessage } from "../issues/rules.js";
import { insertEvent, insertEvidence, newId } from "../issues/store.js";
import { processEvents } from "../issues/engine.js";
import { guardedFetch, parseRobots, robotsAllows, USER_AGENT } from "./http.js";

export const SCANNER_VERSION = "0.1.0";
const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

/** Routes the scanner never visits: anything state-changing or session-ending. */
export const EXCLUDED_ROUTE = /(log-?out|sign-?out|logoff|delete|remove|destroy|checkout|purchase|buy|payment|pay\b|cart\/(add|remove)|unsubscribe|reset-password|\/admin\b)/i;
const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const DEFAULT_SCAN_CONFIG: ScanConfig = {
  maxPages: 10,
  maxDepth: 2,
  requestTimeoutMs: 15_000,
  totalTimeoutMs: 180_000,
  viewports: [
    { name: "mobile", width: 375, height: 812 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "desktop", width: 1280, height: 800 },
  ],
  respectRobots: true,
};
export const HARD_LIMITS = { maxPages: 25, maxDepth: 3, requestTimeoutMs: 30_000, totalTimeoutMs: 600_000, maxRequestsPerPage: 300, maxLinkChecks: 60 };

export function clampConfig(c: Partial<ScanConfig> | undefined): ScanConfig {
  const base = { ...DEFAULT_SCAN_CONFIG, ...(c ?? {}) };
  return {
    ...base,
    maxPages: Math.min(Math.max(1, Math.floor(base.maxPages)), HARD_LIMITS.maxPages),
    maxDepth: Math.min(Math.max(0, Math.floor(base.maxDepth)), HARD_LIMITS.maxDepth),
    requestTimeoutMs: Math.min(Math.max(2000, base.requestTimeoutMs), HARD_LIMITS.requestTimeoutMs),
    totalTimeoutMs: Math.min(Math.max(10_000, base.totalTimeoutMs), HARD_LIMITS.totalTimeoutMs),
    viewports: base.viewports.slice(0, 4),
  };
}

export interface ScanContext {
  db: DB;
  scanId: string;
  dataDir: string;
  guard: GuardOptions;
  signal?: AbortSignal;
}

const normaliseUrl = (u: string) => {
  const x = new URL(u);
  x.hash = "";
  return x.toString();
};

interface PageRecord {
  url: string;
  route: string;
  depth: number;
}

/** Runs one bounded, non-destructive scan and persists real findings. Never throws for target problems: status is recorded. */
export async function runScan(ctx: ScanContext): Promise<void> {
  const { db, scanId } = ctx;
  const scanRow = db.prepare("SELECT * FROM scans WHERE id = ?").get(scanId) as any;
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(scanRow.project_id) as any;
  const config: ScanConfig = clampConfig(json(scanRow.config, DEFAULT_SCAN_CONFIG));
  const projectId: string = project.id;
  const environment: string = project.environment;
  const started = Date.now();
  const deadline = started + config.totalTimeoutMs;
  const limitations: string[] = [
    "Public-page inspection only: private server code, databases, internal APIs and server logs are not visible to a URL scan.",
    "Pages behind authentication were not scanned; no credentials, cookies or form values are collected.",
    "External (cross-origin) links were not checked: scope is the approved origin only.",
    "State-changing requests (POST/PUT/PATCH/DELETE) initiated by pages are blocked and not recorded as failures.",
    "Performance values are single-run lab measurements from headless Chromium without throttling.",
    "Automated accessibility checks (axe-core) cover only a subset of WCAG; passing them is not a conformance claim.",
  ];
  const skipped: ScanCoverage["pagesSkipped"] = [];
  let browser: Browser | null = null;
  let aborted = false;

  const setStatus = (status: string, extra: Record<string, unknown> = {}) => {
    const sets = ["status = ?"];
    const vals: any[] = [status];
    for (const [k, v] of Object.entries(extra)) {
      sets.push(`${k} = ?`);
      vals.push(v);
    }
    db.prepare(`UPDATE scans SET ${sets.join(", ")} WHERE id = ?`).run(...vals, scanId);
  };

  try {
    setStatus("running", { started_at: new Date().toISOString() });
    const origin = await validateTarget(project.base_url, ctx.guard);
    const scopeOrigin = origin.url.origin;
    const hostPin = new Map<string, string>([[origin.url.hostname, origin.addresses[0]!]]);

    // robots.txt for the approved origin.
    let disallow: string[] = [];
    let robots: ScanCoverage["robotsTxt"] = "not-checked";
    if (config.respectRobots) {
      try {
        const r = await guardedFetch(new URL("/robots.txt", scopeOrigin).toString(), { readBody: true, timeoutMs: 8000, guard: ctx.guard });
        if (r.status === 200 && r.body) {
          disallow = parseRobots(r.body);
          robots = "honoured";
        } else robots = "absent";
      } catch {
        robots = "unreachable";
      }
    }

    browser = await chromium.launch({
      args: [
        "--disable-dev-shm-usage",
        // Pin the approved host to the address that passed SSRF validation (DNS-rebinding defence).
        ...(origin.addresses[0] && !/^\d+\.\d+\.\d+\.\d+$/.test(origin.url.hostname) && !origin.url.hostname.includes(":") ? [`--host-resolver-rules=MAP ${origin.url.hostname} ${origin.addresses[0]}`] : []),
      ],
    });
    db.prepare("UPDATE scans SET browser_version = ? WHERE id = ?").run(`Chromium ${browser.version()}`, scanId);

    const evidenceDir = join(ctx.dataDir, "evidence", scanId);
    mkdirSync(evidenceDir, { recursive: true });

    // Network guard shared by every context: every request is validated; state-changing methods are blocked.
    const hostCache = new Map<string, Promise<boolean>>();
    let blockedStateChanging = 0;
    const blockedHosts = new Set<string>();
    const hostAllowed = (host: string, url: string) => {
      if (!hostCache.has(host)) hostCache.set(host, validateTarget(url, ctx.guard).then(() => true, () => false));
      return hostCache.get(host)!;
    };
    const newContext = async (viewport: { width: number; height: number }): Promise<BrowserContext> => {
      const context = await browser!.newContext({ viewport, userAgent: USER_AGENT, serviceWorkers: "block", acceptDownloads: false, permissions: [], javaScriptEnabled: true, ignoreHTTPSErrors: false });
      // Bundlers (esbuild/tsx) may wrap functions with __name; define it in the page so evaluated callbacks run.
      await context.addInitScript({ content: "window.__name = window.__name || function (f) { return f; };" });
      let requests = 0;
      await context.route("**/*", async (route) => {
        const req = route.request();
        const url = req.url();
        if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:")) return route.continue();
        requests += 1;
        if (requests > HARD_LIMITS.maxRequestsPerPage * 40) return route.abort("blockedbyclient");
        let u: URL;
        try {
          u = new URL(url);
        } catch {
          return route.abort("blockedbyclient");
        }
        if (STATE_CHANGING.has(req.method())) {
          blockedStateChanging += 1;
          return route.abort("blockedbyclient");
        }
        if (!(await hostAllowed(u.hostname, url))) {
          blockedHosts.add(u.hostname);
          return route.abort("blockedbyclient");
        }
        return route.continue();
      });
      return context;
    };

    // ------------------------------------------------------------------ crawl
    const queue: PageRecord[] = [{ url: normaliseUrl(origin.url.toString()), route: routeOf(origin.url.toString()), depth: 0 }];
    const seen = new Set<string>([queue[0]!.url]);
    const visited = new Map<string, { status: number | null; route: string }>();
    const discovered = new Map<string, Set<string>>(); // target url -> routes it was found on
    const imagesHandled = new Set<string>();
    const brokenDocs: { rec: PageRecord; status: number; evidence: EvidenceSpec }[] = [];
    const context = await newContext({ width: 1280, height: 800 });
    const emit = makeEmitter(ctx, projectId, environment);

    while (queue.length && visited.size < config.maxPages && Date.now() < deadline && !ctx.signal?.aborted) {
      const rec = queue.shift()!;
      if (config.respectRobots && !robotsAllows(disallow, new URL(rec.url).pathname)) {
        skipped.push({ url: scrubUrl(rec.url).url, reason: "Disallowed by robots.txt" });
        continue;
      }
      const r = await scanPage(context, rec, { ...ctx, config, emit, evidenceDir, deadline, scopeOrigin, imagesHandled, newContext, hostPin });
      visited.set(rec.url, { status: r.status, route: rec.route });
      if (r.brokenDoc) brokenDocs.push({ rec, status: r.brokenDoc.status, evidence: r.brokenDoc.evidence });
      for (const href of r.links) {
        let n: string;
        try {
          n = normaliseUrl(href);
        } catch {
          continue;
        }
        const nu = new URL(n);
        if (nu.origin !== scopeOrigin) continue;
        if (EXCLUDED_ROUTE.test(nu.pathname)) {
          if (!skipped.some((s) => s.url === scrubUrl(n).url)) skipped.push({ url: scrubUrl(n).url, reason: "Excluded: route looks state-changing (logout/delete/payment/etc.)" });
          continue;
        }
        (discovered.get(n) ?? discovered.set(n, new Set()).get(n)!).add(rec.route);
        if (!seen.has(n) && rec.depth < config.maxDepth) {
          seen.add(n);
          queue.push({ url: n, route: routeOf(n), depth: rec.depth + 1 });
        }
      }
    }
    await context.close();
    if (ctx.signal?.aborted) aborted = true;

    // Linked pages that returned an error status are broken links (with the pages that link to them).
    for (const b of brokenDocs) {
      const tu = scrubUrl(b.rec.url).url;
      emit(
        { category: "broken-link", ruleId: "broken-link", route: b.rec.route, url: tu, message: `${tu} HTTP ${b.status}`, signature: `${new URL(b.rec.url).pathname}|${b.status}`, metadata: { target: tu, status: b.status, error: null, foundOn: [...(discovered.get(b.rec.url) ?? [])] } },
        [{ ...b.evidence, title: "Linked page response (followed by the scanner)" }],
      );
    }

    // ------------------------------------------------------------ link check
    const toCheck = [...discovered.entries()].filter(([u]) => !visited.has(u)).slice(0, HARD_LIMITS.maxLinkChecks);
    let linksChecked = 0;
    for (const [target, foundOn] of toCheck) {
      if (Date.now() > deadline || ctx.signal?.aborted) break;
      if (config.respectRobots && !robotsAllows(disallow, new URL(target).pathname)) continue;
      linksChecked += 1;
      let status: number | null = null;
      let error: string | null = null;
      let headers: Record<string, string> = {};
      try {
        let r = await guardedFetch(target, { method: "HEAD", timeoutMs: Math.min(config.requestTimeoutMs, 10_000), guard: ctx.guard });
        if (r.status === 405 || r.status === 501) r = await guardedFetch(target, { method: "GET", timeoutMs: Math.min(config.requestTimeoutMs, 10_000), guard: ctx.guard, maxBytes: 16 * 1024 });
        status = r.status;
        headers = r.headers;
      } catch (e) {
        error = e instanceof BlockedTargetError ? `blocked: ${e.message}` : (e as Error).message;
      }
      if (error || (status !== null && status >= 400)) {
        const tu = scrubUrl(target).url;
        const route = routeOf(target);
        emit(
          { category: "broken-link", ruleId: "broken-link", route, url: tu, message: `${tu} ${status ?? error}`, signature: `${new URL(target).pathname}|${status ?? error}`, metadata: { target: tu, status, error, foundOn: [...foundOn] } },
          [
            { kind: "http-response", title: `HTTP check of linked URL`, method: "node:http HEAD (guarded)", url: tu, data: { requestedUrl: tu, status, error, headers: safeHeaders(headers), foundOnRoutes: [...foundOn] } },
          ],
        );
      }
    }

    const coverage: ScanCoverage = {
      pagesVisited: visited.size,
      pagesPlanned: seen.size,
      pagesSkipped: [...skipped, ...[...seen].filter((u) => !visited.has(u) && !skipped.some((s) => s.url === scrubUrl(u).url)).map((u) => ({ url: scrubUrl(u).url, reason: "Not visited: page limit, depth limit or time limit reached" }))].slice(0, 100),
      linksChecked,
      viewportsTested: config.viewports.map((v) => `${v.name} ${v.width}x${v.height}`),
      robotsTxt: robots,
      externalLinksChecked: false,
      scopeOrigin,
    };
    if (blockedStateChanging) limitations.push(`${blockedStateChanging} state-changing request(s) initiated by page scripts were blocked.`);
    if (blockedHosts.size) limitations.push(`Requests to ${blockedHosts.size} host(s) were blocked by the network guard (private/internal or unresolvable): ${[...blockedHosts].slice(0, 5).join(", ")}.`);
    if (Date.now() >= deadline) limitations.push("The total scan time limit was reached; coverage is partial.");
    if (visited.size >= config.maxPages) limitations.push(`The page limit (${config.maxPages}) was reached; further pages were not visited.`);

    processEvents(db, projectId);
    setStatus(aborted ? "stopped" : "completed", { finished_at: new Date().toISOString(), coverage: JSON.stringify(coverage), limitations: JSON.stringify(limitations) });
  } catch (e) {
    const msg = e instanceof BlockedTargetError ? `Target blocked by network policy (${e.code}): ${e.message}` : (e as Error).message;
    setStatus("failed", { finished_at: new Date().toISOString(), error: scrubText(msg, 500).text, limitations: JSON.stringify(limitations) });
  } finally {
    await browser?.close().catch(() => undefined);
  }
}

// ----------------------------------------------------------------- emitter

type EvidenceSpec = { kind: any; title: string; method: string; url?: string | null; data?: unknown; mimeType?: string; storageRef?: string | null; sha256?: string | null; redaction?: any };
type EventSpec = {
  category: Category;
  ruleId: string;
  route: string;
  url: string | null;
  message: string;
  signature: string;
  metadata: Record<string, unknown>;
  detection?: "measured" | "heuristic";
};
export type Emitter = (e: EventSpec, evidence: EvidenceSpec[], screenshot?: { ref: string; sha: string } | null) => string;

function makeEmitter(ctx: ScanContext, projectId: string, environment: string): Emitter {
  return (e, evidence, screenshot) => {
    const now = new Date().toISOString();
    const ev: Omit<DiagnosticEvent, "id"> = {
      projectId,
      scanId: ctx.scanId,
      source: "scanner",
      category: e.category,
      ruleId: e.ruleId,
      timestamp: now,
      environment,
      route: e.route,
      url: e.url,
      fingerprint: fingerprint(e.category, e.ruleId, e.signature),
      message: e.message,
      detection: e.detection ?? "measured",
      traceId: null,
      sessionId: null,
      metadata: e.metadata,
    };
    const id = insertEvent(ctx.db, ev);
    for (const s of evidence) {
      insertEvidence(ctx.db, {
        projectId,
        scanId: ctx.scanId,
        eventId: id,
        kind: s.kind,
        source: "scanner",
        method: s.method,
        capturedAt: now,
        url: s.url ?? e.url,
        title: s.title,
        mimeType: s.mimeType ?? "application/json",
        data: s.data ?? null,
        storageRef: s.storageRef ?? null,
        sha256: s.sha256 ?? (s.data !== undefined ? sha256(JSON.stringify(s.data)) : null),
        redactionState: s.redaction ?? "query-scrubbed",
      });
    }
    if (screenshot) {
      insertEvidence(ctx.db, {
        projectId,
        scanId: ctx.scanId,
        eventId: id,
        kind: "screenshot",
        source: "scanner",
        method: "playwright:page.screenshot",
        capturedAt: now,
        url: e.url,
        title: "Screenshot of the page when the scan observed this finding",
        mimeType: "image/png",
        data: null,
        storageRef: screenshot.ref,
        sha256: screenshot.sha,
        redactionState: "not-collected",
      });
    }
    return id;
  };
}

// -------------------------------------------------------------- page scan

interface PageDeps extends ScanContext {
  config: ScanConfig;
  emit: Emitter;
  evidenceDir: string;
  deadline: number;
  scopeOrigin: string;
  imagesHandled: Set<string>;
  newContext: (v: { width: number; height: number }) => Promise<BrowserContext>;
  hostPin: Map<string, string>;
}

const ASSET_TYPES = new Set(["image", "stylesheet", "script", "font", "media"]);

async function scanPage(context: BrowserContext, rec: PageRecord, d: PageDeps): Promise<{ status: number | null; links: string[]; brokenDoc?: { status: number; evidence: EvidenceSpec } | null }> {
  const { db, config, emit } = d;
  const page = await context.newPage();
  const pageUrlScrubbed = scrubUrl(rec.url).url;
  const t0 = Date.now();
  const consoleErrors: { text: string; location: string | null }[] = [];
  const pageErrors: { name: string; message: string; stackTop: string | null }[] = [];
  const failed: { method: string; url: string; resourceType: string; error: string }[] = [];
  const httpErrors: { method: string; url: string; resourceType: string; status: number; headers: Record<string, string> }[] = [];
  let mainStatus: number | null = null;
  let mainHeaders: Record<string, string> = {};
  let finalUrl = rec.url;
  let navError: string | null = null;

  page.on("console", (m) => {
    // "Failed to load resource" console lines duplicate the request-level findings below, so they are not reported twice.
    if (m.type() === "error" && !/^Failed to load resource/i.test(m.text())) {
      const loc = m.location();
      consoleErrors.push({ text: scrubText(m.text()).text, location: loc?.url ? `${scrubUrl(loc.url).url}:${loc.lineNumber}:${loc.columnNumber}` : null });
    }
  });
  page.on("pageerror", (e) => {
    pageErrors.push({ name: e.name || "Error", message: scrubText(e.message).text, stackTop: e.stack ? scrubText(e.stack.split("\n").slice(1, 3).join(" | "), 300).text : null });
  });
  page.on("requestfailed", (r: PWRequest) => {
    const err = r.failure()?.errorText ?? "unknown";
    if (/blocked_?by_?client/i.test(err)) return; // our own guard; reported in coverage, not as a finding
    if (/ERR_ABORTED/i.test(err)) return; // cancelled by the browser (often after an HTTP error already reported)
    if (isMain(r)) return;
    failed.push({ method: r.method(), url: r.url(), resourceType: r.resourceType(), error: err });
  });
  const isMain = (r: PWRequest) => r.isNavigationRequest() && r.frame() === page.mainFrame();
  page.on("response", (res) => {
    const req = res.request();
    if (isMain(req)) return;
    if (res.status() >= 400) httpErrors.push({ method: req.method(), url: res.url(), resourceType: req.resourceType(), status: res.status(), headers: res.headers() });
  });
  page.on("dialog", (dlg) => void dlg.dismiss().catch(() => undefined));

  try {
    const response = await page.goto(rec.url, { timeout: config.requestTimeoutMs, waitUntil: "load" }).catch((e: Error) => {
      navError = e.message.split("\n")[0] ?? "navigation failed";
      return null;
    });
    if (response) {
      mainStatus = response.status();
      mainHeaders = response.headers();
      finalUrl = response.url();
    }
    if (!navError) await page.waitForLoadState("networkidle", { timeout: 2500 }).catch(() => undefined);
    // Redirect off-origin or to a blocked host is surfaced as a navigation problem, not followed further.
    if (!navError && new URL(finalUrl).origin !== d.scopeOrigin) {
      navError = `Redirected outside the approved origin to ${new URL(finalUrl).origin}; not scanned.`;
    }
    const loadMs = Date.now() - t0;
    const title = navError ? null : await page.title().catch(() => null);
    db.prepare("INSERT INTO scan_pages (id, scan_id, url, route, depth, status, title, visited_at, load_ms, error) VALUES (?,?,?,?,?,?,?,?,?,?)").run(newId("pg"), d.scanId, pageUrlScrubbed, rec.route, rec.depth, mainStatus, title ? scrubText(title, 200).text : null, new Date().toISOString(), loadMs, navError);

    // Screenshot once per page (desktop viewport), evidence for every finding on the page.
    let shot: { ref: string; sha: string } | null = null;
    const takeShot = async (name: string) => {
      try {
        const buf = await page.screenshot({ type: "png", fullPage: false, timeout: 8000 });
        const file = `${newId("shot")}-${name}.png`;
        writeFileSync(join(d.evidenceDir, file), buf);
        return { ref: `evidence/${d.scanId}/${file}`, sha: sha256(buf) };
      } catch {
        return null;
      }
    };
    if (!navError) shot = await takeShot("desktop");

    const navEvidence = (extra: Record<string, unknown> = {}): EvidenceSpec => ({
      kind: "http-response",
      title: "Main document response",
      method: "playwright:page.goto response",
      url: pageUrlScrubbed,
      data: { requestedUrl: pageUrlScrubbed, finalUrl: scrubUrl(finalUrl).url, status: mainStatus, headers: safeHeaders(mainHeaders), loadMs, ...extra },
    });

    if (navError) {
      emit({ category: "availability", ruleId: "navigation-failed", route: rec.route, url: pageUrlScrubbed, message: navError, signature: `${rec.route}|${normaliseMessage(navError)}`, metadata: { error: scrubText(navError, 300).text, url: pageUrlScrubbed } }, [
        { kind: "navigation", title: "Navigation failure", method: "playwright:page.goto", url: pageUrlScrubbed, data: { requestedUrl: pageUrlScrubbed, error: scrubText(navError, 300).text, loadMs } },
      ]);
      return { status: mainStatus, links: [], brokenDoc: null };
    }
    const brokenDoc = mainStatus !== null && mainStatus >= 400 && rec.depth > 0 ? { status: mainStatus, evidence: navEvidence() } : null;
    if (mainStatus !== null && mainStatus >= 400 && rec.depth === 0) {
      emit({ category: "availability", ruleId: "page-status", route: rec.route, url: pageUrlScrubbed, message: `HTTP ${mainStatus}`, signature: `${rec.route}|${mainStatus}`, metadata: { status: mainStatus, url: pageUrlScrubbed, finalUrl: scrubUrl(finalUrl).url } }, [navEvidence()], shot);
    }

    // Console + runtime errors
    for (const c of consoleErrors) {
      // Resource-load console errors duplicate the request findings below; keep the console text as evidence but classify by message.
      emit({ category: "console-error", ruleId: "console-error", route: rec.route, url: pageUrlScrubbed, message: c.text, signature: normaliseMessage(c.text), metadata: { text: c.text, location: c.location } }, [
        { kind: "console", title: "Browser console error", method: "playwright:page.on('console')", url: pageUrlScrubbed, data: { type: "error", text: c.text, location: c.location }, redaction: "redacted" },
      ], shot);
    }
    for (const e of pageErrors) {
      emit({ category: "frontend-runtime", ruleId: "uncaught-exception", route: rec.route, url: pageUrlScrubbed, message: `${e.name}: ${e.message}`, signature: `${e.name}|${normaliseMessage(e.message)}`, metadata: { name: e.name, message: e.message, stackTop: e.stackTop, source: "scanner" } }, [
        { kind: "console", title: "Uncaught exception (pageerror)", method: "playwright:page.on('pageerror')", url: pageUrlScrubbed, data: e, redaction: "redacted" },
      ], shot);
    }

    // Failed requests
    const failedUrls = new Set<string>();
    for (const f of failed) {
      const su = scrubUrl(f.url);
      failedUrls.add(f.url);
      const asset = ASSET_TYPES.has(f.resourceType);
      emit(
        {
          category: asset ? "broken-asset" : "network-failure",
          ruleId: asset ? "asset-failed" : "request-failed",
          route: rec.route,
          url: su.url,
          message: `${f.method} ${su.url} ${f.error}`,
          signature: `${f.method}|${safePath(f.url)}|${f.error.replace(/\d+/g, "#")}`,
          metadata: { method: f.method, url: su.url, path: safePath(f.url), error: f.error, resourceType: f.resourceType },
        },
        [{ kind: "network", title: `Failed ${f.resourceType} request`, method: "playwright:page.on('requestfailed')", url: su.url, data: { method: f.method, url: su.url, resourceType: f.resourceType, failure: f.error }, redaction: su.scrubbed ? "query-scrubbed" : "none-needed" }],
        shot,
      );
    }
    for (const h of httpErrors) {
      const su = scrubUrl(h.url);
      failedUrls.add(h.url);
      const asset = ASSET_TYPES.has(h.resourceType);
      emit(
        {
          category: asset ? "broken-asset" : "network-failure",
          ruleId: asset ? "asset-failed" : "http-error",
          route: rec.route,
          url: su.url,
          message: `${h.method} ${su.url} HTTP ${h.status}`,
          signature: `${h.method}|${safePath(h.url)}|${h.status}`,
          metadata: { method: h.method, url: su.url, path: safePath(h.url), status: h.status, resourceType: h.resourceType },
        },
        [{ kind: "http-response", title: `HTTP ${h.status} for ${h.resourceType} request`, method: "playwright:page.on('response')", url: su.url, data: { method: h.method, url: su.url, resourceType: h.resourceType, status: h.status, headers: safeHeaders(h.headers) }, redaction: su.scrubbed ? "query-scrubbed" : "none-needed" }],
        shot,
      );
    }

    // Error pages are not meaningful for metadata, accessibility or performance checks.
    const isErrorPage = mainStatus !== null && mainStatus >= 400;
    // DOM: metadata, images, links
    const dom = await page.evaluate(() => {
      const abs = (h: string) => {
        try {
          return new URL(h, location.href).toString();
        } catch {
          return null;
        }
      };
      const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "";
      return {
        title: document.title.trim(),
        metaDescription: metaDesc,
        viewportMeta: !!document.querySelector('meta[name="viewport"]'),
        h1: document.querySelectorAll("h1").length,
        brokenImages: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc !== "").map((i) => i.currentSrc || i.src).slice(0, 30),
        links: [...document.querySelectorAll("a[href]")].map((a) => abs(a.getAttribute("href") || "")).filter((x): x is string => !!x && /^https?:/.test(x)).slice(0, 500),
      };
    });
    const mk = (ruleId: string, category: Category, evTitle: string, data: Record<string, unknown>) =>
      emit({ category, ruleId, route: rec.route, url: pageUrlScrubbed, message: ruleId, signature: ruleId, metadata: data }, [{ kind: "metadata", title: evTitle, method: "playwright:page.evaluate (DOM read)", url: pageUrlScrubbed, data }], shot);
    if (!isErrorPage && !dom.title) mk("title-missing", "metadata", "Document <title> is empty", { title: dom.title });
    if (!isErrorPage && !dom.metaDescription) mk("meta-description-missing", "metadata", "No meta description", { metaDescription: null });
    if (!isErrorPage && !dom.viewportMeta) mk("viewport-missing", "metadata", "No viewport meta tag", { viewportMeta: false });
    if (!isErrorPage && dom.h1 === 0) mk("h1-missing", "metadata", "No <h1> element", { h1Count: 0 });
    for (const src of dom.brokenImages) {
      if (failedUrls.has(src) || d.imagesHandled.has(`${rec.route}|${src}`)) continue; // already reported by the request findings
      d.imagesHandled.add(`${rec.route}|${src}`);
      const su = scrubUrl(src);
      emit({ category: "broken-asset", ruleId: "img-broken", route: rec.route, url: pageUrlScrubbed, message: `Broken image ${su.url}`, signature: safePath(src), metadata: { src: su.url } }, [{ kind: "layout", title: "<img> with zero natural width", method: "playwright:page.evaluate (img.naturalWidth)", url: pageUrlScrubbed, data: { src: su.url, naturalWidth: 0 } }], shot);
    }

    // Accessibility (axe-core), injected into the page
    if (!isErrorPage) try {
      await page.evaluate(AXE_SOURCE);
      const axe = (await page.evaluate(async () => {
        // @ts-expect-error axe is injected
        const r = await window.axe.run(document, { resultTypes: ["violations"] });
        return { violations: r.violations.map((v: any) => ({ id: v.id, impact: v.impact, help: v.help, description: v.description, helpUrl: v.helpUrl, tags: v.tags, nodes: v.nodes.length, targets: v.nodes.slice(0, 5).map((n: any) => n.target.join(" ")) })), version: (window as any).axe.version };
      })) as { violations: any[]; version: string };
      for (const v of axe.violations) {
        emit(
          { category: "accessibility", ruleId: "axe", route: rec.route, url: pageUrlScrubbed, message: v.help, signature: v.id, metadata: { axeRule: v.id, impact: v.impact, help: v.help, description: v.description, helpUrl: v.helpUrl, nodes: v.nodes, selectors: v.targets } },
          [{ kind: "accessibility", title: `axe-core rule ${v.id}`, method: `axe-core ${axe.version} run in page`, url: pageUrlScrubbed, data: { rule: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, tags: v.tags, nodeCount: v.nodes, selectors: v.targets, note: "Element HTML is not stored; selectors only." } }],
          shot,
        );
      }
    } catch {
      /* axe may be blocked by a strict CSP; recorded as a coverage limit below */
      db.prepare("UPDATE scans SET limitations = json_insert(limitations, '$[#]', ?) WHERE id = ?").run(`Accessibility check could not run on ${rec.route} (page security policy blocked script injection).`, d.scanId);
    }

    // Performance
    const perf = await page.evaluate(
      () =>
        new Promise<{ ttfb: number | null; dcl: number | null; load: number | null; fcp: number | null; lcp: number | null; cls: number; transfer: number }>((resolve) => {
          const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
          const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
          let lcp: number | null = null;
          let cls = 0;
          try {
            new PerformanceObserver((l) => {
              for (const e of l.getEntries()) lcp = e.startTime;
            }).observe({ type: "largest-contentful-paint", buffered: true });
            new PerformanceObserver((l) => {
              for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) cls += e.value;
            }).observe({ type: "layout-shift", buffered: true });
          } catch {
            /* unsupported */
          }
          setTimeout(() => {
            const transfer = performance.getEntriesByType("resource").reduce((s, r: any) => s + (r.transferSize || 0), nav?.transferSize ?? 0);
            resolve({ ttfb: nav ? nav.responseStart - nav.startTime : null, dcl: nav ? nav.domContentLoadedEventEnd - nav.startTime : null, load: nav ? nav.loadEventEnd - nav.startTime : null, fcp, lcp, cls, transfer });
          }, 300);
        }),
    );
    const conditions = { browser: "headless Chromium", viewport: "1280x800", network: "unthrottled from the scanner host", cpu: "unthrottled", cache: "cold (new context)", runs: 1 };
    insertEvidence(db, {
      projectId: (db.prepare("SELECT project_id p FROM scans WHERE id = ?").get(d.scanId) as any).p,
      scanId: d.scanId,
      eventId: null,
      kind: "performance",
      source: "scanner",
      method: "PerformanceNavigationTiming / PerformanceObserver (page.evaluate)",
      capturedAt: new Date().toISOString(),
      url: pageUrlScrubbed,
      title: `Performance measurements for ${rec.route}`,
      mimeType: "application/json",
      data: { ...perf, conditions },
      storageRef: null,
      sha256: sha256(JSON.stringify(perf)),
      redactionState: "none-needed",
    });
    const perfEvent = (rule: string, value: number, unit: string) => emit({ category: "performance", ruleId: rule, route: rec.route, url: pageUrlScrubbed, message: `${rule} ${value}`, signature: `${rule}|${rec.route}`, metadata: { value, unit } }, [{ kind: "performance", title: `${rule} measurement`, method: "PerformanceObserver (page.evaluate)", url: pageUrlScrubbed, data: { value, unit, ...perf, conditions }, redaction: "none-needed" }], shot);
    if (!isErrorPage && perf.lcp !== null && perf.lcp > 2500) perfEvent("lcp-slow", Math.round(perf.lcp), "ms");
    if (!isErrorPage && perf.cls > 0.1) perfEvent("cls-high", Number(perf.cls.toFixed(4)), "score");
    if (!isErrorPage && perf.ttfb !== null && perf.ttfb > 800) perfEvent("ttfb-slow", Math.round(perf.ttfb), "ms");

    // Responsive overflow across viewports
    for (const vp of config.viewports) {
      if (Date.now() > d.deadline) break;
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      const o = await page.evaluate(() => {
        const vw = window.innerWidth;
        const doc = document.documentElement;
        const scrollWidth = Math.max(doc.scrollWidth, document.body?.scrollWidth ?? 0);
        const offenders: string[] = [];
        if (scrollWidth > vw + 1) {
          for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > vw + 1) {
              const id = el.id ? `#${el.id}` : "";
              const cls = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
              const sel = `${el.tagName.toLowerCase()}${id}${cls}`;
              if (!offenders.includes(sel)) offenders.push(sel);
              if (offenders.length >= 5) break;
            }
          }
        }
        return { vw, scrollWidth, offenders };
      });
      if (o.scrollWidth > o.vw + 1) {
        const vshot = await takeShot(vp.name);
        emit(
          { category: "responsive-layout", ruleId: "horizontal-overflow", route: rec.route, url: pageUrlScrubbed, message: `overflow at ${vp.name}`, signature: `${vp.name}|${vp.width}`, metadata: { viewport: vp.name, viewportWidth: vp.width, scrollWidth: o.scrollWidth, offenders: o.offenders } },
          [{ kind: "layout", title: `Document wider than the ${vp.name} viewport`, method: "playwright:page.setViewportSize + page.evaluate (scrollWidth)", url: pageUrlScrubbed, data: { viewport: `${vp.width}x${vp.height}`, innerWidth: o.vw, scrollWidth: o.scrollWidth, offendingElements: o.offenders }, redaction: "none-needed" }],
          vshot,
        );
      }
    }
    return { status: mainStatus, links: dom.links, brokenDoc };
  } finally {
    await page.close().catch(() => undefined);
  }
}

function safePath(u: string): string {
  try {
    return new URL(u).pathname;
  } catch {
    return u.slice(0, 120);
  }
}
