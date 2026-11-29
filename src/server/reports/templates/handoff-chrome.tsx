/**
 * The fixed frame every ReproPack handoff note shares (triage, resolution): header, the locked
 * issue facts taken from the record, the author line, the analysis box, the call to action and
 * the footer, plus the shared rules and the analysis slot's limits. A fix here reaches every note.
 */
import type { ReactNode } from "react";
import { Button, Column, Email, Heading, Link, List, ListItem, Section, Span, Text } from "@hyper-elements/react";
import { field } from "@hyper-elements/react/template";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, brandTheme } from "../brand.js";
import { APP_HOST, SeverityMark } from "./shared.js";

/** Rules every handoff note applies to its finished design. */
export const HANDOFF_RULES = {
  plugins: { lint: lint({ kind: "transactional" }) },
  require: { lint: ["lang", "preview-text", "link-text", "heading-order", "contrast"], core: ["layout/overflow"] },
  // Links go to this ReproPack instance only; a sending service's tag in a link is refused.
  links: { domains: [APP_HOST], tags: "deny" as const },
  root: { lang: true as const, previewText: true as const },
};

/** The analysis an engineer or an agent writes: plain structure, the theme's look, at most one heading and three links. */
export function analysisSlot(guidance: string) {
  return field.slot({
    label: "Analysis",
    required: true,
    allow: [Column, Heading, Text, List, ListItem, Link, Span],
    styles: "none",
    count: { Heading: { max: 1 }, Link: { max: 3 } },
    guidance,
  });
}

export const ISSUE_ID_PATTERN = "^RP-[0-9]{1,6}$";

export function HandoffEmail({
  kind,
  previewText,
  issueId,
  issueTitle,
  severity,
  issueUrl,
  author,
  decisionLabel,
  decisionValue,
  decisionDetail,
  analysis,
  templateId,
}: {
  kind: string;
  previewText: string;
  issueId: string;
  issueTitle: string;
  severity: string;
  issueUrl: string | { href: string; target?: any };
  author: string;
  decisionLabel: string;
  decisionValue: ReactNode;
  decisionDetail: ReactNode;
  analysis: ReactNode;
  templateId: string;
}) {
  return (
    <Email lang="en" previewText={previewText} title={`${issueId} ${kind}`} width={600} theme={brandTheme} style={{ backgroundColor: COLORS.panel, gap: 0 }}>
      <Section style={{ padding: [16, 24, 8] }}>
        <Text style={{ fontSize: 14, fontWeight: 600, color: COLORS.muted }}>ReproPack · {kind}</Text>
      </Section>
      <Section style={{ backgroundColor: COLORS.page, padding: [24, 24, 12], gap: 10 }}>
        <Text style={{ fontSize: 14 }}>
          <SeverityMark severity={severity} size={14} /> <Span style={{ color: COLORS.muted }}> {issueId}</Span>
        </Text>
        <Heading level={1} field="issueTitle" style={{ fontSize: 22 }}>{issueTitle}</Heading>
        <Column style={{ apply: ["callout"], padding: [10, 12], gap: 2 }}>
          <Text style={{ apply: ["label"] }}>{decisionLabel}</Text>
          <Text style={{ fontSize: 18, fontWeight: 700, color: COLORS.ink }}>{decisionValue}</Text>
          <Text style={{ fontSize: 14 }}>{decisionDetail}</Text>
        </Column>
      </Section>
      <Section style={{ backgroundColor: COLORS.page, padding: [8, 24, 0], gap: 4 }}>
        <Heading level={2}>Analysis</Heading>
        <Text style={{ fontSize: 14, color: author === "ai-agent" ? COLORS.high : COLORS.muted, fontWeight: author === "ai-agent" ? 600 : 400 }}>
          {author === "ai-agent" ? "Written by an AI agent. Verify it against the evidence before acting." : "Written by an engineer."}
        </Text>
      </Section>
      <Section field="analysis" style={{ backgroundColor: COLORS.page, padding: [4, 24, 16], gap: 10 }}>
        {analysis}
      </Section>
      <Section style={{ backgroundColor: COLORS.page, padding: [8, 24, 28] }}>
        <Button href={issueUrl} style={{ backgroundColor: COLORS.accent, color: "#ffffff", padding: [10, 18] }}>Open {issueId} and its evidence in ReproPack</Button>
      </Section>
      <Section style={{ padding: [14, 24, 24] }}>
        <List style={{ gap: 2 }}>
          <ListItem style={{ fontSize: 14, color: COLORS.muted }}>The issue id, title and severity come from the ReproPack record and cannot be edited in a note.</ListItem>
        </List>
        <Text style={{ fontSize: 14, color: COLORS.muted, fontFamily: FONT_MONO }}>{templateId}</Text>
      </Section>
    </Email>
  );
}
