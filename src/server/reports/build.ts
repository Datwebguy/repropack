import type { DB } from "../db.js";
import { json } from "../db.js";
import type { Evidence, Issue } from "../../shared/types.js";
import { rowToEvent, rowToEvidence, rowToIssue } from "../issues/store.js";
import { newId } from "../issues/store.js";
import { rowToProject } from "../projects.js";
import type { ReportEvidence, ReportViewModel } from "./viewModel.js";
import { APP_URL } from "./templates/shared.js";

const fmt = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

const SOURCE_LABEL: Record<string, string> = {
  scanner: "ReproPack scanner (Playwright)",
  "frontend-sdk": "Frontend SDK (browser session)",
  "otlp-trace": "OpenTelemetry trace",
  "otlp-log": "OpenTelemetry log",
};

function describeEvidence(e: Evidence): ReportEvidence {
  const d = (e.data ?? {}) as Record<string, any>;
  let detail = "";
  switch (e.kind) {
    case "screenshot":
      detail = `PNG screenshot stored by ReproPack (sha256 ${e.sha256?.slice(0, 16)}…).`;
      break;
    case "console":
      detail = String(d.text ?? d.message ?? JSON.stringify(d));
      break;
    case "network":
    case "http-response":
      detail = [d.method, d.url ?? d.requestedUrl, d.status ? `HTTP ${d.status}` : d.failure ?? d.error ?? "", d.resourceType ? `(${d.resourceType})` : ""].filter(Boolean).join(" ");
      break;
    case "accessibility":
      detail = `axe rule ${d.rule} (${d.impact}) on ${d.nodeCount} element(s): ${(d.selectors ?? []).slice(0, 3).join("; ")}`;
      break;
    case "performance":
      detail = d.value !== undefined ? `${d.value} ${d.unit ?? ""}. Conditions: ${JSON.stringify(d.conditions ?? {})}` : JSON.stringify(d).slice(0, 380);
      break;
    case "layout":
      detail = Object.entries(d)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
        .join("; ");
      break;
    default:
      detail = JSON.stringify(d).slice(0, 400);
  }
  return {
    id: e.id,
    label: e.title,
    kind: e.kind,
    source: `${SOURCE_LABEL[e.source] ?? e.source}; method: ${e.method}`,
    capturedAt: fmt(e.capturedAt),
    location: e.url ?? "Not recorded",
    redaction: e.redactionState,
    detail: detail || "No detail recorded.",
  };
}

/** Builds the canonical report record for an issue from stored rows only. */
export function buildReportViewModel(db: DB, issueId: string, now = new Date()): ReportViewModel {
  const row = db.prepare("SELECT * FROM issues WHERE id = ?").get(issueId);
  if (!row) throw new Error("Issue not found.");
  const issue: Issue = rowToIssue(row);
  const project = rowToProject(db.prepare("SELECT * FROM projects WHERE id = ?").get(issue.projectId));
  const events = db.prepare("SELECT * FROM events WHERE issue_id = ? ORDER BY timestamp").all(issueId).map(rowToEvent);
  const evRows = db
    .prepare("SELECT * FROM evidence WHERE event_id IN (SELECT id FROM events WHERE issue_id = ?) ORDER BY captured_at, kind")
    .all(issueId)
    .map(rowToEvidence);
  // Deduplicate the page screenshot referenced by many events: keep the first reference per file.
  const seenShot = new Set<string>();
  const evidence = evRows.filter((e) => {
    if (e.kind !== "screenshot" || !e.storageRef) return true;
    if (seenShot.has(e.storageRef)) return false;
    seenShot.add(e.storageRef);
    return true;
  });
  const links = db
    .prepare("SELECT l.relation, l.reason, i.short_id, i.title FROM issue_links l JOIN issues i ON i.id = l.related_issue_id WHERE l.issue_id = ?")
    .all(issueId) as { relation: string; reason: string; short_id: string; title: string }[];
  const scanIds = [...new Set(events.map((e) => e.scanId).filter((x): x is string => !!x))];
  const scans = scanIds.map((id) => db.prepare("SELECT id, started_at, finished_at, scanner_version, browser_version FROM scans WHERE id = ?").get(id) as any).filter(Boolean);
  const sources = [
    ...scans.map((s) => `Scan ${s.id} (${s.scanner_version}, ${s.browser_version ?? "browser unknown"}), started ${s.started_at ? fmt(s.started_at) : "n/a"}`),
    ...[...new Set(events.filter((e) => e.source !== "scanner").map((e) => SOURCE_LABEL[e.source] ?? e.source))].map((s) => `Telemetry source: ${s}`),
  ];
  const limitations = scans.length
    ? [...new Set(scans.flatMap((s) => json<string[]>((db.prepare("SELECT limitations FROM scans WHERE id = ?").get(s.id) as any).limitations, [])))]
    : ["Reported by telemetry only; no scan limitations apply."];

  const timeline = events.slice(0, 40).map((e) => ({
    at: fmt(e.timestamp),
    label: `${e.ruleId} on ${e.route}`,
    source: SOURCE_LABEL[e.source] ?? e.source,
    basis: "observed" as const,
  }));

  const times = events.map((e) => Date.parse(e.timestamp));
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const activity = {
    from: fmt(new Date(t0).toISOString()),
    to: fmt(new Date(t1).toISOString()),
    marks: events.slice(0, 200).map((e) => ({ position: t1 === t0 ? 0.5 : (Date.parse(e.timestamp) - t0) / (t1 - t0), source: e.source })),
    bySource: (["scanner", "frontend-sdk", "otlp-trace", "otlp-log"] as const).map((source) => ({ source, count: events.filter((e) => e.source === source).length })).filter((x) => x.count > 0),
  };

  const reproduction =
    issue.reproductionSteps.length > 0
      ? { state: "captured" as const, note: "Steps are derived from what the scanner actually did (navigation and inspection); they are not user-reported.", steps: issue.reproductionSteps }
      : { state: "not-captured" as const, note: "No reproduction steps were captured. Reproduction needs the user actions that preceded the event, which are not collected.", steps: [] };

  return {
    schemaVersion: 1,
    reportId: `RP-${issue.shortId.replace(/^RP-/, "")}-${now.toISOString().slice(0, 10).replace(/-/g, "")}${now.toISOString().slice(11, 16).replace(":", "")}`.toUpperCase(),
    generatedAt: fmt(now.toISOString()),
    generatedAtIso: now.toISOString(),
    appUrl: APP_URL,
    issueUrl: `${APP_URL}/issues/${issue.id}`,
    project: { id: project.id, name: project.name, baseUrl: project.baseUrl, environment: project.environment, targetKind: project.targetKind },
    issue: {
      id: issue.id,
      shortId: issue.shortId,
      title: issue.title,
      category: issue.category,
      severity: issue.severity,
      status: issue.status,
      confidence: issue.confidence,
      verification: issue.verification,
      firstSeenAt: fmt(issue.firstSeenAt),
      lastSeenAt: fmt(issue.lastSeenAt),
      eventCount: issue.eventCount,
      affectedUsers: issue.affectedUserCount === null ? "Not measured" : String(issue.affectedUserCount),
      affectedSessions: issue.affectedSessionCount === null ? "Not measured (no frontend SDK events)" : `${issue.affectedSessionCount} anonymous SDK session(s)`,
      groupingReason: issue.groupingReason,
    },
    summary: issue.description,
    observed: issue.observedBehaviour,
    expected: issue.expectedBehaviour ?? "Not established.",
    affectedRoutes: issue.affectedRoutes,
    severityFactors: issue.severityFactors.map((f) => f.effect),
    confidenceFactors: issue.confidenceFactors,
    evidence: evidence.map(describeEvidence),
    timeline,
    activity,
    reproduction,
    missingInformation: issue.missingInformation,
    suggestions: issue.suggestions,
    related: links.map((l) => ({ shortId: l.short_id, title: l.title, relation: l.relation, reason: l.reason })),
    sources,
    limitations,
  };
}

export function saveReport(db: DB, vm: ReportViewModel, checks: unknown): string {
  const id = newId("rpt");
  db.prepare("INSERT INTO reports (id, issue_id, project_id, generated_at, view_model, checks) VALUES (?,?,?,?,?,?)").run(id, vm.issue.id, vm.project.id, vm.generatedAtIso, JSON.stringify(vm), JSON.stringify(checks));
  return id;
}
