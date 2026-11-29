# How ReproPack uses Hyper Elements

Hyper Elements (`@hyper-elements/react` 0.5.2) is the report engine. ReproPack scans, stores and groups; Hyper Elements turns one canonical issue record into four validated outputs. Nothing is rendered by hand-built HTML.

| Output | Template (`src/server/reports/templates/`) | Root | Id / version | Engine |
|---|---|---|---|---|
| Incident update email | `email.tsx` | `Email` | `repropack.IncidentEmail` 1.0.0 | `render()` (HTML + plain text) |
| Engineering report page | `page.tsx` | `Page` | `repropack.ReportPage` 1.0.0 | `render()` |
| Printable handoff | `document.tsx` | `Document` (A4 and Letter formats) | `repropack.ReportDocument` 1.0.0 | `renderPdf()` (`@react-pdf/renderer`) |
| Issue card image | `canvas.tsx` | `Canvas` 1200x630 (PNG at 2x, or SVG) | `repropack.IssueCard` 1.0.0 | `renderImage()` (`satori` + `resvg`) |
| Triage note (agent-safe) | `triage.tsx` | `Email` | `repropack.TriageNote` 1.1.0 | `render()`; analysis in a constrained `field.slot()` |
| Resolution note (agent-safe) | `resolution.tsx` | `Email` | `repropack.ResolutionNote` 1.0.0 | `render()`; requires the verifying scan id; shares `note-frame.tsx` |

## Data flow

stored issue/event/evidence rows -> `buildReportViewModel()` (`reports/build.ts`) -> `ReportViewModel` -> `toValues.ts` adapters -> `template.check(values)` -> snapshot -> `render` / `renderPdf` / `renderImage`. Template values are plain JSON; no user-supplied JSX is ever executed. Templates live in a folder listed under `hyperElements.templates` in `package.json`, as the docs recommend for trusted templates.

## Hyper Elements features used

- **Typed fields**: `prop.text` with `maxLength` and `pattern` (report id), `prop.choice` (severity, status, confidence, verification, target kind), `prop.number` with `min`/`integer`, `prop.link`, `prop.list`, `prop.object`.
- **Blocks**: `prop.blocks()` with nine approved section types (observed, evidence, timeline, reproduction, gaps, suggestions, related, assessment, provenance), shared by the Page and the Document. A block of an unknown type is refused (tested).
- **Rules**: `links.domains` limiting every link to the ReproPack host (a test proves a foreign link fails with `template/link-domain`); `root: { lang, previewText | title }`; required lint rules (`lang`, `preview-text`, `title`, `heading-order`, `link-text`, `contrast`, `alt-text`) via `@hyper-elements/lint`, with `kind: "transactional"` for the email so no unsubscribe link is demanded; required core rules (`layout/overflow`, `document/overflow`, and for the Canvas `image/overflow`, `image/glyph`, `image/fit`).
- **Formats**: Document `a4` and `letter`; Canvas `card`.
- **Fitted text**: the Canvas title and route use `fit={{ sizes, maxLines }}`; the measured rules are enforced by `layoutImage()` + `checkLayout()` before drawing.
- **Examples**: every template declares a complete example (marked synthetic in `templates/example.ts`).
- **Svg**: `ActivityStrip` (every source event on its time span, one lane per source) and `SeverityScale`, shared by Page, Document and Canvas (`shared.tsx`).
- **Slots**: `repropack.TriageNote` opens `field.slot({ allow: [Column, Heading, Text, List, ListItem, Link, Span], styles: "none", count: { Heading: { max: 1 }, Link: { max: 3 } } })`; `src/server/reports/agentDemo.tsx` proves 13 fills across both note templates (2 accepted, 11 refused with exact codes), and `tests/triage.test.ts` asserts them.
- **Gallery**: `docs/index.html` is itself a Hyper Elements `<Page>` (`scripts/gallery-page.tsx`), built by `npm run gallery` from real runs.
- **Themes**: one `defineTheme()` brand (`brand.ts`) shared by Email and Page.
- **Email clients**: `validate(snapshot, { plugins: [await emailClients()] })` on every email render, and `hyper-elements preview` for the screenshots in `docs/screenshots/email-clients/`.
- **Official skills and CLI**: `npx skills add hyper-elements/hyper-elements` (installs `hyper-elements`, `email-testing`, `brand-templates` into `.agents/skills/`); `hyper-elements check`, `outline`, `render` and `design new` were run.

## Constraints discovered while building (worth knowing)

1. Documents do not flow content across pages; the template paginates itself (D9) and relies on `document/overflow` as the safety net.
2. `links.domains` rejects `localhost`; a dotted host is required (`*.localhost` works locally).
3. Templates may only import files in the trusted folders; shared code (`src/shared/`, `reports/`) is listed too.
4. `fit` forbids an explicit `fontSize` on the same element.
5. A Canvas's measured rules show `not-run` after `check()` and pass only after `layoutImage()`; ReproPack measures before drawing and refuses to draw on failure.
6. The Canvas draws text as vector paths, so its text cannot be extracted from the SVG/PNG; tests compare the values the card received with the other formats instead.
7. Passing fonts to the CLI needs paths relative to the template; the app passes font bytes explicitly.

## Verification (run 2026-11-29)

```bash
npm run templates:check   # page, email, document, canvas, triage, resolution with --max-warnings 0
# 6 designs: 0 errors, 0 warnings, 0 skipped
npm run gallery           # 21 real issues x 4 formats: 0 errors, 0 warnings, 0 notes; 315/315 independent checks;
                          # 13/13 guardrail fills; 22 email-client previews (light and dark), 0 flagged
npx hyper-elements design new src/server/reports/templates/canvas.tsx -o out/designs/synthetic-card.values.json --values out/designs/card.json
npx hyper-elements check out/designs/synthetic-card.values.json     # 1 design: 0 errors, 0 warnings
npx hyper-elements render out/designs/synthetic-card.values.json --out out/rendered --scale 2
npx hyper-elements preview out/real/email.html --clients outlook,outlook-com,gmail,gmail-app,apple-mail,yahoo --screenshots --findings
# 1 email: 0 errors, 0 warnings (clients report removed/changed CSS such as border-radius in classic Outlook)
```

The `review` lines the CLI prints are each template's own guidance, listed for a person to judge; nothing was suppressed. Rendered outputs were inspected visually (screenshots in `docs/screenshots/`).
