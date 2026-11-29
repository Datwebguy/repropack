// The gallery landing page is itself a Hyper Elements <Page>, built from the gallery build's real results.
import { Column, Grid, Heading, Image, Link, Page, Row, Section, Span, Table, TableCell, TableRow, Text, render } from "@hyper-elements/react";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, SEVERITY_COLOR, SEVERITY_LABEL, brandTheme } from "../src/server/reports/brand.js";
import { APP_URL } from "../src/server/reports/templates/shared.js";

const REPO = "https://github.com/Datwebguy/repropack";
const SRC: Record<string, string> = { scanner: "scanner", "frontend-sdk": "SDK", "otlp-trace": "OTel trace", "otlp-log": "OTel log" };

export async function galleryPage({ entries, totals, demo, clientShots, builtAt, verified, qa, loop }: { entries: any[]; totals: any; demo: any[]; clientShots: string[]; builtAt: string; verified: { ok: number; total: number }; qa: { previews: number; flagged: number; bytes: number }; loop: { refused: string; rescanId: string } }) {
  const featured = entries.find((e) => e.sources.length > 1) ?? entries.find((e) => e.related > 0) ?? entries[0];
  const g = (slug: string, f: string) => `gallery/${slug}/${f}`;
  const stat = (n: string | number, l: string) => (
    <Column style={{ gap: 0 }}>
      <Text style={{ fontSize: 28, fontWeight: 700, color: COLORS.ink }}>{String(n)}</Text>
      <Text style={{ fontSize: 14, color: COLORS.muted }}>{l}</Text>
    </Column>
  );
  const page = (
    <Page lang="en" title="ReproPack gallery: diagnostics to engineering reports with Hyper Elements" description="Every output of ReproPack, rendered from real scans by Hyper Elements." width={1100} theme={brandTheme} style={{ backgroundColor: COLORS.page, gap: 0 }}>
      <Section style={{ backgroundColor: COLORS.ink, padding: [14, 32] }}>
        <Row style={{ alignItems: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: 700 }}>ReproPack <Span style={{ color: "#b8c2d6", fontWeight: 400 }}>· gallery</Span></Text>
          <Text style={{ textAlign: "right", fontSize: 14 }}><Link href={REPO} style={{ color: "#ffffff" }}>Source code on GitHub</Link></Text>
        </Row>
      </Section>
      <Section style={{ padding: [40, 32, 16], gap: 14, mobile: { padding: [24, 16, 12] } }}>
        <Heading level={1} style={{ fontSize: 34, lineHeight: 1.15, mobile: { fontSize: 26 } }}>From a real browser scan to an engineering report, in four formats</Heading>
        <Text style={{ fontSize: 17, color: COLORS.body }}>
          ReproPack scans a site you are authorised to test, takes in frontend and backend telemetry, groups the evidence into explainable issues, and hands each issue over as an Email, a Page, a PDF and an image card. All four are Hyper Elements templates, each with its own root, rendered from one canonical record.
        </Text>
        <Column style={{ backgroundColor: COLORS.accentSoft, padding: [12, 16], borderRadius: 6, gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: 700, color: COLORS.ink }}>What is real here, and what is synthetic</Text>
          <Text style={{ fontSize: 15 }}>
            Every finding below was produced by this build: real Chromium scans, real HTTP responses, real SDK events from real browser sessions, and real OpenTelemetry exports. The targets are two deliberately defective test sites bundled in the repository, so every report is labelled "test fixture". Nothing is hand-written into these outputs.
          </Text>
        </Column>
        <Row style={{ gap: 24, padding: [8, 0] }}>
          {stat(totals.issues, "issues, each rendered 4 ways")}
          {stat(totals.issues * 4, "rendered outputs")}
          {stat(`${totals.errors} / ${totals.warnings}`, "Hyper Elements errors / warnings")}
          {stat(`${demo.filter((d) => d.ok).length}/${demo.length}`, "note guardrails behaved as expected")}
          {stat(`${verified.ok}/${verified.total}`, "facts re-read independently")}
        </Row>
      </Section>

      <Section style={{ padding: [16, 32], gap: 12, mobile: { padding: [12, 16] } }}>
        <Heading level={2} style={{ fontSize: 22 }}>Start here: one issue, four outputs</Heading>
        <Text style={{ fontSize: 15 }}>
          {featured.shortId}: {featured.title}. Sources: {featured.sources.map((s: string) => SRC[s] ?? s).join(", ")}; {featured.related} correlated finding(s).
        </Text>
        <Link href={g(featured.slug, "page.html")}>
          <Image src={{ src: `${APP_URL}/${g(featured.slug, "card.png")}`, width: 2400, height: 1260 }} alt={`Canvas issue card for ${featured.shortId}: ${featured.title}`} style={{ width: 1036, borderRadius: 6, mobile: { width: 327 } }} />
        </Link>
        <Text style={{ fontSize: 15 }}>
          <Link href={g(featured.slug, "page.html")}>Engineering report page</Link> · <Link href={g(featured.slug, "email.html")}>Incident email</Link> · <Link href={g(featured.slug, "email.txt")}>Email plain text</Link> · <Link href={g(featured.slug, "report.pdf")}>Printable PDF</Link> · <Link href={g(featured.slug, "card.png")}>Issue card PNG</Link> · <Link href={g(featured.slug, "record.json")}>The canonical record (JSON)</Link>
        </Text>
      </Section>

      <Section style={{ padding: [16, 32], gap: 10, mobile: { padding: [12, 16] } }}>
        <Heading level={2} style={{ fontSize: 22 }}>Every issue from this build</Heading>
        <Column hidden={{ desktop: true }} style={{ gap: 12 }}>
          {entries.map((e) => (
            <Column key={e.slug} style={{ gap: 2, padding: [0, 0, 10], border: { bottom: `1px solid ${COLORS.rule}` } }}>
              <Text style={{ fontSize: 14 }}><Span style={{ color: "#ffffff", backgroundColor: SEVERITY_COLOR[e.severity], fontWeight: 700 }}> {SEVERITY_LABEL[e.severity]} </Span> <Span style={{ fontFamily: FONT_MONO, color: COLORS.muted }}>{e.shortId}</Span></Text>
              <Text style={{ fontSize: 15 }}>{e.title}</Text>
              <Text style={{ fontSize: 14 }}><Link href={g(e.slug, "page.html")}>Page {e.shortId}</Link> · <Link href={g(e.slug, "email.html")}>Email {e.shortId}</Link> · <Link href={g(e.slug, "report.pdf")}>PDF {e.shortId}</Link> · <Link href={g(e.slug, "card.png")}>Card {e.shortId}</Link></Text>
            </Column>
          ))}
        </Column>
        <Column hidden={{ mobile: true }}>
        <Table style={{ cellPadding: [7, 8, 7, 0], rowBorder: { width: 1, style: "solid", color: COLORS.rule }, width: "100%" }}>
          <TableRow header>
            <TableCell style={{ fontSize: 14, color: COLORS.muted, width: 100 }}>Severity</TableCell>
            <TableCell style={{ fontSize: 14, color: COLORS.muted }}>Issue</TableCell>
            <TableCell style={{ fontSize: 14, color: COLORS.muted, width: 120 }}>Sources</TableCell>
            <TableCell style={{ fontSize: 14, color: COLORS.muted, width: 250 }}>Outputs</TableCell>
          </TableRow>
          {entries.map((e) => (
            <TableRow key={e.slug}>
              <TableCell style={{ fontSize: 14 }}><Span style={{ color: "#ffffff", backgroundColor: SEVERITY_COLOR[e.severity], fontWeight: 700 }}> {SEVERITY_LABEL[e.severity]} </Span></TableCell>
              <TableCell style={{ fontSize: 14 }}>
                <Span style={{ fontFamily: FONT_MONO, color: COLORS.muted }}>{e.shortId}</Span> {e.title}
                <Span style={{ color: COLORS.muted }}> ({e.project.startsWith("Synthetic instrumented") ? "instrumented site" : "defective site"}, {e.events} event(s))</Span>
              </TableCell>
              <TableCell style={{ fontSize: 14, color: COLORS.muted }}>{e.sources.map((s: string) => SRC[s] ?? s).join(", ")}</TableCell>
              <TableCell style={{ fontSize: 14 }}>
                <Link href={g(e.slug, "page.html")}>Page {e.shortId}</Link> · <Link href={g(e.slug, "email.html")}>Email {e.shortId}</Link> · <Link href={g(e.slug, "report.pdf")}>PDF {e.shortId}</Link> · <Link href={g(e.slug, "card.png")}>Card {e.shortId}</Link>
              </TableCell>
            </TableRow>
          ))}
        </Table>
        </Column>
      </Section>


      <Section style={{ padding: [16, 32], gap: 10, mobile: { padding: [12, 16] } }}>
        <Heading level={2} style={{ fontSize: 22 }}>The handoff loop, verified by a re-scan</Heading>
        <Text style={{ fontSize: 15 }}>
          This build wrote a triage note for the uncaught exception, then tried to resolve it citing the scan that found it. ReproPack refused: "{loop.refused}". The build then changed the test site so the exception no longer happens, ran a real re-scan ({loop.rescanId}), and only then accepted the resolution note.
        </Text>
        <Text style={{ fontSize: 15 }}>
          <Link href="gallery/notes/triage-note.html">Open the triage note</Link> · <Link href="gallery/notes/resolution-note.html">Open the resolution note</Link>
        </Text>
      </Section>
      <Section style={{ padding: [16, 32], gap: 10, mobile: { padding: [12, 16] } }}>
        <Heading level={2} style={{ fontSize: 22 }}>Note guardrails: TriageNote and ResolutionNote</Heading>
        <Text style={{ fontSize: 15 }}>
          Notes can be written by an engineer or an AI agent. The issue facts are locked from the record; the analysis is a slot that takes only Heading, Text, List and Link, with no styling and no links outside ReproPack; a resolution must cite a scan; and every note says who wrote it. This build submitted these fills (a script, not an AI model):
        </Text>
        <Column style={{ gap: 0 }}>
          {demo.map((d, i) => (
            <Row key={i} stackOnMobile={false} style={{ gap: 10, padding: [7, 0], border: { bottom: `1px solid ${COLORS.rule}` }, alignItems: "start" }}>
              <Column style={{ width: 56, flex: "none" }}>
                <Text style={{ fontSize: 14, fontWeight: 700, color: d.ok ? "#1a6b3a" : COLORS.critical }}>{d.ok ? "held" : "failed"}</Text>
              </Column>
              <Column style={{ gap: 0 }}>
                <Text style={{ fontSize: 14 }}>{d.name}</Text>
                <Text style={{ fontSize: 14, fontFamily: FONT_MONO, color: COLORS.muted }}>{d.expect === "accepted" ? "accepted: 0 errors, 0 warnings" : `refused: ${d.expect}`}</Text>
              </Column>
            </Row>
          ))}
        </Column>
        <Text style={{ fontSize: 15 }}><Link href="gallery/agent-demo/accepted-triage-note.html">Open the accepted triage note</Link></Text>
      </Section>

      {clientShots.length ? (
        <Section style={{ padding: [16, 32], gap: 10, mobile: { padding: [12, 16] } }}>
          <Heading level={2} style={{ fontSize: 22 }}>The incident email in email clients</Heading>
          <Text style={{ fontSize: 15 }}>{qa.previews} previews, light and dark, from Hyper Elements' email-client models (simulations, not sends to real inboxes); {qa.flagged} flagged. The email is {Math.round(qa.bytes / 1024)} KB, under Gmail's 102 KB clipping limit. <Link href="gallery/email-clients/REPORT.md">Per-client report</Link>.</Text>
          <Grid columns={2} style={{ gap: 12, rowGap: 12 }}>
            {clientShots.filter((f) => /^(outlook|gmail|apple-mail|apple-mail\.dark|gmail-app|yahoo)\.png$/.test(f)).slice(0, 6).map((f) => (
              <Column key={f} style={{ gap: 4 }}>
                <Image src={{ src: `${APP_URL}/gallery/email-clients/${f}`, width: 1280, height: 1100 }} alt={`The incident email as ${f.replace(".png", "")} draws it`} style={{ width: 510, borderRadius: 4, mobile: { width: 327 } }} />
                <Text style={{ fontSize: 14, color: COLORS.muted }}>{f.replace(".png", "")}</Text>
              </Column>
            ))}
          </Grid>
        </Section>
      ) : null}


      <Section style={{ padding: [16, 32], gap: 10, mobile: { padding: [12, 16] } }}>
        <Heading level={2} style={{ fontSize: 22 }}>For agents and reviewers</Heading>
        <Text style={{ fontSize: 15 }}>
          Each template describes what it accepts (fields, limits, rules) as JSON, and each report has a text outline of its layout, so an agent can fill and review without a browser:{" "}
          <Link href="gallery/templates/repropack.TriageNote.describe.json">TriageNote</Link> · <Link href="gallery/templates/repropack.ResolutionNote.describe.json">ResolutionNote</Link> · <Link href="gallery/templates/repropack.ReportPage.describe.json">ReportPage</Link> · <Link href={g(featured.slug, "email.outline.txt")}>email outline</Link> · <Link href={g(featured.slug, "page.outline.txt")}>page outline</Link>.
        </Text>
      </Section>
      <Section style={{ backgroundColor: COLORS.panel, padding: [20, 32] }}>
        <Text style={{ fontSize: 14, color: COLORS.muted }}>
          Built {builtAt.slice(0, 16).replace("T", " ")} UTC by <Span style={{ fontFamily: FONT_MONO }}>npm run gallery</Span>. Full check results: <Link href="gallery/CHECK.md">CHECK.md</Link>. <Link href={REPO}>Repository and setup instructions</Link>.
        </Text>
      </Section>
    </Page>
  );
  const { html } = await render(page, { plugins: [lint()] });
  return html;
}
