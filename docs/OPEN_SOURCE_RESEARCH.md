# Open-source research record

Research date: 2026-11-29. Sources: npm registry metadata (`npm view`), upstream licensing pages and READMEs read through web fetches, and the installed packages. **Limits of this record:** the GitHub API was not reachable from the build environment (access is scoped to this repository), so GitHub star counts, issue counts and commit cadence were **not** collected. "Maintenance" below means the npm registry's last-modified date and current version, which is a weaker signal than commit history. Where a licence was not independently confirmed in this session it says so.

Status labels: **Adopted** (in the product), **Reserved** (considered, deferred), **Rejected**, **Reference** (studied for patterns only), **Not evaluated** (named in the brief; no research done in this session).

## Adopted

| Project | Repository / docs | What it does | Licence | Registry state (2026-11-29) | Relevance and result |
|---|---|---|---|---|---|
| Hyper Elements (`@hyper-elements/react` 0.5.2, `cli` 0.3.3, `lint` 0.1.11, `email-clients` 0.5.3) | github.com/hyper-elements/hyper-elements, hyperelements.dev/docs | React components rendered to email HTML, page HTML, PDF and PNG/SVG; typed templates with fields, blocks, rules and checks | MIT | all modified 2026-11-19 | **Adopted: the report engine.** See `docs/HYPER_ELEMENTS.md`. Official skills (`hyper-elements`, `email-testing`, `brand-templates`) installed with `npx skills add`; `GUIDE.md`, `REFERENCE.md` and the docs' `llms-full.txt` were read before writing templates. |
| Playwright (`playwright-core` 1.63.0 pinned) | github.com/microsoft/playwright, playwright.dev | Browser automation: navigation, console/network events, screenshots, request interception | Apache-2.0 | npm latest is 1.65.1 (modified 2026-11-29); pinned to 1.63.0 to match the Chromium build (1243) preinstalled in the build environment | **Adopted: the scanner's browser.** Route interception is also the SSRF enforcement point for every browser request. Security note: runs a real browser against untrusted pages; scans never submit forms or send state-changing requests. |
| axe-core 4.14.1 | github.com/dequelabs/axe-core | Automated accessibility rules engine | MPL-2.0 (file-level copyleft) | modified 2026-11-23 | **Adopted: accessibility findings.** Used unmodified; its minified script is read from `node_modules` and injected into the scanned page at runtime. No axe source is copied or altered, so MPL obligations are not triggered. Results are labelled as partial coverage, not a conformance claim. |
| Hono 4.13.23 + `@hono/node-server` 2.1.11 | github.com/honojs/hono | Small web framework (routing, cookies, static) | MIT | modified 2026-11-26 / 2026-11-20 | **Adopted: HTTP API.** Minimal, typed, easy to test with `app.request()`. |
| React 19.3.1, React Router 7.18.7, Vite 8.4.0 | react.dev, vite.dev | UI, routing, build | MIT | modified 2026-11-24..26 | **Adopted: web client.** Hyper Elements is React-based, so the same toolchain serves both. |
| Zod 4.6.7 | github.com/colinhacks/zod | Runtime input validation | MIT | modified 2026-10-12 | **Adopted: API and ingest payload validation.** |
| `@react-pdf/renderer` 4.9.2 | github.com/diegomura/react-pdf | PDF engine used by Hyper Elements' `renderPdf()` | MIT | modified 2026-11-26 | **Adopted (required peer of Hyper Elements PDF output).** |
| `satori` 0.33.5 and `@resvg/resvg-js` 2.6.2 | github.com/vercel/satori, github.com/yisibl/resvg-js | Canvas to SVG to PNG (peers of Hyper Elements image output) | MPL-2.0 both | satori latest on npm is 0.63.2 (pinned by Hyper Elements peer range `^0.33.5`); resvg-js modified 2026-01-28 | **Adopted (required peers).** Unmodified. **Known advisory:** `npm audit` reports a moderate fflate DoS (GHSA-px8p-9vwx-vf98, malformed ZIP64) reachable through satori. ReproPack only feeds satori its own bundled font files, never user-supplied archives. The suggested fix is a downgrade to satori 0.32 that Hyper Elements' peer range does not allow, so it is left in place and disclosed. |
| Vitest 5.1.2, tsx, TypeScript 7.0.2, concurrently | vitest.dev | Tests, TS runner, type-check | MIT | current | Dev-only. |
| `@fontsource/inter`, `@fontsource/jetbrains-mono` | fontsource.org | Font files for the UI and for PDF/image rendering | OFL-1.1 (licence texts kept in `assets/fonts/`) | 5.3.0 | **Adopted.** WOFF (not WOFF2) files are required by the PDF and image engines. Licences are redistributed with the fonts. |
| Node's built-in `node:sqlite` | nodejs.org/api/sqlite.html | Embedded SQLite | Node.js licence | Node 22.23.5 | **Adopted: persistence.** Emits an "experimental" warning. Chosen to avoid a native build dependency. See `TECHNICAL_DECISIONS.md` D2. |

## Reserved

| Project | Why reserved |
|---|---|
| Lighthouse 13.6.0 (Apache-2.0, npm modified 2026-11-26) | Full audits would add depth, but they need their own Chrome session, throttling configuration and a large dependency tree. The scanner instead records Navigation Timing, paint, LCP and CLS directly via the browser's Performance APIs, with the measurement conditions stored beside each value. Lighthouse integration is a reasonable later milestone. **Not tested in this build.** |
| OpenTelemetry JS SDK (`@opentelemetry/api` 1.10.0, `sdk-node` 0.301.2; Apache-2.0) | ReproPack *receives* OTLP/HTTP JSON; it does not need the SDK. The SDK would matter if ReproPack instrumented itself. |
| Sentry's browser SDK (`@sentry/browser` 11.20.0, MIT) | A mature alternative to ReproPack's small SDK. Reserved: a Sentry-compatible ingest endpoint would be a larger integration (envelope parsing, DSN handling). |
| BackstopJS 6.3.25 (MIT) | Visual-regression screenshot diffing; needs a stored baseline workflow that the vertical slice does not have. |

## Rejected

| Project | Reason |
|---|---|
| pa11y 10.0.0 (LGPL-3.0-only per npm) | Wraps accessibility engines already available directly (axe-core). A stronger copyleft licence and an extra layer with no added capability. |
| Self-hosting Sentry as the backend | Sentry's web app code is licensed under FSL-1.1-Apache-2.0, which Sentry itself describes as not OSI-approved open source (open.sentry.io/licensing). Running it as a component would also turn ReproPack into a thin client of another product rather than a diagnostics workflow. |
| Embedding Grafana or OpenObserve | Both are AGPL-3.0 (Grafana: grafana.com/licensing; OpenObserve: AGPL-3.0 per a third-party comparison citing its LICENSE file). Network-copyleft obligations would attach to any deployment that embeds them. They are observability *backends*; ReproPack deliberately is not one. |

## Reference only (studied for workflow, not adopted)

- **SigNoz**: described by a third-party comparison as MIT outside its `ee/` and `cmd/enterprise/` directories, with a separate enterprise licence. Studied as the closest "OpenTelemetry-native" product shape; not adopted because ReproPack is not a telemetry store.
- **Jam, Marker.io, Usersnap, Userback**: studied as references for capture-and-report workflows; ReproPack is not a bug-capture widget, so none was adopted.

## Not evaluated in this session

Named in the brief but not researched here: Prometheus, Jaeger, GlitchTip, Highlight, Checkly, GitLab integrations, CI/CD platform integrations, visual-regression and broken-link tools other than BackstopJS. Their absence from this record means nothing about their quality. Licences for these were **not** verified.

## Licence obligations of the shipped repository

- ReproPack's own code is MIT (see `LICENSE`).
- MPL-2.0 dependencies (axe-core, satori, resvg-js) are used unmodified as installed packages.
- Font licences (OFL-1.1) are retained next to the font files.
