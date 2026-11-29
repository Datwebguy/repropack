import type { DB } from "../db.js";
import type { Confidence, DiagnosticEvent, Severity, SeverityFactor } from "../../shared/types.js";
import { describeRule, raise } from "./rules.js";
import { newId, rowToEvent } from "./store.js";

/**
 * Issue intelligence. Deterministic and explainable:
 *  - events are grouped by an exact fingerprint (never by text similarity);
 *  - severity follows documented rules; confidence is computed separately;
 *  - correlation links issues by shared trace id or by path + time window, and
 *    is labelled "correlated", never "caused by".
 * Source events are never rewritten or discarded.
 */

const ENTRY_ROUTES = new Set(["/", ""]);

export interface Assessment {
  severity: Severity;
  severityFactors: SeverityFactor[];
  confidence: Confidence;
  confidenceFactors: string[];
}

export function assess(events: DiagnosticEvent[], hasEvidence: boolean): Assessment {
  const first = events[0]!;
  const d = describeRule(first.ruleId, worstMeta(events), first.message);
  const factors: SeverityFactor[] = [{ rule: "base", effect: `${d.baseSeverity}: ${d.baseReason}` }];
  let severity: Severity = d.baseSeverity;
  const routes = new Set(events.map((e) => e.route));
  const sessions = new Set(events.map((e) => e.sessionId).filter(Boolean));

  const onEntry = [...routes].some((r) => ENTRY_ROUTES.has(r));
  if (d.category === "availability" && onEntry && ["page-status", "navigation-failed"].includes(first.ruleId) && (Number(first.metadata.status) >= 500 || first.ruleId === "navigation-failed")) {
    severity = "critical";
    factors.push({ rule: "entry-route-unavailable", effect: "critical: the site's entry route is unavailable." });
  } else {
    if (routes.size >= 3 && severity !== "info") {
      const next = raise(severity);
      if (next !== severity) factors.push({ rule: "scope", effect: `raised to ${next}: observed on ${routes.size} routes (>= 3).` });
      severity = next;
    }
    if (sessions.size >= 5) {
      const next = raise(severity);
      if (next !== severity) factors.push({ rule: "frequency-sessions", effect: `raised to ${next}: reported by ${sessions.size} distinct SDK sessions (>= 5).` });
      severity = next;
    }
  }

  const cf: string[] = [];
  let confidence: Confidence = "high";
  const allMeasured = events.every((e) => e.detection === "measured");
  if (!allMeasured) {
    confidence = "medium";
    cf.push("Some events come from heuristic detection.");
  } else cf.push("Directly measured or reported by instrumentation; not a heuristic.");
  const telemetry = events.every((e) => e.source !== "scanner");
  if (telemetry && events.length < 2) {
    confidence = "medium";
    cf.push("Single telemetry event; not yet repeated.");
  }
  if (d.category === "performance") {
    confidence = "medium";
    cf.push("Single-run lab measurement; performance varies between runs.");
  }
  if (d.category === "accessibility") cf.push("Automated rule result; automated checks do not prove full accessibility.");
  if (!hasEvidence) {
    confidence = "low";
    cf.push("No evidence artefact is attached.");
  } else cf.push("At least one evidence item is attached.");
  return { severity, severityFactors: factors, confidence, confidenceFactors: cf };
}

/** Rule metadata from the most severe-looking event (e.g. the slowest measurement). */
function worstMeta(events: DiagnosticEvent[]): Record<string, any> {
  const numeric = events.filter((e) => typeof e.metadata.value === "number");
  if (numeric.length) return numeric.sort((a, b) => Number(b.metadata.value) - Number(a.metadata.value))[0]!.metadata;
  const first = events[0]!;
  if (first.ruleId === "broken-link") {
    const foundOn = [...new Set(events.flatMap((e) => (e.metadata.foundOn as string[]) ?? []))];
    return { ...first.metadata, foundOn };
  }
  return first.metadata;
}

export function processEvents(db: DB, projectId: string, now = new Date().toISOString()): { created: number; updated: number } {
  const pending = db.prepare("SELECT * FROM events WHERE project_id = ? AND issue_id IS NULL ORDER BY timestamp").all(projectId).map(rowToEvent);
  const byFp = new Map<string, DiagnosticEvent[]>();
  for (const e of pending) byFp.set(e.fingerprint, [...(byFp.get(e.fingerprint) ?? []), e]);
  let created = 0;
  let updated = 0;
  const hasOtlp = !!db.prepare("SELECT 1 FROM events WHERE project_id = ? AND source IN ('otlp-trace','otlp-log') LIMIT 1").get(projectId);

  for (const [fp, evs] of byFp) {
    const alias = db.prepare("SELECT issue_id FROM fingerprint_aliases WHERE project_id = ? AND fingerprint = ?").get(projectId, fp) as { issue_id: string } | undefined;
    let issue = (alias ? db.prepare("SELECT id, status FROM issues WHERE id = ?").get(alias.issue_id) : db.prepare("SELECT id, status FROM issues WHERE project_id = ? AND fingerprint = ?").get(projectId, fp)) as { id: string; status: string } | undefined;
    let isNew = false;
    if (!issue) {
      const id = newId("iss");
      const n = (db.prepare("SELECT COUNT(*) c FROM issues WHERE project_id = ?").get(projectId) as { c: number }).c + 1;
      const first = evs[0]!;
      const d = describeRule(first.ruleId, first.metadata, first.message);
      db.prepare(
        `INSERT INTO issues (id, short_id, project_id, fingerprint, title, category, rule_id, severity, severity_factors, confidence, confidence_factors, verification, status, description, observed_behaviour, expected_behaviour, affected_routes, first_seen_at, last_seen_at, event_count, reproduction_steps, missing_information, suggestions, grouping_reason, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?, 'low','[]','low','[]','observed','open','','','',?, ?,?,0,'[]','[]','[]','',?,?)`,
      ).run(id, `RP-${n}`, projectId, fp, d.title, d.category, first.ruleId, "[]", first.timestamp, first.timestamp, now, now);
      issue = { id, status: "open" };
      isNew = true;
      created += 1;
    } else updated += 1;
    const upd = db.prepare("UPDATE events SET issue_id = ? WHERE id = ?");
    for (const e of evs) upd.run(issue.id, e.id);
    recomputeIssue(db, issue.id, hasOtlp, now);
    if (!isNew && issue.status === "resolved") {
      db.prepare("UPDATE issues SET status = 'open', updated_at = ? WHERE id = ?").run(now, issue.id);
      audit(db, "system", "issue.reopened", issue.id, "New matching events arrived after the issue was resolved.");
    }
  }
  correlate(db, projectId);
  return { created, updated };
}

export function audit(db: DB, actor: string, action: string, subject: string | null, detail: string | null) {
  db.prepare("INSERT INTO audit_log (at, actor, action, subject, detail) VALUES (?,?,?,?,?)").run(new Date().toISOString(), actor, action, subject, detail);
}

/** Recomputes every derived field of an issue from its events and evidence. User-set fields (status, owner) are preserved. */
export function recomputeIssue(db: DB, issueId: string, hasOtlp: boolean, now = new Date().toISOString()) {
  const events = db.prepare("SELECT * FROM events WHERE issue_id = ? ORDER BY timestamp").all(issueId).map(rowToEvent);
  if (events.length === 0) return;
  const first = events[0]!;
  const evCount = (db.prepare("SELECT COUNT(*) c FROM evidence WHERE event_id IN (SELECT id FROM events WHERE issue_id = ?)").get(issueId) as { c: number }).c;
  const kinds = new Set((db.prepare("SELECT DISTINCT kind FROM evidence WHERE event_id IN (SELECT id FROM events WHERE issue_id = ?)").all(issueId) as { kind: string }[]).map((r) => r.kind));
  const meta = worstMeta(events);
  const d = describeRule(first.ruleId, meta, first.message);
  const a = assess(events, evCount > 0);
  const routes = [...new Set(events.map((e) => e.route))].slice(0, 100);
  const sdk = events.filter((e) => e.source === "frontend-sdk");
  const sessions = new Set(sdk.map((e) => e.sessionId).filter(Boolean));
  const sources = [...new Set(events.map((e) => e.source))];
  const scanIds = [...new Set(events.map((e) => e.scanId).filter(Boolean))];

  const missing: string[] = [];
  if (!hasOtlp) missing.push("Backend telemetry (OpenTelemetry traces/logs) is not connected, so server-side behaviour is unknown.");
  if (sdk.length === 0) missing.push("Affected user count is not measured: no frontend SDK events back this issue.");
  else missing.push("Affected user count is not measured: the SDK reports anonymous sessions, not users.");
  if (!kinds.has("screenshot")) missing.push("No screenshot is attached.");
  if (!d.reproducibleByNavigation) missing.push("User actions leading to this event are not collected, so reproduction steps are unknown.");
  if (d.expected === null) missing.push("Expected behaviour was not supplied or established.");

  let steps: string[] = [];
  if (d.reproducibleByNavigation && sources.includes("scanner")) {
    const sc = events.find((e) => e.source === "scanner")!;
    steps = [`Open ${sc.url ? stripQuery(sc.url) : sc.route} in a desktop browser (the scanner used headless Chromium).`, "Wait for the page's load event to complete.", stepFor(first.ruleId, meta)].filter(Boolean);
    if (routes.length > 1) steps.push(`Repeat for other affected routes (${routes.length} recorded).`);
  }

  const reason = `Grouped by an identical fingerprint (${first.fingerprint.slice(0, 8)}): rule "${first.ruleId}", signature derived from the normalised ${first.category} details. ${events.length} event(s) across ${routes.length} route(s) from ${sources.join(", ")}. Similar-looking text alone never groups events.`;

  db.prepare(
    `UPDATE issues SET title=?, category=?, rule_id=?, severity=?, severity_factors=?, confidence=?, confidence_factors=?, verification=?, description=?, observed_behaviour=?, expected_behaviour=?,
       affected_routes=?, first_seen_at=?, last_seen_at=?, event_count=?, affected_user_count=NULL, affected_session_count=?, reproduction_steps=?, missing_information=?, suggestions=?, grouping_reason=?, updated_at=? WHERE id=?`,
  ).run(
    d.title,
    d.category,
    first.ruleId,
    a.severity,
    JSON.stringify(a.severityFactors),
    a.confidence,
    JSON.stringify(a.confidenceFactors),
    "observed",
    d.observed,
    d.observed,
    d.expected,
    JSON.stringify(routes),
    events[0]!.timestamp,
    events[events.length - 1]!.timestamp,
    events.length,
    sdk.length ? sessions.size : null,
    JSON.stringify(steps),
    JSON.stringify(missing),
    JSON.stringify(d.suggestions.map((s) => `Suggestion (not a confirmed cause): ${s}`)),
    reason,
    now,
    issueId,
  );
  void scanIds;
}

const stripQuery = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.origin}${x.pathname}`;
  } catch {
    return u;
  }
};

function stepFor(rule: string, m: Record<string, any>): string {
  switch (rule) {
    case "console-error":
    case "uncaught-exception":
      return "Open the browser developer console and look for the error message recorded in the evidence.";
    case "asset-failed":
    case "http-error":
    case "request-failed":
      return "Open the browser developer tools Network tab and look for the failing request listed in the evidence.";
    case "axe":
      return `Run the axe rule "${m.axeRule}" (for example with the axe DevTools extension) on the page.`;
    case "horizontal-overflow":
      return `Set the browser viewport to ${m.viewportWidth}px wide and scroll horizontally.`;
    case "lcp-slow":
    case "cls-high":
    case "ttfb-slow":
      return "Run a Lighthouse or Performance panel recording on the page; expect variation between runs.";
    case "broken-link":
      return `Follow the link to ${m.target}.`;
    default:
      return "";
  }
}

/**
 * Correlation: link issues that share a trace id, or that concern the same URL path
 * within a 120 s window across different sources. A link means "may be related";
 * it does not assert causation.
 */
export function correlate(db: DB, projectId: string) {
  const ins = db.prepare("INSERT OR IGNORE INTO issue_links (issue_id, related_issue_id, relation, reason) VALUES (?,?,?,?)");
  const link = (a: string, b: string, reason: string) => {
    if (a === b) return;
    ins.run(a, b, "correlated", reason);
    ins.run(b, a, "correlated", reason);
  };
  const events = db.prepare("SELECT * FROM events WHERE project_id = ? AND issue_id IS NOT NULL").all(projectId).map(rowToEvent);

  const byTrace = new Map<string, DiagnosticEvent[]>();
  for (const e of events) if (e.traceId) byTrace.set(e.traceId, [...(byTrace.get(e.traceId) ?? []), e]);
  const issueOf = new Map<string, string>(db.prepare("SELECT id, issue_id FROM events WHERE project_id = ? AND issue_id IS NOT NULL").all(projectId).map((r: any) => [r.id, r.issue_id]));
  for (const [trace, evs] of byTrace) {
    const ids = [...new Set(evs.map((e) => issueOf.get(e.id)!))];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) link(ids[i]!, ids[j]!, `Events share trace id ${trace.slice(0, 12)}… (correlated, not proven causal).`);
  }

  const pathOf = (e: DiagnosticEvent): string | null => {
    const u = (e.metadata.url ?? e.metadata.path ?? e.url) as string | undefined;
    if (!u) return null;
    try {
      return new URL(u, "http://x").pathname;
    } catch {
      return null;
    }
  };
  const net = events.filter((e) => ["http-error", "request-failed", "sdk-failed-request", "backend-error-span", "backend-error-log"].includes(e.ruleId));
  for (let i = 0; i < net.length; i++) {
    for (let j = i + 1; j < net.length; j++) {
      const a = net[i]!;
      const b = net[j]!;
      if (a.source === b.source) continue;
      const pa = pathOf(a);
      const pb = pathOf(b);
      if (!pa || pa !== pb) continue;
      const dt = Math.abs(Date.parse(a.timestamp) - Date.parse(b.timestamp));
      if (dt <= 120_000) link(issueOf.get(a.id)!, issueOf.get(b.id)!, `Same URL path ${pa} within ${Math.round(dt / 1000)} s across different sources (${a.source} / ${b.source}). Correlated by path and time only; not proven causal.`);
    }
  }
}

/** Merge issue `fromId` into `intoId`: events move, the old fingerprint becomes an alias so later events join too. */
export function mergeIssues(db: DB, intoId: string, fromId: string, actor: string) {
  const into = db.prepare("SELECT project_id FROM issues WHERE id = ?").get(intoId) as { project_id: string } | undefined;
  const from = db.prepare("SELECT project_id, fingerprint FROM issues WHERE id = ?").get(fromId) as { project_id: string; fingerprint: string } | undefined;
  if (!into || !from || into.project_id !== from.project_id || intoId === fromId) throw new Error("Issues must be distinct and in the same project.");
  db.prepare("UPDATE events SET issue_id = ?, grouping_reason = 'Merged manually by a user.' WHERE issue_id = ?").run(intoId, fromId);
  db.prepare("INSERT OR REPLACE INTO fingerprint_aliases (project_id, fingerprint, issue_id) VALUES (?,?,?)").run(into.project_id, from.fingerprint, intoId);
  db.prepare("UPDATE fingerprint_aliases SET issue_id = ? WHERE issue_id = ?").run(intoId, fromId);
  db.prepare("DELETE FROM issues WHERE id = ?").run(fromId);
  const hasOtlp = !!db.prepare("SELECT 1 FROM events WHERE project_id = ? AND source IN ('otlp-trace','otlp-log') LIMIT 1").get(into.project_id);
  recomputeIssue(db, intoId, hasOtlp);
  audit(db, actor, "issue.merge", intoId, `Merged ${fromId} into ${intoId}.`);
}

/** Split events out of an issue into a new issue with a manual fingerprint. Source events are preserved. */
export function splitIssue(db: DB, issueId: string, eventIds: string[], actor: string): string {
  const issue = db.prepare("SELECT project_id FROM issues WHERE id = ?").get(issueId) as { project_id: string } | undefined;
  if (!issue) throw new Error("Issue not found.");
  const owned = eventIds.filter((id) => db.prepare("SELECT 1 FROM events WHERE id = ? AND issue_id = ?").get(id, issueId));
  const total = (db.prepare("SELECT COUNT(*) c FROM events WHERE issue_id = ?").get(issueId) as { c: number }).c;
  if (owned.length === 0 || owned.length >= total) throw new Error("Select at least one event and leave at least one in the original issue.");
  const newIssue = newId("iss");
  const n = (db.prepare("SELECT COUNT(*) c FROM issues WHERE project_id = ?").get(issue.project_id) as { c: number }).c + 1;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO issues (id, short_id, project_id, fingerprint, title, category, rule_id, severity, severity_factors, confidence, confidence_factors, verification, status, description, observed_behaviour, expected_behaviour, affected_routes, first_seen_at, last_seen_at, event_count, reproduction_steps, missing_information, suggestions, grouping_reason, created_at, updated_at)
     VALUES (?,?,?,?, '', 'console-error','x','low','[]','low','[]','observed','open','','','','[]',?,?,0,'[]','[]','[]','',?,?)`,
  ).run(newIssue, `RP-${n}`, issue.project_id, `manual:${newIssue}`, now, now, now, now);
  for (const id of owned) db.prepare("UPDATE events SET issue_id = ?, grouping_reason = 'Split manually by a user.' WHERE id = ?").run(newIssue, id);
  const hasOtlp = !!db.prepare("SELECT 1 FROM events WHERE project_id = ? AND source IN ('otlp-trace','otlp-log') LIMIT 1").get(issue.project_id);
  recomputeIssue(db, newIssue, hasOtlp);
  recomputeIssue(db, issueId, hasOtlp);
  audit(db, actor, "issue.split", issueId, `Split ${owned.length} event(s) into ${newIssue}.`);
  return newIssue;
}
