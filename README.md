# ReproPack

**Application diagnostics and engineering handoff.** ReproPack runs a real, bounded, non-destructive browser scan of a site you are authorised to test, takes in frontend and backend telemetry you connect, groups the evidence into explainable issues, and hands each issue over as an **Email, a web Page, a printable PDF and an image card**: four [Hyper Elements](https://github.com/hyper-elements/hyper-elements) templates rendered from one canonical issue record. Two more templates, **`repropack.TriageNote`** and **`repropack.ResolutionNote`**, let an engineer or an AI agent write the handoff inside guardrails it cannot break, and a resolution is only accepted after a real re-scan stops observing the issue.

![One issue record rendered by Hyper Elements as an engineering report page, an incident email, a printable PDF and an issue card](docs/hero.png)

Built for the Hyper Elements Template Challenge (November 2026).

**Quickest way to review:** the [rendered gallery](https://datwebguy.github.io/repropack/) (GitHub Pages, also in this repo at [`docs/index.html`](docs/index.html)) opens every output from a real build: 21 issues, each as Email, Page, PDF and card, the verified handoff loop, the guardrail demo and the email-client previews. Nothing to install. Then read [`docs/gallery/CHECK.md`](docs/gallery/CHECK.md): **0 errors, 0 warnings, 0 notes across all 84 outputs; 315/315 facts re-read independently from the files; 13 of 13 guardrail fills behaved as expected; 22 email-client previews (light and dark), none flagged.**

![20-second tour: projects, the issue list with keyboard navigation and command palette, a backend error span correlated with browser findings, and one record rendered as Email, Document and Canvas](docs/demo.gif)

> **What is real and what is synthetic.** Every finding comes from a real Chromium scan, real HTTP responses, real SDK events from real browser sessions and real OpenTelemetry exports. The *targets* are two deliberately defective test sites bundled in [`fixtures/`](fixtures/), and every project and report made from them is labelled **test fixture**. There is no seeded data: a fresh install is empty. [Full table below](#data-honesty-observed-vs-synthetic).

---

## Six templates, one record

| Output | What it is | See it without installing |
|---|---|---|
| **`<Email>`** `repropack.IncidentEmail` | The operational update: severity, the affected route, key evidence with its source and capture time, the next step, and one link back to the issue. Plain-text version included. Checked by the email-clients plugin on every render. | [rendered](docs/gallery/instrumented-rp-3/email.html) · [text](docs/gallery/instrumented-rp-3/email.txt) · [clients](docs/gallery/email-clients/) |
| **`<Page>`** `repropack.ReportPage` | The full engineering report: record table, a **severity scale and an activity strip drawn with `<Svg>`** (every source event on its observed time span, one lane per source), then nine approved section blocks: observed vs expected, evidence, timeline, reproduction, missing information, suggestions, related findings, assessment, sources and limitations. | [rendered](docs/gallery/instrumented-rp-3/page.html) |
| **`<Document>`** `repropack.ReportDocument`, A4 and Letter | The printable handoff. Hyper Elements does not flow content across pages, so the template paginates itself and `document/overflow` is a required rule. Rendered by `renderPdf()` with bundled fonts; the same Svg vectors as the page. | [PDF](docs/gallery/instrumented-rp-3/report.pdf) |
| **`<Canvas>`** `repropack.IssueCard`, 1200×630 | A glanceable card for an issue tracker or chat: title as fitted text, the route, the activity strip, confidence, basis and counts. Measured rules `image/overflow`, `image/glyph`, `image/fit` are required and checked before drawing. | [PNG](docs/gallery/instrumented-rp-3/card.png) |
| **`template()`** `repropack.TriageNote` | The decision note an engineer or **an AI agent** sends to the owning team, from the issue page or the API. Issue id, title and severity are locked from the record. The writer picks a decision (`prop.choice`), owner and date, and writes the analysis in a `field.slot()` that takes only `Heading`, `Text`, `List`, `Link` (one heading, three links at most), with no styles and no links outside ReproPack. It always says who wrote the analysis. | [triage note](docs/gallery/notes/triage-note.html) |
| **`template()`** `repropack.ResolutionNote` | Announces a resolution. The template requires the verifying scan id (`^scn_[a-f0-9]{16}$`) and, for "fixed", the release or commit; the server only builds it when that scan ran after the issue was last seen and did not observe it. Shares one locked frame and rule set with TriageNote (`note-frame.tsx`). | [resolution note](docs/gallery/notes/resolution-note.html) · [guardrails](docs/gallery/CHECK.md) |

[![The canonical record rendered as the Canvas card](docs/gallery/instrumented-rp-3/card.png)](docs/gallery/instrumented-rp-3/page.html)

*The card above is RP-3 from the instrumented test site: the same TypeError observed by the scanner and by the frontend SDK in four browser sessions, grouped into one issue across sources.*

## The handoff loop, verified

A finding is not "fixed" because someone says so. In the gallery build (and in the app):

1. The scanner observes an uncaught TypeError on the test site. ReproPack groups it into an issue with evidence.
2. A triage note (`repropack.TriageNote`) assigns an owner and moves the issue to *investigating*.
3. A resolution citing the scan that found the error is **refused**: that scan ran before the issue was last seen.
4. The fix is deployed to the test site and a **real re-scan** runs. It no longer observes the exception.
5. Only now is the resolution note (`repropack.ResolutionNote`) accepted; the issue becomes *resolved*. A new matching event would reopen it.

![The resolution dialog refusing to proceed until a newer scan exists](docs/screenshots/14-resolution-refused-until-rescan.png)

## Why Hyper Elements is essential here

- **One record, four roots, consistent facts.** `buildReportViewModel()` turns stored rows into a `ReportViewModel`; typed adapters feed each template. Tests compare the facts every format received, and generate all four outputs for every issue of a real scan.
- **Validation that refuses wrong output.** Typed fields (`pattern`, `maxLength`, `prop.choice`, `prop.number` ranges), `prop.blocks()` with nine approved section types, `links.domains` locked to the ReproPack host, required lint rules (`lang`, `title`/`preview-text`, `heading-order`, `link-text`, `contrast`, `alt-text`) and required core rules. A report that breaks a rule is not rendered.
- **Vectors in every medium.** The activity strip and severity scale use `<Svg>`, `<Rect>`, `<Line>` and `<Circle>`, which `render()`, `renderPdf()` and `renderImage()` draw identically.
- **Guardrails for agents.** `field.slot()` with an element allowlist, `styles: "none"`, `count`, link-domain rules and lint make it safe to let an agent write the triage analysis (`template/slot-element`, `template/slot-style`, `template/slot-count`, `template/link-domain`, `email/lint-link-text`, `template/value`, `template/required`).
- **Email-client QA.** `emailClients()` runs on every email render; `renderInEmailClients()` writes [22 previews, light and dark](docs/gallery/email-clients/REPORT.md), whose findings are read in Chromium; the build fails on any flagged problem or on an email over Gmail's 102 KB clipping limit.
- **Built for agents.** Each template's `describe()` is published as JSON ([TriageNote](docs/gallery/templates/repropack.TriageNote.describe.json), [ResolutionNote](docs/gallery/templates/repropack.ResolutionNote.describe.json)) and each report has an `outline()` text file, so an agent can fill and review without a browser.
- **Independently verified.** The build reads every output back with tools other than Hyper Elements (pdftotext for the PDF, plain reads of the HTML and text, the PNG header) and compares it with the record: 315 of 315 checks pass.
- **Even the hero image** at the top of this README is a Hyper Elements `<Canvas>` composed from real screenshots of the four outputs.

## The application

The templates are the output of a working product: a scanner, telemetry intake, an issue engine and a web app (React, Tailwind CSS, Radix UI primitives in the shadcn/ui style, TanStack Table, cmdk, Lucide).

| Project overview | Issue list (sortable, `j`/`k`, `⌘K`) |
|---|---|
| ![](docs/screenshots/02-project-overview.png) | ![](docs/screenshots/03-issues.png) |
| **Browser and backend findings, correlated (dark mode)** | **Report viewer with per-format checks** |
| ![](docs/screenshots/dark-issue-correlated.png) | ![](docs/screenshots/11-report-document.png) |
| **Issue with its handoff notes** | **Command palette** |
| ![](docs/screenshots/15-issue-with-notes.png) | ![](docs/screenshots/13-command-palette.png) |

More: [scan coverage](docs/screenshots/04-scan-results.png) · [issue detail](docs/screenshots/05-issue-detail.png) · [integrations](docs/screenshots/08-integrations.png).

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    SC["Scanner<br/>Playwright + axe-core<br/>SSRF-guarded, GET only"]
    SDK["Frontend SDK<br/>errors, failed requests"]
    OT["OpenTelemetry<br/>OTLP/HTTP JSON<br/>error spans and logs"]
  end
  subgraph Engine["Issue engine"]
    EV[("events + evidence<br/>source, method, time,<br/>redaction, sha256")]
    FP["exact fingerprint<br/>grouping"]
    AS["severity and confidence<br/>(separate, with factors)"]
    CO["correlation<br/>trace id, or path within 120 s"]
  end
  VM["ReportViewModel<br/>one canonical record"]
  subgraph HE["Hyper Elements"]
    E["Email"]
    P["Page"]
    D["Document / PDF"]
    C["Canvas / PNG"]
    T["TriageNote and ResolutionNote<br/>guarded handoff notes"]
  end
  SC & SDK & OT --> EV --> FP --> AS --> CO --> VM
  VM --> E & P & D & C
  VM -- "locked facts" --> T
```

```mermaid
flowchart LR
  A["Engineer or AI agent"] -- "decision, owner, date<br/>+ analysis slot" --> K{"TriageNote.check()"}
  R["ReproPack record"] -- "issue id, title, severity (locked)" --> K
  K -- valid --> H["render(): the note,<br/>labelled with its author"]
  K -- invalid --> X["refused with the exact code"]
```

| Who | Can | Can never |
|---|---|---|
| **The scanner** | Visit up to 25 same-origin pages (GET), read the DOM, console and network, run axe-core, take screenshots | Submit forms, log in, send POST/PUT/PATCH/DELETE (blocked in the network layer), reach private or internal addresses, follow logout/delete/payment routes |
| **The issue engine** | Group by exact fingerprint, rank with documented rules, link by trace id or path and time | Merge by "similar text", call a link causal, invent an affected-user count or a root cause |
| **An agent writing a note** | Choose a decision, owner, date; write the analysis with `Heading`, `Text`, `List`, `Link`; resolve an issue a later scan no longer observes | Change the issue facts, style the text, add images or HTML, link outside ReproPack, use "click here", hide that an agent wrote it, resolve without a verifying scan |

Design records: [`TECHNICAL_DECISIONS.md`](docs/TECHNICAL_DECISIONS.md) · [`DATA_PROVENANCE.md`](docs/DATA_PROVENANCE.md) · [`SEVERITY_AND_CONFIDENCE.md`](docs/SEVERITY_AND_CONFIDENCE.md) · [`HYPER_ELEMENTS.md`](docs/HYPER_ELEMENTS.md) · [`SECURITY.md`](docs/SECURITY.md) · [`OPEN_SOURCE_RESEARCH.md`](docs/OPEN_SOURCE_RESEARCH.md) · [`INTEGRATION_REGISTER.md`](docs/INTEGRATION_REGISTER.md) · [`PRODUCT_RESEARCH.md`](docs/PRODUCT_RESEARCH.md)

## Data honesty: observed vs synthetic

| Real | Synthetic or simulated |
|---|---|
| Every scan: headless Chromium against real HTTP servers, with real console, network, DOM, axe-core and performance observations | **The two target sites** in `fixtures/` are defective on purpose (broken links, a 500 page, a failing API, an uncaught exception, missing alt text, overflow) and are labelled "test fixture" everywhere |
| SDK events: the real `public/repropack.js` running in real browser sessions | The browser sessions are scripted (Playwright), not real users; they are counted as anonymous sessions, never as users |
| OpenTelemetry: real OTLP/HTTP JSON exports posted to ReproPack's `/v1/traces` | The "backend" is the test site's own handler exporting its 503 as an error span |
| Grouping, severity, confidence and correlation computed by the engine | The "agent" in the guardrail demo is a script submitting fixed values; no AI model is called. The "fix" in the handoff loop is a switch in the test site |
| All 84 outputs rendered and checked by Hyper Elements 0.5.2, then re-read by independent tools | Email-client previews are Hyper Elements' client simulations, not sends to real inboxes |
| | The `example` each template must declare is marked synthetic in [`templates/example.ts`](src/server/reports/templates/example.ts) and is never stored |

## Run it locally

Node.js 22+ (tested on 22.23.5). Playwright's Chromium (`npx playwright-core install chromium` if you have none). ffmpeg only for `demo-gif`.

```bash
npm install
npm run build                       # web client
REPROPACK_ADMIN_PASSWORD='choose-one' REPROPACK_PUBLIC_URL=https://your-host npm start
# open http://127.0.0.1:8787, sign in, create a project for a site you own, Run scan
```

Development: `npm run dev` (API :8787, web :5173; a password is printed when none is set; open `http://repropack.localhost:5173`). All variables: [`.env.example`](.env.example).

| Command | What it does |
|---|---|
| `npm test` | 95 tests: SSRF and redaction, the scanner against a real browser, grouping/severity/correlation, telemetry intake, the API, all templates, the note guardrails, the verified handoff loop |
| `npm run templates:check` | `hyper-elements check` on the Page, Email, Document, TriageNote and ResolutionNote templates with `--max-warnings 0` |
| `npm run gallery` | The full real build: scans, browser sessions, OTLP exports, the handoff loop with a real re-scan, 4 outputs per issue, independent verification, guardrail demo, email QA, hero images, `docs/index.html` and `CHECK.md`. Exits 1 on any error, warning, failed check or flagged email preview |
| `npm run agent-demo` | The note guardrails on a real issue; writes `out/agent-demo/REPORT.md` |
| `npm run check` | Typecheck + template check + gallery |
| `npx tsx scripts/demo-fixture.ts` | Seeds a running local instance with the two test sites (set `REPROPACK_ALLOW_PRIVATE_TARGETS=1` on the server; loopback targets are refused otherwise) |
| `node scripts/ui-shots.mjs` / `node scripts/demo-gif.mjs` | Re-capture the screenshots and the GIF from a running instance |

> **Verified on 2026-11-29 (UTC), Node.js 22.23.5:** `npm run typecheck`: clean. `npm test`: **95 passed (95)** in 7 files. `npm run templates:check`: **5 designs: 0 errors, 0 warnings**. `npm run gallery`: **ReproPack build check passed** (21 issues, 84 outputs, 0 errors, 0 warnings, 0 notes; 315/315 independent checks; 13/13 guardrail fills; 22 email-client previews, 0 flagged; email 15 KB).

## Safety and privacy, briefly

Scans require a recorded authorisation confirmation; private, loopback, link-local and metadata addresses are refused at every hop with DNS pinning; scans are bounded (pages, depth, time) and honour robots.txt. Cookies, tokens, headers, bodies and form values are never collected; query strings and secret-shaped text are scrubbed before storage; evidence expires after 30 days. Details in [`docs/SECURITY.md`](docs/SECURITY.md).

## Known limitations

Single administrator account; no tracker/Slack/CI export yet (planned); scans see public pages only; performance values are single-run lab measurements; OTLP protobuf is not accepted; `node:sqlite` prints an experimental warning; `npm audit` reports a moderate fflate advisory reached through Hyper Elements' `satori` peer (see `docs/SECURITY.md`). In local development the report links use `http://`, which the email lint rule reports as one warning; set an `https` `REPROPACK_PUBLIC_URL` in production.

## Licence

MIT. Third-party notices: [`docs/OPEN_SOURCE_RESEARCH.md`](docs/OPEN_SOURCE_RESEARCH.md); font licences in `assets/fonts/`.
