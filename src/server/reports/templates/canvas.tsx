import { Canvas, Column, Heading, Row, Span, Text } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { COLORS, SEVERITY_COLOR, SEVERITY_LABEL, brandTheme } from "../brand.js";
import { canvasFields } from "./fields.js";
import { SYNTHETIC_ACTIVITY, SYNTHETIC_EXAMPLE } from "./example.js";
import { ActivityStrip, FONT_FACES, STATUS_LABEL, BASIS_LABEL, cap } from "./shared.js";

/** Compact visual issue card for chat and issue trackers. Root: Canvas. Deliberately not the whole report. */
export default template({
  id: "repropack.IssueCard",
  version: "1.0.0",
  label: "ReproPack issue card (image)",
  guidance: "A glanceable card: title, severity, route, status, evidence counts. Never squeeze the whole report into it.",
  root: "Canvas",
  formats: { card: { width: 1200, height: 630 } },
  fields: canvasFields,
  rules: { require: { core: ["image/overflow", "image/glyph", "image/fit", "layout/overflow"] } },
  example: {
    reportId: SYNTHETIC_EXAMPLE.reportId,
    generatedAt: SYNTHETIC_EXAMPLE.generatedAt,
    projectName: SYNTHETIC_EXAMPLE.projectName,
    environment: SYNTHETIC_EXAMPLE.environment,
    targetKind: SYNTHETIC_EXAMPLE.targetKind,
    issueId: SYNTHETIC_EXAMPLE.issueId,
    title: SYNTHETIC_EXAMPLE.title,
    severity: SYNTHETIC_EXAMPLE.severity,
    status: SYNTHETIC_EXAMPLE.status,
    confidence: SYNTHETIC_EXAMPLE.confidence,
    verification: SYNTHETIC_EXAMPLE.verification,
    primaryRoute: SYNTHETIC_EXAMPLE.primaryRoute,
    routeCount: SYNTHETIC_EXAMPLE.routeCount,
    eventCount: SYNTHETIC_EXAMPLE.eventCount,
    lastSeen: SYNTHETIC_EXAMPLE.lastSeen,
    evidenceCount: 1,
    evidenceKinds: "network",
    ...SYNTHETIC_ACTIVITY,
  },
  render(v) {
    const sev = SEVERITY_COLOR[v.severity] ?? COLORS.info;
    const stat = (name: string, value: string) => (
      <Column style={{ gap: 4 }}>
        <Text style={{ fontSize: 13, color: COLORS.muted, textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>{name}</Text>
        <Text style={{ fontSize: 22, color: COLORS.ink, fontWeight: 600 }}>{value}</Text>
      </Column>
    );
    return (
      <Canvas
        width={1200}
        height={630}
        title={`${v.issueId} ${v.title}`}
        lang="en"
        fonts={FONT_FACES}
        theme={brandTheme}
        style={{ backgroundColor: "#ffffff", fontFamily: "Inter", padding: [40, 56], gap: 16, justifyContent: "space-between" }}
      >
        <Row style={{ alignItems: "center", justifyContent: "space-between" }}>
          <Column style={{ flex: 1 }}>
            <Text style={{ fontWeight: 700, color: COLORS.ink }} fit={{ sizes: [24, 20, 16], maxLines: 1 }}>
              ReproPack · {v.projectName}
            </Text>
          </Column>
          <Column style={{ backgroundColor: sev, padding: [6, 18], width: 190, alignItems: "center" }}>
            <Text style={{ fontSize: 22, fontWeight: 700, color: "#ffffff", textTransform: "uppercase", letterSpacing: 1, textAlign: "center" }}>{SEVERITY_LABEL[v.severity]}</Text>
          </Column>
        </Row>
        <Column style={{ gap: 10 }}>
          <Text style={{ fontSize: 24, color: COLORS.muted }}>
            {v.issueId} · {STATUS_LABEL[v.status]}
            {v.targetKind === "test-fixture" ? " · test-fixture project" : ""}
          </Text>
          <Heading field="title" level={1} fit={{ sizes: [44, 38, 33, 29, 26], maxLines: 3 }} style={{ lineHeight: 1.18, fontWeight: 700 }}>
            {v.title}
          </Heading>
          <Text style={{ fontFamily: "JetBrains Mono", color: COLORS.ink }} fit={{ sizes: [26, 22, 18], maxLines: 1 }}>
            {v.primaryRoute}
            {v.routeCount > 1 ? `  +${v.routeCount - 1} more` : ""}
          </Text>
        </Column>
        <ActivityStrip marks={v.activityMarks} from={v.activityFrom} to={v.activityTo} width={1088} fontSize={12} labelWidth={150} />
        <Row style={{ gap: 48, padding: [14, 0, 0], border: { top: `2px solid ${COLORS.rule}` } }}>
          {stat("Confidence", cap(v.confidence))}
          {stat("Basis", BASIS_LABEL[v.verification] ?? v.verification)}
          {stat("Source events", String(v.eventCount))}
          {stat("Evidence items", String(v.evidenceCount))}
        </Row>
        <Text style={{ fontSize: 18, color: COLORS.muted }}>
          Evidence: {v.evidenceKinds} · last seen {v.lastSeen} · {v.reportId}
        </Text>
      </Canvas>
    );
  },
});
