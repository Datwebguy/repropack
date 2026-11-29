# ReproPack

**Application diagnostics and engineering handoff.** ReproPack runs a real, bounded, non-destructive browser scan of a site you are authorised to test, ingests frontend and backend telemetry you connect, groups the evidence into explainable issues, and produces an engineering report as an **Email, a Page, a printable PDF and an image card**, all rendered by [Hyper Elements](https://github.com/hyper-elements/hyper-elements) from one canonical issue record.

Built for the Hyper Elements Template Challenge.

![Issue detail with evidence and provenance](docs/screenshots/05-issue-detail.png)

> **Honesty note.** Every finding in the screenshots comes from a real browser scan or real HTTP telemetry. The *targets* are two deliberately broken test sites bundled in `fixtures/`, and those projects are labelled **test fixture** in the UI and in every report format. ReproPack contains no seeded or fake production data: a fresh install is empty.

## What it does

1. **Create a project** with a URL and an explicit authorisation confirmation (recorded with who and when).
2. **Scan** (Playwright/Chromium, same origin, GET only): page status, broken links and images, console errors, uncaught exceptions, failed requests, accessibility (axe-core), performance timings, horizontal overflow at 375/768/1280 px, metadata. Screenshots and raw observations are kept as evidence.
3. **Connect telemetry** (optional): a small frontend SDK for real user browsers, and OTLP/HTTP JSON for backend error spans and logs.
4. **Issues**: events group by exact fingerprint; severity and confidence are computed separately with listed factors; related findings are linked only by shared trace id or same path within 120 s, and labelled *correlated*, never causal. Merge and split are manual and keep every source event.
5. **Report**: generate Email, Page, Document (PDF, A4/Letter) and Canvas (PNG/SVG) from the same record, with Hyper Elements' own checks shown per format.

What ReproPack will not do: see private server code, databases or logs from a URL; log in; submit forms; claim a root cause; invent affected-user counts (shown as *Not measured*).

| Project overview and data sources | Issue list |
|---|---|
| ![](docs/screenshots/07-sources-connected.png) | ![](docs/screenshots/03-issues.png) |

| Browser issue correlated with a backend error span | Scan coverage and limits |
|---|---|
| ![](docs/screenshots/06-issue-correlated.png) | ![](docs/screenshots/04-scan-results.png) |

## Hyper Elements usage

One `ReportViewModel` (built from stored rows) feeds **four separate templates, each with its own root**:

| Format | Template | Notes |
|---|---|---|
| Email | `src/server/reports/templates/email.tsx` (`Email`) | typed fields, link-domain rule, lint (`transactional`), email-client checks, plain text |
| Page | `.../page.tsx` (`Page`) | `prop.blocks()` sections, heading-order/contrast/title lint rules |
| Document | `.../document.tsx` (`Document`, A4 + Letter) | self-paginating; `document/overflow` required |
| Canvas | `.../canvas.tsx` (`Canvas` 1200x630) | fitted text; measured `image/overflow`, `image/glyph`, `image/fit` required |

| Page | Email (classic Outlook emulation) |
|---|---|
| ![](docs/screenshots/09-report-page.png) | ![](docs/screenshots/email-clients/outlook.png) |

| Document (PDF page 1) | Canvas card |
|---|---|
| ![](docs/screenshots/report-document-1.png) | ![](docs/screenshots/report-card.png) |

Details, every Hyper Elements feature used, and the constraints discovered are in [`docs/HYPER_ELEMENTS.md`](docs/HYPER_ELEMENTS.md). Validation commands and results are recorded there too.

## Run it

Hyper Elements agent skills (optional, for editing templates with an AI agent): `npx skills add hyper-elements/hyper-elements`.

Requirements: Node 22+ (built and tested on 22.23.5), npm, a Chromium build that Playwright can find (`npx playwright-core install chromium` if you have none).

```bash
npm install
cp .env.example .env            # optional; see the file for every variable
npm run build                   # builds the web client
REPROPACK_ADMIN_PASSWORD='choose-a-password' REPROPACK_PUBLIC_URL=http://127.0.0.1:8787 npm start
# open http://127.0.0.1:8787 and sign in
```

Development with hot reload: `npm run dev` (API on :8787, web on :5173; a development password is printed if none is set; open http://repropack.localhost:5173 so report links match).

Scan a real site: create a project, tick the authorisation box, **Run scan**. Private and loopback targets are refused by default.

### Reproduce the demo (real scans of the bundled test sites)

```bash
REPROPACK_ADMIN_PASSWORD=demo-password REPROPACK_ALLOW_PRIVATE_TARGETS=1 REPROPACK_PUBLIC_URL=http://127.0.0.1:8787 npm start &
REPROPACK_ADMIN_PASSWORD=demo-password npx tsx scripts/demo-fixture.ts   # scans the defective site, then drives a real browser against an SDK- and OTLP-instrumented one
REPROPACK_ADMIN_PASSWORD=demo-password node scripts/ui-shots.mjs        # re-captures the screenshots
```

### Connect telemetry

Project -> **Integrations** shows a copy-paste SDK snippet and OTLP environment variables with your ingest key (shown once). Only `application/json` OTLP is supported; protobuf gets HTTP 415.

## Tests and checks

```bash
npm run typecheck     # tsc --noEmit
npm test              # vitest: 87 tests in 5 files
npm run templates:check
```

Last full run (2026-11-29): typecheck clean; **87 passed (87)**: security/SSRF/redaction 25, scanner against a real browser 21, issue engine and telemetry 14, API 10, report templates and rendering 17. The scanner tests drive real Chromium against the synthetic test site; report tests render all four outputs for every issue of a real scan and compare facts across formats. Not covered by automation: the React UI (checked manually through screenshots), keyboard behaviour beyond the issue list, and any real-world third-party site.

## Documentation

[`docs/OPEN_SOURCE_RESEARCH.md`](docs/OPEN_SOURCE_RESEARCH.md) · [`docs/INTEGRATION_REGISTER.md`](docs/INTEGRATION_REGISTER.md) · [`docs/TECHNICAL_DECISIONS.md`](docs/TECHNICAL_DECISIONS.md) · [`docs/DATA_PROVENANCE.md`](docs/DATA_PROVENANCE.md) · [`docs/PRODUCT_RESEARCH.md`](docs/PRODUCT_RESEARCH.md) · [`docs/SEVERITY_AND_CONFIDENCE.md`](docs/SEVERITY_AND_CONFIDENCE.md) · [`docs/SECURITY.md`](docs/SECURITY.md) · [`docs/HYPER_ELEMENTS.md`](docs/HYPER_ELEMENTS.md)

## Known limitations

Single administrator account; no tracker/Slack/CI integrations yet (planned, see the register); no resumable scans; Lighthouse not integrated; scans see public pages only; performance values are single-run lab numbers; `node:sqlite` prints an experimental warning; `npm audit` reports a moderate fflate advisory reached through Hyper Elements' `satori` peer (see `docs/SECURITY.md`). Fixture data is synthetic by design.

## Licence

MIT (see `LICENSE`). Third-party notices: `docs/OPEN_SOURCE_RESEARCH.md`; font licences in `assets/fonts/`.
