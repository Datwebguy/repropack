import type { Basis, Confidence, IssueStatus, Severity } from "../../shared/types.js";

/**
 * The one canonical report record. Every Hyper Elements template (Email, Page,
 * Document, Canvas) is fed from this view model, which is derived
 * deterministically from stored issue, event and evidence rows. Unknown values
 * are carried as explicit text ("Not measured", "Not collected"), never as
 * invented values.
 */
export interface ReportViewModel {
  schemaVersion: 1;
  reportId: string;
  generatedAt: string;
  generatedAtIso: string;
  appUrl: string;
  issueUrl: string;
  project: { id: string; name: string; baseUrl: string; environment: string; targetKind: "real" | "test-fixture" };
  issue: {
    id: string;
    shortId: string;
    title: string;
    category: string;
    severity: Severity;
    status: IssueStatus;
    confidence: Confidence;
    verification: Basis;
    firstSeenAt: string;
    lastSeenAt: string;
    eventCount: number;
    affectedUsers: string;
    affectedSessions: string;
    groupingReason: string;
  };
  summary: string;
  observed: string;
  expected: string;
  affectedRoutes: string[];
  severityFactors: string[];
  confidenceFactors: string[];
  evidence: ReportEvidence[];
  timeline: { at: string; label: string; source: string; basis: Basis }[];
  reproduction: { state: "captured" | "not-captured"; note: string; steps: string[] };
  missingInformation: string[];
  suggestions: string[];
  related: { shortId: string; title: string; relation: string; reason: string }[];
  sources: string[];
  limitations: string[];
}

export interface ReportEvidence {
  id: string;
  label: string;
  kind: string;
  source: string;
  capturedAt: string;
  location: string;
  redaction: string;
  detail: string;
}
