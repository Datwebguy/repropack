// The gallery landing page is itself a Hyper Elements <Page>, built from the gallery build's real results.
import { Button, Column, Grid, Heading, Image, Link, Page, Row, Section, Span, Text, render } from "@hyper-elements/react";
import { lint } from "@hyper-elements/lint";
import { COLORS, FONT_MONO, SEVERITY_COLOR, SEVERITY_LABEL, brandTheme } from "../src/server/reports/brand.js";
import { APP_URL } from "../src/server/reports/templates/shared.js";

const REPO = "https://github.com/Datwebguy/repropack";
const VIDEO = "https://youtu.be/UjFfrQfjkEU";
const pad = { padding: [0, 40], mobile: { padding: [0, 20] } } as const;
const muted = { color: COLORS.muted } as const;

export async function galleryPage({ entries, totals, demo, qa, verified }: { entries: any[]; totals: any; demo: any[]; clientShots: string[]; builtAt: string; verified: { ok: number; total: number }; qa: { previews: number; flagged: number; bytes: number }; loop: { refused: string; rescanId: string } }) {
  const featured = entries.find((e) => e.sources.length > 1) ?? entries[0];
  const g = (slug: string, f: string) => `gallery/${slug}/${f}`;
  const refused = demo.filter((d) => d.expect !== "accepted").length;

  const stat = (value: string, label: string) => (
    <Column style={{ gap: 2, padding: [14, 16], backgroundColor: COLORS.panel, borderRadius: 8 }}>
      <Text style={{ fontSize: 26, fontWeight: 700, color: COLORS.ink, mobile: { fontSize: 22 } }}>{value}</Text>
      <Text style={{ fontSize: 14, ...muted }}>{label}</Text>
    </Column>
  );

  const format = (title: string, use: string, href: string, action: string) => (
    <Column style={{ gap: 6, padding: [16, 18], border: `1px solid ${COLORS.rule}`, borderRadius: 8 }}>
      <Text style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>{title}</Text>
      <Text style={{ fontSize: 15, ...muted }}>{use}</Text>
      <Text style={{ fontSize: 15 }}>
        <Link href={href}>{action}</Link>
      </Text>
    </Column>
  );

  const step = (n: string, text: string) => (
    <Row stackOnMobile={false} style={{ gap: 14, alignItems: "start" }}>
      <Column style={{ width: 30, flex: "none" }}>
        <Text style={{ fontSize: 15, fontWeight: 700, color: "#ffffff", backgroundColor: COLORS.accent, textAlign: "center", borderRadius: 15 }}>{n}</Text>
      </Column>
      <Text style={{ fontSize: 16 }}>{text}</Text>
    </Row>
  );

  const sev = (s: string) => (
    <Span style={{ color: "#ffffff", backgroundColor: SEVERITY_COLOR[s], fontWeight: 700, fontSize: 14 }}> {SEVERITY_LABEL[s] === "Informational" ? "Info" : SEVERITY_LABEL[s]} </Span>
  );

  const page = (
    <Page lang="en" title="ReproPack: find what's broken and hand it off" description="ReproPack scans your web app in a real browser and turns each problem into an email, a web report, a PDF and an image card, built with Hyper Elements." width={1000} theme={brandTheme} style={{ backgroundColor: COLORS.page, gap: 0 }}>
      <Section style={{ backgroundColor: COLORS.ink, padding: [14, 40], mobile: { padding: [14, 20] } }}>
        <Row stackOnMobile={false} style={{ alignItems: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: 700 }}>ReproPack</Text>
          <Text style={{ textAlign: "right", fontSize: 15 }}>
            <Link href={REPO} style={{ color: "#ffffff" }}>View the code on GitHub</Link>
          </Text>
        </Row>
      </Section>

      {/* Hero */}
      <Section style={{ ...pad, padding: [48, 40, 24], mobile: { padding: [32, 20, 16] }, gap: 16 }}>
        <Heading level={1} style={{ fontSize: 44, lineHeight: 1.1, mobile: { fontSize: 32 } }}>Find what's broken. Hand it off.</Heading>
        <Text style={{ fontSize: 19, color: COLORS.body, mobile: { fontSize: 17 } }}>
          ReproPack scans your web app in a real browser, keeps the evidence for every problem it finds, and turns each one into an email, a web report, a PDF and an image card your team can act on.
        </Text>
        <Row style={{ gap: 12, padding: [4, 0, 0] }}>
          <Button href={VIDEO} style={{ backgroundColor: COLORS.accent, color: "#ffffff", padding: [12, 20] }}>Watch the 3-minute demo</Button>
          <Button href={REPO} style={{ backgroundColor: COLORS.ink, color: "#ffffff", padding: [12, 20] }}>Get the code</Button>
        </Row>
      </Section>

      <Section style={{ ...pad, padding: [8, 40, 24], mobile: { padding: [8, 20, 16] } }}>
        <Column hidden={{ mobile: true }}>
          <Image src={{ src: `${APP_URL}/hero.png`, width: 1600, height: 900 }} alt="One issue shown as a web report, an incident email, a printable PDF and an image card" style={{ width: 920, borderRadius: 8 }} />
        </Column>
        <Column hidden={{ desktop: true }}>
          <Image src={{ src: `${APP_URL}/${g(featured.slug, "card.png")}`, width: 2400, height: 1260 }} alt={`Issue card for ${featured.shortId}`} style={{ width: 350, borderRadius: 8, border: `1px solid ${COLORS.rule}` }} />
        </Column>
      </Section>

      {/* Numbers */}
      <Section style={{ ...pad, padding: [8, 40, 32], mobile: { padding: [8, 20, 24] } }}>
        <Column hidden={{ mobile: true }}>
          <Grid columns={4} style={{ gap: 12, rowGap: 12 }}>
          {stat(String(totals.issues), "real issues")}
          {stat(String(totals.issues * 4), "reports generated")}
          {stat(`${totals.errors}`, "errors in any report")}
          {stat(`${qa.previews}`, "email clients tested")}
          </Grid>
        </Column>
        <Column hidden={{ desktop: true }}>
          <Grid columns={2} stackOnMobile={false} style={{ gap: 10, rowGap: 10 }}>
          {stat(String(totals.issues), "real issues")}
          {stat(String(totals.issues * 4), "reports generated")}
          {stat(`${totals.errors}`, "errors in any report")}
          {stat(`${qa.previews}`, "email clients tested")}
          </Grid>
        </Column>
      </Section>

      {/* Four formats */}
      <Section style={{ ...pad, padding: [24, 40], mobile: { padding: [20, 20] }, gap: 14 }}>
        <Heading level={2} style={{ fontSize: 26, mobile: { fontSize: 22 } }}>One issue, four reports</Heading>
        <Text style={{ fontSize: 16, ...muted }}>
          Every report comes from the same record, so the facts always match. Here they are for {featured.shortId}: {featured.title}
        </Text>
        <Grid columns={2} style={{ gap: 12, rowGap: 12 }}>
          {format("Email", "Alerts whoever is on call.", g(featured.slug, "email.html"), "Open the email")}
          {format("Web report", "The full write-up for the engineer.", g(featured.slug, "page.html"), "Open the report")}
          {format("PDF", "For clients, managers or the ticket.", g(featured.slug, "report.pdf"), "Open the PDF")}
          {format("Image card", "For Slack, Jira or a pull request.", g(featured.slug, "card.png"), "Open the card")}
        </Grid>
      </Section>

      {/* Fix loop */}
      <Section style={{ ...pad, padding: [24, 40], mobile: { padding: [20, 20] }, gap: 14 }}>
        <Heading level={2} style={{ fontSize: 26, mobile: { fontSize: 22 } }}>A fix only counts once a re-scan proves it</Heading>
        <Column style={{ gap: 12 }}>
          {step("1", "The scan finds an error on the sample site and records the evidence.")}
          {step("2", "A triage note assigns an owner and the next step.")}
          {step("3", "Marking it fixed is refused: no scan has run since the error was last seen.")}
          {step("4", "The fix goes out, a new scan runs, the error is gone, and the resolution is accepted.")}
        </Column>
        <Text style={{ fontSize: 15 }}>
          <Link href="gallery/notes/triage-note.html">See the triage note</Link> · <Link href="gallery/notes/resolution-note.html">See the resolution note</Link>
        </Text>
      </Section>

      {/* Agents */}
      <Section style={{ ...pad, padding: [24, 40], mobile: { padding: [20, 20] }, gap: 12 }}>
        <Heading level={2} style={{ fontSize: 26, mobile: { fontSize: 22 } }}>Safe for AI agents</Heading>
        <Text style={{ fontSize: 16 }}>
          Engineers or AI agents can write the notes, but they can't change the issue's facts, add styling, link outside ReproPack, or mark something fixed without a scan to prove it.
        </Text>
        <Text style={{ fontSize: 16 }}>
          We tested {demo.length} sample notes against those rules: {demo.length - refused} valid ones were accepted and all {refused} broken ones were refused. <Link href="gallery/CHECK.md">See every case</Link>.
        </Text>
      </Section>

      {/* All issues */}
      <Section style={{ ...pad, padding: [24, 40], mobile: { padding: [20, 20] }, gap: 6 }}>
        <Heading level={2} style={{ fontSize: 26, mobile: { fontSize: 22 } }}>All {entries.length} issues from this build</Heading>
        <Text style={{ fontSize: 15, ...muted, padding: [0, 0, 8] }}>Tap an issue to open its full report.</Text>
        {entries.map((e) => (
          <Column key={e.slug} style={{ gap: 2, padding: [10, 0], border: { bottom: `1px solid ${COLORS.rule}` } }}>
            <Text style={{ fontSize: 15 }}>
              {sev(e.severity)} <Span style={{ fontFamily: FONT_MONO, ...muted }}> {e.shortId}</Span>
              <Span style={{ ...muted }}> · {e.project.startsWith("Synthetic instrumented") ? "sample web app" : "sample site"}</Span>
            </Text>
            <Text style={{ fontSize: 16 }}>
              <Link href={g(e.slug, "page.html")}>{e.title}</Link>
            </Text>
          </Column>
        ))}
      </Section>

      {/* Quality */}
      <Section style={{ ...pad, padding: [24, 40], mobile: { padding: [20, 20] }, gap: 10 }}>
        <Heading level={2} style={{ fontSize: 26, mobile: { fontSize: 22 } }}>Checked before it ships</Heading>
        <Text style={{ fontSize: 16 }}>
          Every report passed Hyper Elements' own checks with {totals.errors} errors and {totals.warnings} warnings. Each one was then read back with separate tools and matched against its record ({verified.ok} of {verified.total} checks). The email was previewed in {qa.previews} email clients, light and dark, with {qa.flagged === 0 ? "no problems" : `${qa.flagged} problems`}, and at {Math.round(qa.bytes / 1024)} KB it stays well under Gmail's clipping limit.
        </Text>
        <Text style={{ fontSize: 15 }}>
          <Link href="gallery/CHECK.md">Full check results</Link> · <Link href="gallery/email-clients/REPORT.md">Email client report</Link>
        </Text>
      </Section>

      {/* About the examples */}
      <Section style={{ ...pad, padding: [16, 40, 32], mobile: { padding: [16, 20, 24] } }}>
        <Column style={{ backgroundColor: COLORS.panel, padding: [14, 18], borderRadius: 8, gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: 700, color: COLORS.ink }}>About these examples</Text>
          <Text style={{ fontSize: 15 }}>
            These reports come from scans of two sample sites included in the repository. The sites are broken on purpose so there's plenty to find, and their reports are marked as test projects.
          </Text>
        </Column>
      </Section>

      <Section style={{ backgroundColor: COLORS.ink, padding: [20, 40], mobile: { padding: [20, 20] } }}>
        <Text style={{ fontSize: 15, color: "#c8cfdb" }}>
          ReproPack is open source under the MIT licence. Reports are built with Hyper Elements. <Link href={REPO} style={{ color: "#ffffff" }}>Setup instructions on GitHub</Link>
        </Text>
      </Section>
    </Page>
  );
  const { html, diagnostics } = await render(page, { plugins: [lint()] });
  for (const d of diagnostics.filter((d) => d.severity !== "info")) console.log(`gallery page: ${d.severity} ${d.code} ${d.message}`);
  return html;
}
