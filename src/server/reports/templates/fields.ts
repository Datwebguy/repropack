import { prop } from "@hyper-elements/react";
import { SEVERITIES, STATUSES, CONFIDENCES, BASES } from "../../../shared/types.js";
import { ACTIVITY_SOURCES } from "../viewModel.js";

/**
 * Field definitions shared by the four report templates. Every template takes
 * the same canonical facts (from ReportViewModel); each root lays them out in
 * its own way. Unknown values are explicit text, never invented.
 */

export const MAX = { title: 200, short: 120, line: 300, detail: 420, paragraph: 900 } as const;

const text = (label: string, maxLength: number) => prop.text({ label, required: true, maxLength });

/** The facts every output shows, identically. */
export const identityFields = {
  reportId: prop.text({ label: "Report id", required: true, maxLength: 80, pattern: "^RP-[A-Z0-9-]+$" }),
  generatedAt: text("Report generated (UTC)", 40),
  projectName: text("Project", MAX.short),
  environment: text("Environment", 60),
  targetKind: prop.choice(["real", "test-fixture"], { label: "Target kind", required: true }),
  issueId: text("Issue id", 40),
  issueUrl: prop.link({ label: "Issue in ReproPack", required: true }),
  title: text("Issue title", MAX.title),
  severity: prop.choice(SEVERITIES, { label: "Severity", required: true }),
  status: prop.choice(STATUSES, { label: "Status", required: true }),
  confidence: prop.choice(CONFIDENCES, { label: "Confidence", required: true }),
  verification: prop.choice(BASES, { label: "Verification state", required: true }),
  category: text("Category", 60),
  firstSeen: text("First seen (UTC)", 40),
  lastSeen: text("Last seen (UTC)", 40),
  eventCount: prop.number({ label: "Source events", required: true, min: 0, integer: true }),
  affectedUsers: text("Affected users", 60),
  affectedSessions: text("Affected sessions", 80),
  primaryRoute: text("Primary affected route", MAX.line),
  routeCount: prop.number({ label: "Affected routes", required: true, min: 0, integer: true }),
  summary: text("Summary", MAX.paragraph),
};

const evidenceItem = prop.object(
  {
    id: text("Evidence id", 60),
    label: text("Label", MAX.line),
    kind: text("Kind", 40),
    source: text("Source", MAX.line),
    capturedAt: text("Captured (UTC)", 40),
    location: text("Location", MAX.line),
    redaction: text("Redaction state", 60),
    detail: text("Detail", MAX.detail),
  },
  { label: "Evidence item", required: true },
);

const listOfText = (label: string, max = 60) => prop.list(prop.text({ label, required: true, maxLength: MAX.line }), { label, required: true, min: 0, max });

/** The issue's source events on its observed time span; drawn as an Svg strip (Page, Document, Canvas). */
export const activityFields = {
  activityFrom: text("Activity span start (UTC)", 40),
  activityTo: text("Activity span end (UTC)", 40),
  activityMarks: prop.list(
    prop.object({ position: prop.number({ label: "Position on the span (0..1)", required: true, min: 0, max: 1 }), source: prop.choice(ACTIVITY_SOURCES, { label: "Source", required: true }) }, { label: "Event mark", required: true }),
    { label: "Event marks", required: true, min: 0, max: 200 },
  ),
};

/** Report sections, as approved block types. The template decides how each looks. */
export const sectionBlocks = prop.blocks(
  {
    observed: prop.object({ observed: text("Observed behaviour", MAX.paragraph), expected: text("Expected behaviour", MAX.paragraph) }, { label: "Observed and expected" }),
    evidence: prop.object({ items: prop.list(evidenceItem, { label: "Evidence", required: true, min: 0, max: 40 }) }, { label: "Evidence" }),
    timeline: prop.object(
      {
        items: prop.list(
          prop.object(
            { at: text("Time (UTC)", 40), label: text("Event", MAX.line), source: text("Source", MAX.line), basis: prop.choice(BASES, { label: "Basis", required: true }) },
            { label: "Timeline entry", required: true },
          ),
          { label: "Timeline", required: true, min: 0, max: 40 },
        ),
      },
      { label: "Timeline" },
    ),
    reproduction: prop.object(
      { state: prop.choice(["captured", "not-captured"], { label: "State", required: true }), note: text("Note", MAX.line), steps: listOfText("Step", 30) },
      { label: "Reproduction" },
    ),
    gaps: prop.object({ items: listOfText("Missing information") }, { label: "Missing information" }),
    suggestions: prop.object({ items: listOfText("Suggestion") }, { label: "Suggested investigation" }),
    related: prop.object(
      {
        items: prop.list(
          prop.object(
            { shortId: text("Issue id", 40), title: text("Title", MAX.title), relation: text("Relation", 40), reason: text("Reason", MAX.line) },
            { label: "Related issue", required: true },
          ),
          { label: "Related", required: true, min: 0, max: 20 },
        ),
      },
      { label: "Related findings" },
    ),
    assessment: prop.object({ severity: listOfText("Severity factor", 20), confidence: listOfText("Confidence factor", 20), grouping: text("Grouping reason", MAX.line) }, { label: "Assessment" }),
    provenance: prop.object({ sources: listOfText("Source reference", 30), limitations: listOfText("Limitation", 30) }, { label: "Sources and limitations" }),
  },
  { label: "Report sections", required: true, min: 1, max: 14 },
);

/** The fields the email takes: a short, actionable notification. */
export const emailFields = {
  ...identityFields,
  nextStep: text("Suggested next step", MAX.line),
  topEvidence: prop.list(evidenceItem, { label: "Key evidence", required: true, min: 0, max: 3 }),
  gapCount: prop.number({ label: "Missing-information items", required: true, min: 0, integer: true }),
};

export const pageFields = { ...identityFields, ...activityFields, sections: sectionBlocks };
export const documentFields = { ...identityFields, ...activityFields, sections: sectionBlocks };

/** The Canvas card takes a deliberately small subset. */
export const canvasFields = {
  reportId: identityFields.reportId,
  generatedAt: identityFields.generatedAt,
  projectName: identityFields.projectName,
  environment: identityFields.environment,
  targetKind: identityFields.targetKind,
  issueId: identityFields.issueId,
  title: identityFields.title,
  severity: identityFields.severity,
  status: identityFields.status,
  confidence: identityFields.confidence,
  verification: identityFields.verification,
  primaryRoute: identityFields.primaryRoute,
  routeCount: identityFields.routeCount,
  eventCount: identityFields.eventCount,
  lastSeen: identityFields.lastSeen,
  evidenceCount: prop.number({ label: "Evidence items", required: true, min: 0, integer: true }),
  evidenceKinds: prop.text({ label: "Evidence kinds", required: true, maxLength: 120 }),
  ...activityFields,
};
