/**
 * SYNTHETIC TEMPLATE EXAMPLE. These values exist only because Hyper Elements
 * requires every template to declare a complete `example`. They are never
 * stored, never shown as findings and never mixed with scan data.
 */
import { APP_HOST } from "./shared.js";

export const SYNTHETIC_EXAMPLE = {
  reportId: "RP-EXAMPLE-0001",
  generatedAt: "2026-01-01 00:00 UTC",
  projectName: "Synthetic template example",
  environment: "example",
  targetKind: "test-fixture" as const,
  issueId: "RP-EX-1",
  issueUrl: `https://${APP_HOST}/issues/example`,
  title: "Synthetic example: image fails to load on the pricing page",
  severity: "medium" as const,
  status: "open" as const,
  confidence: "high" as const,
  verification: "observed" as const,
  category: "broken-asset",
  firstSeen: "2026-01-01 00:00 UTC",
  lastSeen: "2026-01-01 00:00 UTC",
  eventCount: 2,
  affectedUsers: "Not measured",
  affectedSessions: "Not measured (no frontend SDK events)",
  primaryRoute: "/pricing",
  routeCount: 2,
  summary: "This is a synthetic example record used to define the template. It is not a finding.",
};

export const SYNTHETIC_ACTIVITY = {
  activityFrom: "2026-01-01 00:00 UTC",
  activityTo: "2026-01-01 00:05 UTC",
  activityMarks: [
    { position: 0, source: "scanner" as const },
    { position: 1, source: "scanner" as const },
  ],
};

export const SYNTHETIC_EVIDENCE = {
  id: "EV-EXAMPLE-1",
  label: "Synthetic: image request failed",
  kind: "network",
  source: "scanner (example)",
  capturedAt: "2026-01-01 00:00 UTC",
  location: "/pricing",
  redaction: "query-scrubbed",
  detail: "GET /assets/hero.png returned HTTP 404 (synthetic example).",
};

export const SYNTHETIC_SECTIONS = [
  { type: "observed" as const, observed: "Synthetic example: an <img> element reports a broken image.", expected: "Not established." },
  { type: "evidence" as const, items: [SYNTHETIC_EVIDENCE] },
  {
    type: "timeline" as const,
    items: [{ at: "2026-01-01 00:00 UTC", label: "Synthetic example: request returned 404", source: "scanner (example)", basis: "observed" as const }],
  },
  { type: "reproduction" as const, state: "not-captured" as const, note: "No reproduction steps were captured for this synthetic example.", steps: [] as string[] },
  { type: "gaps" as const, items: ["Server-side logs are not connected."] },
  { type: "suggestions" as const, items: ["Suggestion (not a confirmed cause): check whether the asset path changed in the last deploy."] },
  { type: "related" as const, items: [] as { shortId: string; title: string; relation: string; reason: string }[] },
  { type: "assessment" as const, severity: ["Synthetic example."], confidence: ["Synthetic example."], grouping: "Synthetic example." },
  { type: "provenance" as const, sources: ["Synthetic template example"], limitations: ["This record is synthetic."] },
];
