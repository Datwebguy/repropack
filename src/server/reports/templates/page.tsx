import { Column, Heading, Page, Row, Section, Span, Text } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, brandTheme } from "../brand.js";
import { pageFields } from "./fields.js";
import { SYNTHETIC_ACTIVITY, SYNTHETIC_EXAMPLE, SYNTHETIC_SECTIONS } from "./example.js";
import { APP_HOST, ActivityStrip, FactTable, SeverityMark, SeverityScale, STATUS_LABEL, BASIS_LABEL, cap, label, sectionAtoms } from "./shared.js";

/** Responsive engineering report page. Root: Page. */
export default template({
  id: "repropack.ReportPage",
  version: "1.0.0",
  label: "ReproPack engineering report (page)",
  guidance: "Plain, factual engineering report. Keep unknown values explicit. Never present a suggestion as a confirmed cause.",
  root: "Page",
  fields: pageFields,
  rules: {
    plugins: { lint: lint() },
    require: { lint: ["lang", "title", "heading-order", "link-text", "contrast", "alt-text"], core: ["layout/overflow"] },
    links: { domains: [APP_HOST] },
    root: { lang: true, title: true },
  },
  example: { ...SYNTHETIC_EXAMPLE, ...SYNTHETIC_ACTIVITY, sections: SYNTHETIC_SECTIONS },
  render(v) {
    return (
      <Page
        lang="en"
        title={`${v.issueId} ${v.title} (ReproPack report)`}
        description={v.summary.slice(0, 150)}
        width={880}
        theme={brandTheme}
        style={{ backgroundColor: COLORS.page, gap: 0 }}
      >
        <Section style={{ backgroundColor: COLORS.ink, padding: [14, 24] }}>
          <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: 600 }}>
            ReproPack <Span style={{ color: "#b8c2d6", fontWeight: 400 }}>· engineering report {v.reportId}</Span>
          </Text>
        </Section>
        {v.targetKind === "test-fixture" ? (
          <Section style={{ backgroundColor: COLORS.accentSoft, padding: [10, 24] }}>
            <Text style={{ fontSize: 14, color: COLORS.ink }}>This project is marked as a test fixture: a deliberately defective site used for testing, not a production application.</Text>
          </Section>
        ) : null}
        <Section style={{ padding: [28, 24, 12], gap: 12 }}>
          <Text style={{ fontSize: 14 }}>
            <SeverityMark severity={v.severity} size={14} /> <Span style={{ color: COLORS.muted }}> {v.issueId} · {STATUS_LABEL[v.status]} · {cap(v.category)}</Span>
          </Text>
          <Heading field="title" level={1}>{v.title}</Heading>
          <Text field="summary" style={{ fontSize: 16, color: COLORS.ink }}>{v.summary}</Text>
        </Section>
        <Section style={{ padding: [8, 24, 8], gap: 8 }}>
          <Heading level={2}>Record</Heading>
          <FactTable
            rows={[
              ["Project", `${v.projectName} (${v.environment})`],
              ["Primary affected route", v.primaryRoute],
              ["Affected routes", String(v.routeCount)],
              ["First seen (UTC)", v.firstSeen],
              ["Last seen (UTC)", v.lastSeen],
              ["Source events", String(v.eventCount)],
              ["Severity", cap(v.severity)],
              ["Confidence", cap(v.confidence)],
              ["Verification state", BASIS_LABEL[v.verification] ?? v.verification],
              ["Affected users", v.affectedUsers],
              ["Affected sessions", v.affectedSessions],
              ["Report generated (UTC)", v.generatedAt],
            ]}
          />
        </Section>
        <Section style={{ padding: [16, 24, 8], gap: 12 }}>
          <Heading level={2}>Severity and activity</Heading>
          <Column hidden={{ mobile: true }} style={{ gap: 12 }}>
            <SeverityScale severity={v.severity} width={832} fontSize={15} />
            <Text style={{ fontSize: 14, color: COLORS.muted }}>Each dot is one stored source event, placed on the time span between the first and last observation.</Text>
            <ActivityStrip marks={v.activityMarks} from={v.activityFrom} to={v.activityTo} width={832} fontSize={15} labelWidth={170} />
          </Column>
          {/* Phones: the same Svg vectors at phone width (one breakpoint, as Hyper Elements pages have). */}
          <Column hidden={{ desktop: true }} style={{ gap: 12 }}>
            <SeverityScale severity={v.severity} width={327} fontSize={15} compact />
            <Text style={{ fontSize: 14, color: COLORS.muted }}>Each dot is one stored source event on the observed time span.</Text>
            <ActivityStrip marks={v.activityMarks} from={v.activityFrom} to={v.activityTo} width={327} fontSize={15} labelWidth={120} />
          </Column>
        </Section>
        <Section style={{ padding: [8, 24, 32], gap: 22 }}>
          {v.sections.map((b, i) => (
            <Column key={i} id={`section-${i}`} style={{ gap: 8 }}>
              {sectionAtoms(b as any, i).map((a) => a.node)}
            </Column>
          ))}
        </Section>
        <Section style={{ backgroundColor: COLORS.panel, padding: [16, 24] }}>
          <Row style={{ gap: 12, flexWrap: "wrap" }}>
            <Column style={{ gap: 2 }}>
              <Text style={{ ...label }}>Record</Text>
              <Text style={{ fontFamily: FONT_MONO, fontSize: 14 }}>{v.reportId}</Text>
            </Column>
          </Row>
          <Text style={{ fontSize: 14, color: COLORS.muted }}>
            Generated by ReproPack from one canonical issue record. Observed, correlated, inferred and suggested statements are labelled; unknown values are shown as such.
          </Text>
        </Section>
      </Page>
    );
  },
});
