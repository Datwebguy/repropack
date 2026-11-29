import type { ReportViewModel } from "./viewModel.js";
import { MAX } from "./templates/fields.js";

const clamp = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1)}…`);
/**
 * The PDF and the image card embed Inter and JetBrains Mono (Latin subsets): any other character would be drawn as
 * an empty box or a wrong glyph, silently in the PDF. For those two outputs only, text is made drawable: each run of
 * characters the fonts lack becomes a visible "…", and a token too long to wrap is shortened in the middle with "…".
 * The full text stays unchanged in the canonical record, the page and the email.
 */
const DRAWABLE = /[\u0020-\u007E\u00A0-\u00FF\u0131\u0152\u0153\u02BB\u02BC\u02C6\u02DA\u02DC\u2000-\u206F\u2074\u20AC\u2122\u2191\u2193\u2212\u2215]/u;
export function drawable(input: string, maxToken = 48): string {
  let out = "";
  let gap = false;
  for (const ch of input) {
    if (DRAWABLE.test(ch)) { out += ch; gap = false; }
    else if (/\s/u.test(ch)) { out += " "; gap = false; }
    else if (!gap) { out += "…"; gap = true; }
  }
  if (/^https?:\/\//i.test(out)) return out;
  return out.replace(new RegExp(`\\S{${maxToken + 1},}`, "gu"), (t) => `${t.slice(0, maxToken - 16)}…${t.slice(-14)}`);
}
/** Applies drawable() to every string of a values object, except links and identifiers. */
function drawableDeep<T>(v: T, maxToken?: number, key = ""): T {
  if (typeof v === "string") return (/(url|href|id)$/i.test(key) ? v : drawable(v, maxToken)) as T;
  if (Array.isArray(v)) return v.map((x) => drawableDeep(x, maxToken, key)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, drawableDeep(x, maxToken, k)])) as T;
  return v;
}

const nz = (s: string | null | undefined, fallback: string) => (s && s.trim() ? s : fallback);

function evidenceValues(vm: ReportViewModel) {
  return vm.evidence.map((e) => ({
    id: clamp(e.id, 60),
    label: clamp(nz(e.label, "Unlabelled evidence"), MAX.line),
    kind: clamp(e.kind, 40),
    source: clamp(e.source, MAX.line),
    capturedAt: clamp(e.capturedAt, 40),
    location: clamp(nz(e.location, "Not recorded"), MAX.line),
    redaction: clamp(e.redaction, 60),
    detail: clamp(nz(e.detail, "No detail recorded."), MAX.detail),
  }));
}

/** Facts every template shows. Identical across all four outputs by construction. */
export function identityValues(vm: ReportViewModel) {
  return {
    reportId: vm.reportId,
    generatedAt: vm.generatedAt,
    projectName: clamp(vm.project.name, MAX.short),
    environment: clamp(nz(vm.project.environment, "unspecified"), 60),
    targetKind: vm.project.targetKind,
    issueId: vm.issue.shortId,
    issueUrl: vm.issueUrl,
    title: clamp(vm.issue.title, MAX.title),
    severity: vm.issue.severity,
    status: vm.issue.status,
    confidence: vm.issue.confidence,
    verification: vm.issue.verification,
    category: vm.issue.category,
    firstSeen: vm.issue.firstSeenAt,
    lastSeen: vm.issue.lastSeenAt,
    eventCount: vm.issue.eventCount,
    affectedUsers: vm.issue.affectedUsers,
    affectedSessions: clamp(vm.issue.affectedSessions, 80),
    primaryRoute: clamp(vm.affectedRoutes[0] ?? "Not recorded", MAX.line),
    routeCount: vm.affectedRoutes.length,
    summary: clamp(nz(vm.summary, "No summary available."), MAX.paragraph),
  };
}

const list = (items: string[]) => items.map((s) => clamp(s, MAX.line));

export function sectionValues(vm: ReportViewModel) {
  return [
    { type: "observed" as const, observed: clamp(nz(vm.observed, "Not recorded."), MAX.paragraph), expected: clamp(nz(vm.expected, "Not established."), MAX.paragraph) },
    { type: "evidence" as const, items: evidenceValues(vm).slice(0, 40) },
    {
      type: "timeline" as const,
      items: vm.timeline.slice(0, 40).map((t) => ({ at: t.at, label: clamp(t.label, MAX.line), source: clamp(t.source, MAX.line), basis: t.basis })),
    },
    { type: "reproduction" as const, state: vm.reproduction.state, note: clamp(vm.reproduction.note, MAX.line), steps: list(vm.reproduction.steps).slice(0, 30) },
    { type: "gaps" as const, items: list(vm.missingInformation).slice(0, 60) },
    { type: "suggestions" as const, items: list(vm.suggestions).slice(0, 60) },
    {
      type: "related" as const,
      items: vm.related.slice(0, 20).map((r) => ({ shortId: r.shortId, title: clamp(r.title, MAX.title), relation: clamp(r.relation, 40), reason: clamp(r.reason, MAX.line) })),
    },
    {
      type: "assessment" as const,
      severity: list(vm.severityFactors).slice(0, 20),
      confidence: list(vm.confidenceFactors).slice(0, 20),
      grouping: clamp(nz(vm.issue.groupingReason, "Not recorded."), MAX.line),
    },
    { type: "provenance" as const, sources: list(vm.sources).slice(0, 30), limitations: list(vm.limitations).slice(0, 30) },
  ];
}

export function activityValues(vm: ReportViewModel) {
  return { activityFrom: vm.activity.from, activityTo: vm.activity.to, activityMarks: vm.activity.marks.slice(0, 200).map((m) => ({ position: Math.min(1, Math.max(0, Number(m.position.toFixed(4)))), source: m.source })) };
}

export function pageValues(vm: ReportViewModel) {
  return { ...identityValues(vm), ...activityValues(vm), sections: sectionValues(vm) };
}
export const documentValues = (vm: ReportViewModel) => drawableDeep(pageValues(vm), 60);

export function emailValues(vm: ReportViewModel) {
  return {
    ...identityValues(vm),
    nextStep: clamp(vm.suggestions[0] ?? "Open the issue in ReproPack and review the attached evidence.", MAX.line),
    topEvidence: evidenceValues(vm).slice(0, 3),
    gapCount: vm.missingInformation.length,
  };
}

export function canvasValues(vm: ReportViewModel) {
  return drawableDeep(canvasValuesRaw(vm), 30);
}
function canvasValuesRaw(vm: ReportViewModel) {
  const id = identityValues(vm);
  const kinds = [...new Set(vm.evidence.map((e) => e.kind))].join(", ");
  return {
    reportId: id.reportId,
    generatedAt: id.generatedAt,
    projectName: id.projectName,
    environment: id.environment,
    targetKind: id.targetKind,
    issueId: id.issueId,
    title: id.title,
    severity: id.severity,
    status: id.status,
    confidence: id.confidence,
    verification: id.verification,
    primaryRoute: id.primaryRoute,
    routeCount: id.routeCount,
    eventCount: id.eventCount,
    lastSeen: id.lastSeen,
    evidenceCount: vm.evidence.length,
    evidenceKinds: clamp(kinds || "none attached", 120),
    ...activityValues(vm),
  };
}
