import { Column, Document, Heading, PageFooter, PageHeader, PageNumber, Row, Span, Text } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { COLORS, brandTheme } from "../brand.js";
import { documentFields } from "./fields.js";
import { SYNTHETIC_ACTIVITY, SYNTHETIC_EXAMPLE, SYNTHETIC_SECTIONS } from "./example.js";
import { APP_HOST, ActivityStrip, FONT_FACES, FactTable, SeverityScale, SeverityMark, STATUS_LABEL, BASIS_LABEL, cap, paginate, sectionAtoms } from "./shared.js";

// Hyper Elements does not flow content across pages ("Nothing flows from one page to the
// next"), so this template paginates itself from estimated atom heights and places every
// page explicitly. `document/overflow` then verifies each page against its room.
const PAGE_CAPACITY = { a4: 900, letter: 870 } as const;
const FIRST_PAGE_USED = 640; // title block + record table

/** Printable A4 / Letter engineering handoff. Root: Document. */
export default template({
  id: "repropack.ReportDocument",
  version: "1.0.0",
  label: "ReproPack engineering handoff (PDF)",
  guidance: "A printable handoff. Pages are assembled by the template. Keep unknown values explicit.",
  root: "Document",
  formats: { a4: { size: "A4" }, letter: { size: "Letter" } },
  fields: documentFields,
  rules: {
    require: { core: ["layout/overflow", "document/overflow"] },
    links: { domains: [APP_HOST] },
  },
  example: { ...SYNTHETIC_EXAMPLE, ...SYNTHETIC_ACTIVITY, sections: SYNTHETIC_SECTIONS },
  render(v, { format }) {
    const atoms = v.sections.flatMap((b, i) => sectionAtoms(b as any, i, { print: true }));
    const pages = paginate(atoms, FIRST_PAGE_USED, PAGE_CAPACITY[format === "letter" ? "letter" : "a4"]);
    return (
      <Document
        size={format === "letter" ? "Letter" : "A4"}
        margin={[56, 52, 56, 52]}
        title={`${v.issueId} ${v.title}`}
        lang="en"
        fonts={FONT_FACES}
        theme={brandTheme}
        style={{ backgroundColor: "#ffffff", fontFamily: "Inter", fontSize: 10.5 }}
      >
        <PageHeader>
          <Text style={{ fontSize: 8.5, color: COLORS.muted, padding: [0, 0, 6], border: { bottom: `1px solid ${COLORS.rule}` } }}>
            ReproPack engineering handoff · {v.issueId} · {v.projectName}
          </Text>
        </PageHeader>
        {pages.map((page, pi) => (
          <Document.Page key={pi} style={{ gap: 10 }}>
            {pi === 0 ? (
              <>
                {v.targetKind === "test-fixture" ? (
                  <Text style={{ fontSize: 9.5, color: COLORS.ink, backgroundColor: COLORS.accentSoft, padding: [6, 8] }}>
                    Test-fixture project: a deliberately defective site used for testing, not a production application.
                  </Text>
                ) : null}
                <Column style={{ gap: 8 }}>
                  <Text style={{ fontSize: 10 }}>
                    <SeverityMark severity={v.severity} size={10} /> <Span style={{ color: COLORS.muted }}> {v.issueId} · {STATUS_LABEL[v.status]} · {cap(v.category)}</Span>
                  </Text>
                  <Heading field="title" level={1} style={{ fontSize: 21 }}>{v.title}</Heading>
                  <Text field="summary" style={{ fontSize: 11.5, color: COLORS.ink }}>{v.summary}</Text>
                </Column>
                <Column style={{ gap: 4 }}>
                  <Heading level={2} style={{ fontSize: 13.5 }}>Record</Heading>
                  <FactTable
                    keyWidth={150}
                    pad={[3, 0]}
                    size={10}
                    rows={[
                      ["Project", `${v.projectName} (${v.environment})`],
                      ["Primary affected route", v.primaryRoute],
                      ["Affected routes", String(v.routeCount)],
                      ["First seen (UTC)", v.firstSeen],
                      ["Last seen (UTC)", v.lastSeen],
                      ["Source events", String(v.eventCount)],
                      ["Confidence", cap(v.confidence)],
                      ["Verification state", BASIS_LABEL[v.verification] ?? v.verification],
                      ["Affected users", v.affectedUsers],
                      ["Affected sessions", v.affectedSessions],
                    ]}
                  />
                </Column>
                <Column style={{ gap: 6 }}>
                  <Heading level={2} style={{ fontSize: 13.5 }}>Severity and activity</Heading>
                  <SeverityScale severity={v.severity} width={690} height={8} fontSize={9} />
                  <ActivityStrip marks={v.activityMarks} from={v.activityFrom} to={v.activityTo} width={690} fontSize={9} labelWidth={100} />
                </Column>
              </>
            ) : null}
            {page.map((a) => a.node)}
          </Document.Page>
        ))}
        <PageFooter>
          <Row style={{ justifyContent: "space-between", padding: [6, 0, 0], border: { top: `1px solid ${COLORS.rule}` } }}>
            <Text style={{ fontSize: 8, color: COLORS.muted, fontFamily: "JetBrains Mono" }}>
              {v.reportId} · generated {v.generatedAt}
            </Text>
            <Text style={{ fontSize: 8, color: COLORS.muted, textAlign: "right" }}>
              Page <PageNumber /> of <PageNumber total />
            </Text>
          </Row>
        </PageFooter>
      </Document>
    );
  },
});
