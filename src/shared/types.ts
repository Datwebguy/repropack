/**
 * Canonical domain types shared by the server, the web client and the report
 * view model. Nothing here is sample data.
 */

export const SEVERITIES = ["critical", "high", "medium", "low", "info"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const STATUSES = ["open", "investigating", "resolved", "ignored"] as const;
export type IssueStatus = (typeof STATUSES)[number];

export const CONFIDENCES = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCES)[number];

/** How a statement in the product is known. Never present an inference as an observation. */
export const BASES = ["observed", "correlated", "inferred", "suggested", "unknown", "unavailable", "unverified"] as const;
export type Basis = (typeof BASES)[number];

export const CATEGORIES = [
  "availability",
  "broken-link",
  "broken-asset",
  "console-error",
  "network-failure",
  "accessibility",
  "responsive-layout",
  "performance",
  "metadata",
  "frontend-runtime",
  "backend-error",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type EventSource = "scanner" | "frontend-sdk" | "otlp-trace" | "otlp-log";

export type EvidenceKind =
  | "screenshot"
  | "console"
  | "network"
  | "http-response"
  | "accessibility"
  | "performance"
  | "layout"
  | "metadata"
  | "navigation"
  | "sdk-event"
  | "otlp-span"
  | "otlp-log";

export type RedactionState = "none-needed" | "query-scrubbed" | "redacted" | "not-collected";

export interface ScanConfig {
  maxPages: number;
  maxDepth: number;
  requestTimeoutMs: number;
  totalTimeoutMs: number;
  viewports: { name: string; width: number; height: number }[];
  respectRobots: boolean;
}

export interface Project {
  id: string;
  name: string;
  baseUrl: string;
  environment: string;
  createdAt: string;
  authorisationConfirmedAt: string;
  authorisationConfirmedBy: string;
  scanConfig: ScanConfig;
  ingestKeyPrefix: string;
  /** Marks a project whose target is a deliberately-broken test site, not a real application. */
  targetKind: "real" | "test-fixture";
}

export type ScanStatus = "queued" | "running" | "completed" | "failed" | "stopped";

export interface ScanCoverage {
  pagesVisited: number;
  pagesPlanned: number;
  pagesSkipped: { url: string; reason: string }[];
  linksChecked: number;
  viewportsTested: string[];
  robotsTxt: "honoured" | "absent" | "not-checked" | "unreachable";
  externalLinksChecked: false;
  scopeOrigin: string;
}

export interface Scan {
  id: string;
  projectId: string;
  status: ScanStatus;
  startedAt: string | null;
  finishedAt: string | null;
  requestedBy: string;
  config: ScanConfig;
  coverage: ScanCoverage | null;
  limitations: string[];
  error: string | null;
  scannerVersion: string;
  browserVersion: string | null;
}

export interface Evidence {
  id: string;
  projectId: string;
  scanId: string | null;
  eventId: string | null;
  kind: EvidenceKind;
  source: EventSource;
  /** How it was collected, e.g. "playwright:page.on('console')". */
  method: string;
  capturedAt: string;
  url: string | null;
  title: string;
  mimeType: string;
  /** Inline JSON for structured evidence; null when a file is referenced. */
  data: unknown;
  storageRef: string | null;
  sha256: string | null;
  redactionState: RedactionState;
}

export interface DiagnosticEvent {
  id: string;
  projectId: string;
  scanId: string | null;
  source: EventSource;
  category: Category;
  ruleId: string;
  timestamp: string;
  environment: string;
  route: string;
  url: string | null;
  fingerprint: string;
  message: string;
  /** "measured": a direct measurement; "heuristic": a rule-of-thumb detection. */
  detection: "measured" | "heuristic";
  traceId: string | null;
  sessionId: string | null;
  metadata: Record<string, unknown>;
}

export interface SeverityFactor {
  rule: string;
  effect: string;
}

export interface IssueLink {
  issueId: string;
  relatedIssueId: string;
  relation: "correlated";
  reason: string;
}

export interface Issue {
  id: string;
  shortId: string;
  projectId: string;
  fingerprint: string;
  title: string;
  category: Category;
  ruleId: string;
  severity: Severity;
  severityFactors: SeverityFactor[];
  confidence: Confidence;
  confidenceFactors: string[];
  verification: Basis;
  status: IssueStatus;
  owner: string | null;
  description: string;
  observedBehaviour: string;
  expectedBehaviour: string | null;
  affectedRoutes: string[];
  firstSeenAt: string;
  lastSeenAt: string;
  eventCount: number;
  /** Measured only from user-level telemetry. Null otherwise; never inferred from event count. */
  affectedUserCount: number | null;
  /** Distinct anonymous SDK sessions. Null when no SDK events back the issue. */
  affectedSessionCount: number | null;
  reproductionSteps: string[];
  missingInformation: string[];
  suggestions: string[];
  groupingReason: string;
  createdAt: string;
  updatedAt: string;
}
