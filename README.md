<div align="center">

# ReproPack

**Find what's broken on your site, and hand it to your engineers as a report they can act on.**

ReproPack scans a website the way a real browser does, collects the evidence, groups it into clear issues, and turns each issue into an email, a web report, a printable PDF and an image card. All four are built with [Hyper Elements](https://github.com/hyper-elements/hyper-elements).

[Watch the demo](https://youtu.be/UjFfrQfjkEU) &nbsp;·&nbsp; [Gallery](https://datwebguy.github.io/repropack/) &nbsp;·&nbsp; [Quick start](#quick-start) &nbsp;·&nbsp; [How to use it](#how-to-use-repropack) &nbsp;·&nbsp; [Hyper Elements](#how-repropack-uses-hyper-elements)

![One issue rendered as a web report, an incident email, a printable PDF and an image card](docs/hero.png)

</div>

---

## Contents

1. [What ReproPack does](#what-repropack-does)
2. [Watch the demo](#watch-the-demo)
3. [Quick start](#quick-start)
4. [How to use ReproPack](#how-to-use-repropack)
5. [The four reports](#the-four-reports)
6. [How ReproPack uses Hyper Elements](#how-repropack-uses-hyper-elements)
7. [How it works](#how-it-works)
8. [Quality checks](#quality-checks)
9. [Security and privacy](#security-and-privacy)
10. [Configuration](#configuration)
11. [Project structure](#project-structure)
12. [Limitations and roadmap](#limitations-and-roadmap)

---

## What ReproPack does

Bug reports usually arrive as a screenshot and a sentence. Engineers then spend time working out what happened, where, and whether it's still happening. ReproPack does that groundwork for them.

| Step | What happens |
|---|---|
| **Scan** | Opens your site in headless Chromium and visits up to 25 pages. It records console errors, failed requests, broken links and images, accessibility problems, layout overflow on phone, tablet and desktop, and page speed. |
| **Collect** | Optionally takes in errors from your users' browsers (a small script) and from your backend (OpenTelemetry). |
| **Understand** | Groups repeated problems into one issue, explains why, rates severity and confidence separately, and links related problems across sources. |
| **Hand off** | Turns any issue into an email, a web report, a PDF and an image card, all from the same record. |
| **Close the loop** | Engineers write triage and resolution notes. An issue can only be marked fixed after a new scan confirms the problem is gone. |

---

## Watch the demo

[![Watch the ReproPack demo on YouTube](https://img.youtube.com/vi/UjFfrQfjkEU/maxresdefault.jpg)](https://youtu.be/UjFfrQfjkEU)

**[Watch the 3-minute walkthrough on YouTube](https://youtu.be/UjFfrQfjkEU)**: how ReproPack scans a site, keeps the evidence for every problem, links browser and backend errors, and turns one issue into an email, a web report, a PDF and an image card.

Short on time? Here's the 20-second version:

![A short tour of ReproPack](docs/demo.gif)

The easiest way to look around without installing anything is the **[gallery](https://datwebguy.github.io/repropack/)**. It holds every report from a real build: 21 issues, each in all four formats, plus the email previewed in 22 email clients.

---

## Quick start

You need **Node.js 22 or newer**. The scanner uses Playwright's Chromium; if you don't have it, run `npx playwright-core install chromium` once.

**1. Install and build**

```bash
git clone https://github.com/Datwebguy/repropack.git
cd repropack
npm install
npm run build
```

**2. Start ReproPack with demo settings**

```bash
npm run demo:server
```

Open **http://127.0.0.1:8787** and sign in with the password **`demo`**.

**3. Load the demo data** (in a second terminal)

```bash
npm run demo:seed
```

This starts two small sample websites that ship with the repository and are broken on purpose, then scans them for real. After about a minute you'll see two projects with their issues. The sample sites run on your machine at ports 4010 and 4011.

> **Scanning your own site.** Stop the demo server, then start ReproPack normally with `REPROPACK_ADMIN_PASSWORD=your-password npm start`. Create a project with your site's address. The demo setting that allows local addresses is off in normal mode, so ReproPack refuses private and internal addresses.

---

## How to use ReproPack

### 1. Create a project

Click **New project**, give it a name and your site's address, choose how many pages to scan, and confirm that you own the site or have permission to test it. ReproPack records that confirmation with the project.

![Projects list](docs/screenshots/01-projects.png)

### 2. Run a scan

Open the project and click **Run scan**. The scan page updates live and shows exactly what was covered: pages visited, links checked, which pages were skipped and why, and what a scan of public pages cannot see.

![Scan results with coverage and limits](docs/screenshots/04-scan-results.png)

### 3. Review the issues

The **Issues** tab lists everything the scan found, sorted by severity. Filter by status, severity or category, or search. Use `j` and `k` to move through the list and `Enter` to open an issue. Press `⌘K` (or `Ctrl+K`) anywhere to search projects and issues.

![Issue list](docs/screenshots/03-issues.png)

### 4. Investigate an issue

Each issue page shows what was observed, the evidence behind it (screenshots, console output, network responses, accessibility results), how to reproduce it, and why it got its severity and confidence. Anything ReproPack doesn't know is listed under **Missing information**, not guessed.

![Issue detail](docs/screenshots/05-issue-detail.png)

When frontend or backend telemetry is connected, related problems are linked. Here a backend error is linked to the matching browser errors because they hit the same URL within seconds of each other:

![Backend error linked to browser errors](docs/screenshots/dark-issue-correlated.png)

### 5. Generate the report

Click **Generate report**. ReproPack renders the issue in all four formats and shows the check results for each. Download the email (HTML or plain text), the PDF (A4 or Letter) or the image card (PNG or SVG).

![Report viewer](docs/screenshots/11-report-document.png)

### 6. Triage it

Under **Handoff notes**, write a **triage note**: a decision, an owner, a due date and a short analysis. ReproPack turns it into an email for the team, assigns the owner and moves the issue to *investigating*.

![Issue with its handoff notes](docs/screenshots/15-issue-with-notes.png)

### 7. Confirm the fix

Once a fix is deployed, run a new scan, then write a **resolution note** that names that scan. ReproPack only accepts it if the scan ran after the issue was last seen and didn't find it again. If the problem comes back later, the issue reopens on its own.

![Resolution refused until a newer scan exists](docs/screenshots/14-resolution-refused-until-rescan.png)

### 8. Connect your app (optional)

The **Integrations** tab gives you two copy-and-paste setups:

- **Frontend script.** One `<script>` tag that reports JavaScript errors and failed requests from real visitors. It never sends cookies, form contents or request bodies, and visitors can opt out.
- **OpenTelemetry.** Three environment variables that point your services' error traces and logs at ReproPack.

![Integrations](docs/screenshots/08-integrations.png)

---

## The four reports

Every report is generated from the same issue record, so the facts always match across formats.

| Format | Best for | Example from the gallery |
|---|---|---|
| **Email** | Telling the team something broke | [Open the email](docs/gallery/instrumented-rp-3/email.html) |
| **Web page** | The full engineering write-up | [Open the report](docs/gallery/instrumented-rp-3/page.html) |
| **PDF** | Printing, attaching, or sharing outside the tool | [Open the PDF](docs/gallery/instrumented-rp-3/report.pdf) |
| **Image card** | Posting in a chat or an issue tracker | [Open the card](docs/gallery/instrumented-rp-3/card.png) |

Two more templates cover the handoff notes:

| Note | What it's for | Example |
|---|---|---|
| **Triage note** | Decision, owner and next step | [Open](docs/gallery/notes/triage-note.html) |
| **Resolution note** | Confirms a fix, citing the scan that proved it | [Open](docs/gallery/notes/resolution-note.html) |

---

## How ReproPack uses Hyper Elements

Hyper Elements does all of ReproPack's rendering. ReproPack collects and organises the data; Hyper Elements turns it into finished, checked output.

### Six templates, one record

- **Report templates.** `Email`, `Page`, `Document` and `Canvas`, each with its own root, all fed by one `ReportViewModel`.
- **Note templates.** `TriageNote` and `ResolutionNote` share one locked frame (`note-frame.tsx`).

The templates live in [`src/server/reports/templates`](src/server/reports/templates).

### Features used

| Feature | How ReproPack uses it |
|---|---|
| Typed fields | Issue ids must match a pattern, severity is a fixed choice, text has length limits |
| Blocks | Reports are built from nine approved section types (evidence, timeline, reproduction, and so on) |
| Slots | Notes accept written analysis, but only headings, paragraphs, lists and links, with no custom styling |
| Rules | Links may only point to ReproPack; lint rules check language, headings, link text and contrast; layout rules catch overflow |
| Svg | The severity scale and event timeline are drawn as vectors and look the same in the page, PDF and image |
| Fitted text | Long issue titles shrink to fit the image card |
| Formats | The PDF comes in A4 and Letter |
| Theme | One registered theme styles every format |
| Email clients | Every email is checked against email-client models and previewed in 22 clients, light and dark |
| `describe()` and `outline()` | Published for every template and report, so an AI agent can fill and review them without a browser |

### Safe for AI agents

An engineer or an AI agent can write the notes, but neither can break them. The issue facts are locked. Links can only point back to ReproPack, and the analysis can't be styled. A resolution must name the scan that proved the fix, and every note says who wrote it.

The build tests 13 sample fills against these rules: 2 valid and 11 deliberately wrong. Each wrong one is refused with the exact error code. [See the results](docs/gallery/CHECK.md).

---

## How it works

```mermaid
flowchart LR
  A[Website scan] --> D[(Evidence and events)]
  B[Frontend script] --> D
  C[OpenTelemetry] --> D
  D --> E[Group into issues]
  E --> F[Severity and confidence]
  F --> G[Link related issues]
  G --> H[Issue record]
  H --> I[Email]
  H --> J[Web page]
  H --> K[PDF]
  H --> L[Image card]
  H --> M[Triage and resolution notes]
```

- **Grouping.** Problems are grouped only when they're truly the same: same type, same rule and the same normalised details. Similar-looking text is never enough.
- **Severity and confidence.** Kept separate. Severity follows documented rules ([details](docs/SEVERITY_AND_CONFIDENCE.md)); confidence reflects how strong the evidence is.
- **Related issues.** Linked only when they share a trace id, or hit the same URL within two minutes from different sources. Links are shown as *related*, never as a proven cause.

---

## Quality checks

| Command | What it checks |
|---|---|
| `npm test` | 108 automated tests: security, the scanner against a real browser, grouping, telemetry, the API, every template, the notes and the fix-verification flow |
| `npm run templates:check` | Runs the official Hyper Elements checker on the templates with zero warnings allowed |
| `npm run gallery` | Rebuilds the gallery from scratch and verifies everything (below) |

The last full build produced:

- **84 reports** from 21 issues, with 0 errors, 0 warnings and 0 notes from Hyper Elements
- **315 of 315** facts confirmed by reading the files back with separate tools (PDF text extraction, plain text, image headers)
- **22 of 22** email-client previews with no problems; the email is 15 KB, well under Gmail's 102 KB limit
- **13 of 13** note fills behaving as expected

Full results: [docs/gallery/CHECK.md](docs/gallery/CHECK.md)

---

## Security and privacy

- ReproPack only scans sites you confirm you own or are allowed to test.
- Scans only read pages. They never submit forms, log in, or send requests that change data.
- Private, internal and cloud-metadata addresses are blocked, including through redirects.
- Cookies, passwords, tokens, form contents and request bodies are never collected. Query strings and secret-looking text are removed before anything is stored.
- Evidence is deleted after 30 days, or immediately when you delete a project.

More detail: [docs/SECURITY.md](docs/SECURITY.md)

---

## Configuration

Copy `.env.example` to `.env`, or set these in your environment.

| Variable | Purpose | Default |
|---|---|---|
| `REPROPACK_ADMIN_PASSWORD` | Sign-in password (required in production) | Generated and printed in development |
| `REPROPACK_PUBLIC_URL` | The address people use to reach ReproPack; report links point here | `http://repropack.localhost:5173` |
| `REPROPACK_DATA_DIR` | Where the database and screenshots are stored | `./data` |
| `REPROPACK_SESSION_SECRET` | Keeps sign-ins valid across restarts | Random on each start |
| `PORT`, `HOST` | Where the server listens | `8787`, `127.0.0.1` |
| `REPROPACK_ALLOW_PRIVATE_TARGETS` | Allows scanning local addresses. For the demo only | Off |

For day-to-day development, `npm run dev` starts the API and the web app with live reload.

---

## Project structure

```
src/
  server/
    scanner/      the browser scan: crawling, checks, evidence
    issues/       grouping, severity, confidence, related issues
    telemetry/    frontend script and OpenTelemetry intake
    reports/      the issue record and the Hyper Elements templates
    security/     address checks and data scrubbing
  web/            the web app (React, Tailwind, Radix UI)
public/           the frontend script your site loads
fixtures/         the two sample sites used by the demo and the tests
scripts/          demo, gallery build, screenshots
tests/            automated tests
docs/             gallery, screenshots and design notes
```

Design notes: [technical decisions](docs/TECHNICAL_DECISIONS.md) · [data provenance](docs/DATA_PROVENANCE.md) · [integrations](docs/INTEGRATION_REGISTER.md) · [open-source research](docs/OPEN_SOURCE_RESEARCH.md)

---

## Limitations and roadmap

**Current limitations**

- One administrator account; no teams or roles yet.
- Scans see public pages only. Backend problems need the OpenTelemetry connection.
- Performance numbers come from a single run, so they vary.
- OpenTelemetry data must be sent as JSON; protobuf isn't supported yet.

**Planned**

- Create GitHub, GitLab and Jira issues straight from a report
- Post the image card to Slack
- Run scans automatically after each deployment
- Team accounts and API tokens

---

## About the demo data

The gallery and screenshots come from real scans of the two sample sites in [`fixtures/`](fixtures/), which are broken on purpose so there's something to find. Their reports are marked as test projects. A fresh install starts empty.

## License

MIT. See [LICENSE](LICENSE).
