/**
 * SYNTHETIC FIXTURES for automated tests and template stress-testing only.
 * Nothing here is stored in the database, shown as a finding or presented as a
 * real observation. Every record is labelled "synthetic".
 */
import type { ReportViewModel, ReportEvidence } from "../src/server/reports/viewModel.js";
import { APP_URL } from "../src/server/reports/templates/shared.js";

export function syntheticViewModel(over: Partial<{ evidenceCount: number; titleLength: "short" | "long"; reproduction: boolean; routes: number; related: number }> = {}): ReportViewModel {
  const evidenceCount = over.evidenceCount ?? 3;
  const evidence: ReportEvidence[] = Array.from({ length: evidenceCount }, (_, i) => ({
    id: `EV-SYNTH-${i + 1}`,
    label: `Synthetic evidence ${i + 1}: console error captured while loading the page`,
    kind: i % 3 === 0 ? "console" : i % 3 === 1 ? "network" : "screenshot",
    source: "synthetic fixture (not a real scan)",
    capturedAt: "2026-01-01 10:00 UTC",
    location: `/synthetic/route-${i + 1}?token=[redacted]`,
    redaction: "query-scrubbed",
    detail: `Synthetic detail ${i + 1}. TypeError: Cannot read properties of undefined (reading 'items') at synthetic.js:${10 + i}:5. ${"Padding text to test wrapping. ".repeat(3)}`,
  }));
  const title =
    over.titleLength === "long"
      ? "Synthetic: a deliberately very long issue title that keeps going to test wrapping, fitted text and clamping across every report format without overflowing the card or the page"
      : "Synthetic: console error on the pricing route";
  const routes = Array.from({ length: over.routes ?? 2 }, (_, i) => `/synthetic/route-${i + 1}`);
  return {
    schemaVersion: 1,
    reportId: "RP-SYNTH-0001",
    generatedAt: "2026-01-01 12:00 UTC",
    generatedAtIso: "2026-01-01T12:00:00.000Z",
    appUrl: APP_URL,
    issueUrl: `${APP_URL}/issues/synthetic`,
    project: { id: "synthetic", name: "Synthetic fixture project", baseUrl: "https://synthetic.invalid", environment: "test", targetKind: "test-fixture" },
    issue: {
      id: "synthetic-issue",
      shortId: "RP-SYN-1",
      title,
      category: "console-error",
      severity: "high",
      status: "open",
      confidence: "medium",
      verification: "observed",
      firstSeenAt: "2026-01-01 09:00 UTC",
      lastSeenAt: "2026-01-01 10:00 UTC",
      eventCount: evidenceCount,
      affectedUsers: "Not measured",
      affectedSessions: "Not measured (no frontend SDK events)",
      groupingReason: "Synthetic: identical fingerprint across routes.",
    },
    summary: "Synthetic summary used to test layouts. This is not a real finding.",
    observed: "Synthetic observed behaviour.",
    expected: "Not established.",
    affectedRoutes: routes,
    severityFactors: ["Synthetic factor: console error on an entry route."],
    confidenceFactors: ["Synthetic factor: single measurement."],
    evidence,
    timeline: evidence.slice(0, 6).map((e, i) => ({ at: `2026-01-01 10:0${i} UTC`, label: `Synthetic event ${i + 1}`, source: "synthetic fixture", basis: "observed" as const })),
    activity: {
      from: "2026-01-01 09:00 UTC",
      to: "2026-01-01 10:00 UTC",
      marks: evidence.map((_, i) => ({ position: evidenceCount > 1 ? i / (evidenceCount - 1) : 0.5, source: (i % 4 === 3 ? "otlp-trace" : i % 3 === 2 ? "frontend-sdk" : "scanner") as "scanner" | "frontend-sdk" | "otlp-trace" })),
      bySource: [],
    },
    reproduction:
      over.reproduction === false
        ? { state: "not-captured", note: "No reproduction steps were captured.", steps: [] }
        : { state: "captured", note: "Steps below are derived from the scanner's recorded navigation.", steps: ["Open /synthetic/route-1.", "Wait for the page load event.", "Open the browser console."] },
    missingInformation: ["Backend telemetry is not connected.", "No screenshot was captured."],
    suggestions: ["Suggestion (not a confirmed cause): inspect the failing synthetic script."],
    related: Array.from({ length: over.related ?? 1 }, (_, i) => ({ shortId: `RP-SYN-${i + 2}`, title: `Synthetic related issue ${i + 1}`, relation: "correlated", reason: "Synthetic: same route within 60 s." })),
    sources: ["Synthetic fixture (tests only)"],
    limitations: ["Synthetic data: not a real scan."],
  };
}
