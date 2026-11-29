import { Column, Text, prop } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { SYNTHETIC_EXAMPLE } from "./example.js";
import { SEVERITIES } from "../../../shared/types.js";
import { HANDOFF_RULES, HandoffEmail, ISSUE_ID_PATTERN, analysisSlot } from "./handoff-chrome.js";

export const DECISIONS = ["investigate-now", "schedule-fix", "needs-telemetry", "not-reproducible", "wont-fix"] as const;
export const DECISION_LABEL: Record<string, string> = {
  "investigate-now": "Investigate now",
  "schedule-fix": "Schedule a fix",
  "needs-telemetry": "Needs more telemetry",
  "not-reproducible": "Not reproducible",
  "wont-fix": "Won't fix",
};

/**
 * Triage note: what an engineer, or an AI agent working for one, sends the owning team after
 * looking at an issue. Facts are locked from the record; the writer chooses a decision, an owner
 * and a date, and writes the analysis in a constrained slot. The author is always shown.
 */
export default template({
  id: "repropack.TriageNote",
  version: "1.1.0",
  label: "ReproPack triage note (email)",
  guidance: "State the decision and the evidence it rests on. Do not claim a root cause the evidence does not show; write 'suspected' or 'unconfirmed'.",
  root: "Email",
  fields: {
    issueId: prop.text({ label: "Issue id", required: true, pattern: ISSUE_ID_PATTERN }),
    issueTitle: prop.text({ label: "Issue title (from the record)", required: true, maxLength: 200 }),
    severity: prop.choice(SEVERITIES, { label: "Severity (from the record)", required: true }),
    issueUrl: prop.link({ label: "Issue in ReproPack", required: true }),
    decision: prop.choice(DECISIONS, { label: "Decision", required: true }),
    owner: prop.text({ label: "Owner", required: true, maxLength: 60 }),
    dueDate: prop.date({ label: "Due date" }),
    author: prop.choice(["engineer", "ai-agent"], { label: "Who wrote the analysis", required: true }),
    previewText: prop.text({ label: "Preview text", required: true, maxLength: 140 }),
    analysis: analysisSlot("Two to five short paragraphs or a list: what the evidence shows, what is unknown, and the next step."),
  },
  rules: HANDOFF_RULES,
  example: {
    issueId: "RP-1",
    issueTitle: SYNTHETIC_EXAMPLE.title,
    severity: "medium",
    issueUrl: SYNTHETIC_EXAMPLE.issueUrl,
    decision: "schedule-fix",
    owner: "Web platform team",
    dueDate: "2026-01-08",
    author: "engineer",
    previewText: "Synthetic example: triage decision for RP-1",
    analysis: (
      <Column>
        <Text>Synthetic example. The scanner recorded an HTTP 404 for the image on two routes.</Text>
        <Text>Server-side logs are not connected, so the cause is unconfirmed.</Text>
      </Column>
    ),
  },
  render(v) {
    return (
      <HandoffEmail
        kind="triage note"
        templateId="repropack.TriageNote 1.1.0"
        previewText={v.previewText}
        issueId={v.issueId}
        issueTitle={v.issueTitle}
        severity={v.severity}
        issueUrl={v.issueUrl}
        author={v.author}
        decisionLabel="Decision"
        decisionValue={DECISION_LABEL[v.decision]}
        decisionDetail={`Owner: ${v.owner}${v.dueDate ? ` · due ${v.dueDate}` : " · no due date"}`}
        analysis={v.analysis}
      />
    );
  },
});
