import { Button, Column, Email, Heading, Link, List, ListItem, Section, Span, Text, prop } from "@hyper-elements/react";
import { field, template } from "@hyper-elements/react/template";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, brandTheme } from "../brand.js";
import { SYNTHETIC_EXAMPLE } from "./example.js";
import { APP_HOST, SeverityMark, label } from "./shared.js";
import { SEVERITIES } from "../../../shared/types.js";

export const DECISIONS = ["investigate-now", "schedule-fix", "needs-telemetry", "not-reproducible", "wont-fix"] as const;
const DECISION_LABEL: Record<string, string> = {
  "investigate-now": "Investigate now",
  "schedule-fix": "Schedule a fix",
  "needs-telemetry": "Needs more telemetry",
  "not-reproducible": "Not reproducible",
  "wont-fix": "Won't fix",
};

/**
 * Triage note: the message an engineer, or an AI agent working for one, sends to the owning
 * team after looking at an issue. The issue facts come from the record and are locked; the
 * writer chooses a decision, an owner and a date, and writes the analysis in a slot that
 * takes only Heading, Text, List and Link, with no styling and no links outside ReproPack.
 * Who wrote the analysis is always shown, so an agent's text is never passed off as a person's.
 */
export default template({
  id: "repropack.TriageNote",
  version: "1.0.0",
  label: "ReproPack triage note (email)",
  guidance: "State the decision and the evidence it rests on. Do not claim a root cause the evidence does not show; write 'suspected' or 'unconfirmed'.",
  root: "Email",
  fields: {
    issueId: prop.text({ label: "Issue id", required: true, pattern: "^RP-[0-9]{1,6}$" }),
    issueTitle: prop.text({ label: "Issue title (from the record)", required: true, maxLength: 200 }),
    severity: prop.choice(SEVERITIES, { label: "Severity (from the record)", required: true }),
    issueUrl: prop.link({ label: "Issue in ReproPack", required: true }),
    decision: prop.choice(DECISIONS, { label: "Decision", required: true }),
    owner: prop.text({ label: "Owner", required: true, maxLength: 60 }),
    dueDate: prop.date({ label: "Due date" }),
    author: prop.choice(["engineer", "ai-agent"], { label: "Who wrote the analysis", required: true }),
    previewText: prop.text({ label: "Preview text", required: true, maxLength: 140 }),
    analysis: field.slot({
      label: "Analysis",
      required: true,
      allow: [Column, Heading, Text, List, ListItem, Link, Span],
      styles: "none",
      count: { Heading: { max: 1 }, Link: { max: 3 } },
      guidance: "Two to five short paragraphs or a list: what the evidence shows, what is unknown, and the next step.",
    }),
  },
  rules: {
    plugins: { lint: lint({ kind: "transactional" }) },
    require: { lint: ["lang", "preview-text", "link-text", "heading-order", "contrast"], core: ["layout/overflow"] },
    links: { domains: [APP_HOST], tags: "deny" },
    root: { lang: true, previewText: true },
  },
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
      <Email lang="en" previewText={v.previewText} title={`${v.issueId} triage: ${DECISION_LABEL[v.decision]}`} width={600} theme={brandTheme} style={{ backgroundColor: COLORS.panel, gap: 0 }}>
        <Section style={{ padding: [16, 24, 8] }}>
          <Text style={{ fontSize: 14, fontWeight: 600, color: COLORS.muted }}>ReproPack · triage note</Text>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [24, 24, 12], gap: 10 }}>
          <Text style={{ fontSize: 14 }}>
            <SeverityMark severity={v.severity} size={14} /> <Span style={{ color: COLORS.muted }}> {v.issueId}</Span>
          </Text>
          <Heading level={1} field="issueTitle" style={{ fontSize: 22 }}>{v.issueTitle}</Heading>
          <Column style={{ backgroundColor: COLORS.accentSoft, padding: [10, 12], gap: 2, borderRadius: 4 }}>
            <Text style={{ ...label }}>Decision</Text>
            <Text field="decision" style={{ fontSize: 18, fontWeight: 700, color: COLORS.ink }}>{DECISION_LABEL[v.decision]}</Text>
            <Text style={{ fontSize: 14 }}>
              Owner: <Span style={{ fontWeight: 600 }}>{v.owner}</Span>
              {v.dueDate ? ` · due ${v.dueDate}` : " · no due date"}
            </Text>
          </Column>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [8, 24, 0], gap: 4 }}>
          <Heading level={2}>Analysis</Heading>
          <Text style={{ fontSize: 14, color: v.author === "ai-agent" ? COLORS.high : COLORS.muted, fontWeight: v.author === "ai-agent" ? 600 : 400 }}>
            {v.author === "ai-agent" ? "Written by an AI agent. Verify it against the evidence before acting." : "Written by an engineer."}
          </Text>
        </Section>
        <Section field="analysis" style={{ backgroundColor: COLORS.page, padding: [4, 24, 16], gap: 10 }}>
          {v.analysis}
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [8, 24, 28] }}>
          <Button href={v.issueUrl} style={{ backgroundColor: COLORS.accent, color: "#ffffff", padding: [10, 18] }}>Open {v.issueId} and its evidence in ReproPack</Button>
        </Section>
        <Section style={{ padding: [14, 24, 24] }}>
          <List style={{ gap: 2 }}>
            <ListItem style={{ fontSize: 14, color: COLORS.muted }}>The issue id, title and severity are taken from the ReproPack record and cannot be edited in a triage note.</ListItem>
          </List>
          <Text style={{ fontSize: 14, color: COLORS.muted, fontFamily: FONT_MONO }}>repropack.TriageNote 1.0.0</Text>
        </Section>
      </Email>
    );
  },
});
