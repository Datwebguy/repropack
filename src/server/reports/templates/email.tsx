import { Button, Column, Email, Heading, List, ListItem, Row, Section, Span, Text } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, brandTheme } from "../brand.js";
import { emailFields } from "./fields.js";
import { SYNTHETIC_EXAMPLE, SYNTHETIC_EVIDENCE } from "./example.js";
import { APP_HOST, SeverityMark, STATUS_LABEL, BASIS_LABEL, cap, label } from "./shared.js";

/** Incident update email. Root: Email. Rendered and previewed; ReproPack never sends it automatically. */
export default template({
  id: "repropack.IncidentEmail",
  version: "1.0.0",
  label: "ReproPack incident update (email)",
  guidance: "A short operational update for an engineer. State the observed fact, its evidence and the next step. Do not claim a root cause.",
  root: "Email",
  fields: emailFields,
  rules: {
    // Operational email: no unsubscribe link is required (kind: transactional).
    plugins: { lint: lint({ kind: "transactional" }) },
    require: { lint: ["lang", "preview-text", "link-text", "contrast", "heading-order", "alt-text"], core: ["layout/overflow"] },
    links: { domains: [APP_HOST] },
    root: { lang: true, previewText: true },
  },
  example: {
    ...SYNTHETIC_EXAMPLE,
    nextStep: "Open the issue in ReproPack and review the attached evidence.",
    topEvidence: [SYNTHETIC_EVIDENCE],
    gapCount: 1,
  },
  render(v) {
    return (
      <Email
        lang="en"
        title={`${v.issueId}: ${v.title}`}
        previewText={`${cap(v.severity)} · ${v.primaryRoute} · ${v.title}`.slice(0, 140)}
        width={600}
        theme={brandTheme}
        style={{ backgroundColor: COLORS.panel, gap: 0 }}
      >
        <Section style={{ padding: [16, 24, 8] }}>
          <Text style={{ fontSize: 14, fontWeight: 600, color: COLORS.muted }}>ReproPack · incident update</Text>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [24, 24, 8], gap: 10 }}>
          {v.targetKind === "test-fixture" ? <Text style={{ fontSize: 14, color: COLORS.muted }}>Test fixture project: not a production application.</Text> : null}
          <Text style={{ fontSize: 14 }}>
            <SeverityMark severity={v.severity} size={14} /> <Span style={{ color: COLORS.muted }}> {v.issueId} · {STATUS_LABEL[v.status]}</Span>
          </Text>
          <Heading field="title" level={1} style={{ fontSize: 22 }}>{v.title}</Heading>
          <Text field="summary">{v.summary}</Text>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [8, 24], gap: 6 }}>
          <Row style={{ gap: 16 }}>
            <Column style={{ gap: 2 }}>
              <Text style={{ ...label }}>Project</Text>
              <Text style={{ fontSize: 14 }}>{v.projectName} ({v.environment})</Text>
            </Column>
            <Column style={{ gap: 2 }}>
              <Text style={{ ...label }}>Affected route</Text>
              <Text style={{ fontSize: 14, fontFamily: FONT_MONO }}>{v.primaryRoute}</Text>
              {v.routeCount > 1 ? <Text style={{ fontSize: 14, color: COLORS.muted }}>and {v.routeCount - 1} more</Text> : null}
            </Column>
          </Row>
          <Row style={{ gap: 16 }}>
            <Column style={{ gap: 2 }}>
              <Text style={{ ...label }}>Last seen (UTC)</Text>
              <Text style={{ fontSize: 14 }}>{v.lastSeen}</Text>
            </Column>
            <Column style={{ gap: 2 }}>
              <Text style={{ ...label }}>Confidence / basis</Text>
              <Text style={{ fontSize: 14 }}>
                {cap(v.confidence)} · {BASIS_LABEL[v.verification]}
              </Text>
            </Column>
          </Row>
          <Text style={{ fontSize: 14, color: COLORS.muted }}>
            Users affected: {v.affectedUsers}. Sessions: {v.affectedSessions}. Source events: {v.eventCount}.
          </Text>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [8, 24], gap: 6 }}>
          <Heading level={2}>Evidence</Heading>
          {v.topEvidence.length === 0 ? <Text style={{ color: COLORS.muted }}>No evidence items are attached to this issue.</Text> : null}
          <List type="bullet" style={{ gap: 6 }}>
            {v.topEvidence.map((e, i) => (
              <ListItem key={i}>
                {e.label} <Span style={{ color: COLORS.muted }}>({e.source}, captured {e.capturedAt})</Span>
              </ListItem>
            ))}
          </List>
          <Text style={{ fontSize: 14, color: COLORS.muted }}>
            {v.gapCount > 0 ? `${v.gapCount} item(s) of information are missing; see the full report.` : "No missing information was recorded."}
          </Text>
        </Section>
        <Section style={{ backgroundColor: COLORS.page, padding: [8, 24, 28], gap: 10 }}>
          <Heading level={2}>Suggested next step</Heading>
          <Text>{v.nextStep}</Text>
          <Button href={v.issueUrl} style={{ backgroundColor: COLORS.accent, color: "#ffffff", padding: [10, 18] }}>
            Open issue {v.issueId} in ReproPack
          </Button>
        </Section>
        <Section style={{ padding: [14, 24, 24] }}>
          <Text style={{ fontSize: 14, color: COLORS.muted }}>
            {v.reportId} · generated {v.generatedAt}. Sent as an operational update about a project you administer; ReproPack does not send email automatically.
          </Text>
        </Section>
      </Email>
    );
  },
});
