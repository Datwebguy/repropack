import { randomUUID } from "node:crypto";
import type { DB } from "../db.js";
import { json } from "../db.js";
import type { DiagnosticEvent, Evidence, Issue } from "../../shared/types.js";

export const newId = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;

export function insertEvent(db: DB, e: Omit<DiagnosticEvent, "id"> & { id?: string }): string {
  const id = e.id ?? newId("evt");
  db.prepare(
    `INSERT INTO events (id, project_id, scan_id, source, category, rule_id, timestamp, environment, route, url, fingerprint, message, detection, trace_id, session_id, metadata)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(id, e.projectId, e.scanId, e.source, e.category, e.ruleId, e.timestamp, e.environment, e.route, e.url, e.fingerprint, e.message, e.detection, e.traceId, e.sessionId, JSON.stringify(e.metadata));
  return id;
}

export function insertEvidence(db: DB, e: Omit<Evidence, "id"> & { id?: string }): string {
  const id = e.id ?? newId("evd");
  db.prepare(
    `INSERT INTO evidence (id, project_id, scan_id, event_id, kind, source, method, captured_at, url, title, mime_type, data, storage_ref, sha256, redaction_state)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(id, e.projectId, e.scanId, e.eventId, e.kind, e.source, e.method, e.capturedAt, e.url, e.title, e.mimeType, e.data === null || e.data === undefined ? null : JSON.stringify(e.data), e.storageRef, e.sha256, e.redactionState);
  return id;
}

export const rowToEvent = (r: any): DiagnosticEvent => ({
  id: r.id,
  projectId: r.project_id,
  scanId: r.scan_id,
  source: r.source,
  category: r.category,
  ruleId: r.rule_id,
  timestamp: r.timestamp,
  environment: r.environment,
  route: r.route,
  url: r.url,
  fingerprint: r.fingerprint,
  message: r.message,
  detection: r.detection,
  traceId: r.trace_id,
  sessionId: r.session_id,
  metadata: json(r.metadata, {}),
});

export const rowToEvidence = (r: any): Evidence => ({
  id: r.id,
  projectId: r.project_id,
  scanId: r.scan_id,
  eventId: r.event_id,
  kind: r.kind,
  source: r.source,
  method: r.method,
  capturedAt: r.captured_at,
  url: r.url,
  title: r.title,
  mimeType: r.mime_type,
  data: r.data == null ? null : json(r.data, null),
  storageRef: r.storage_ref,
  sha256: r.sha256,
  redactionState: r.redaction_state,
});

export const rowToIssue = (r: any): Issue => ({
  id: r.id,
  shortId: r.short_id,
  projectId: r.project_id,
  fingerprint: r.fingerprint,
  title: r.title,
  category: r.category,
  ruleId: r.rule_id,
  severity: r.severity,
  severityFactors: json(r.severity_factors, []),
  confidence: r.confidence,
  confidenceFactors: json(r.confidence_factors, []),
  verification: r.verification,
  status: r.status,
  owner: r.owner,
  description: r.description,
  observedBehaviour: r.observed_behaviour,
  expectedBehaviour: r.expected_behaviour,
  affectedRoutes: json(r.affected_routes, []),
  firstSeenAt: r.first_seen_at,
  lastSeenAt: r.last_seen_at,
  eventCount: r.event_count,
  affectedUserCount: r.affected_user_count,
  affectedSessionCount: r.affected_session_count,
  reproductionSteps: json(r.reproduction_steps, []),
  missingInformation: json(r.missing_information, []),
  suggestions: json(r.suggestions, []),
  groupingReason: r.grouping_reason,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
