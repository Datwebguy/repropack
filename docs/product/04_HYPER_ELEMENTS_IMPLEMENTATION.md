# Hyper Elements Implementation Contract

## Purpose

Hyper Elements is a core part of ReproPack's report-generation system.
The reporting templates must be reusable, validated, and genuinely
useful.

Official repository: https://github.com/hyper-elements/hyper-elements

Official documentation: https://www.hyperelements.dev/docs

## Required setup

Install using the package manager already in the project.

Base package:

``` bash
npm install @hyper-elements/react react react-dom
```

CLI:

``` bash
npm install -D @hyper-elements/cli
```

Additional packages only when needed:

``` bash
npm install @hyper-elements/lint
npm install @hyper-elements/email-clients
```

Document PDF and Canvas image rendering use optional peer dependencies.
Read the installed version's docs before adding them. Current official
template docs list `@react-pdf/renderer` for PDF and `satori` plus
`@resvg/resvg-js` for Canvas image rendering.

## Required agent workflow

1.  Install the official skill:

    ``` bash
    npx skills add hyper-elements/hyper-elements
    ```

2.  Read `node_modules/@hyper-elements/react/GUIDE.md`.

3.  Read `node_modules/@hyper-elements/react/REFERENCE.md`.

4.  Confirm the installed version in
    `node_modules/@hyper-elements/react/package.json`.

5.  Read the official template, field, slot/block, rules and CLI
    documentation.

6.  Build a small proof template and validate it before writing all
    templates.

7.  Create the four report templates.

8.  Run:

    ``` bash
    npx hyper-elements check <template-or-design-path> --json
    npx hyper-elements outline <design-file>
    npx hyper-elements render <design-file>
    ```

    Confirm exact command syntax with the installed CLI reference.

9.  Fix all errors. Review every warning and human-review diagnostic.

10. Inspect rendered outputs, not only successful exit codes.

11. Run email client previews for the email template.

## Four distinct templates

Create separate roots and template files:

### 1. Incident email

Root: `Email`

Purpose: - Notify a developer or team about a detected issue. - Keep
subject, preview text, issue summary, severity, affected route, evidence
link and next step clear. - Include plain-text output. - Include
accessible links and required language/preview metadata. - Do not send
email automatically in MVP. Render and preview it.

### 2. Engineering report page

Root: `Page`

Purpose: - Share a detailed issue report. - Present summary, evidence,
affected routes, timeline, reproduction steps, missing data and
suggested investigation. - Keep source references and timestamps
visible. - Use responsive layout and accessible heading order.

### 3. Printable engineering report

Root: `Document`

Purpose: - Produce a structured A4 engineering handoff PDF. - Include a
clear title, severity, metadata, evidence list, timeline, reproduction
steps and limitations. - Use page-safe layout and avoid clipping. -
Verify actual PDF output with sample data.

### 4. Issue summary card

Root: `Canvas`

Purpose: - Create a compact visual summary for sharing in an issue or
team channel. - Include title, severity, project, affected route, status
and short evidence summary. - Do not squeeze the entire report into the
image. - Use a declared format and validate text fit and overflow.

## Shared template data

All four templates consume the same canonical issue record or a
deterministic report view model derived from it.

Create a typed `ReportViewModel` adapter. Do not duplicate business
logic inside the templates.

Recommended data groups: - Report metadata. - Project identity. - Issue
identity and status. - Severity and confidence. - Summary. - Affected
routes/services. - Timeline. - Evidence items. - Reproduction steps. -
Expected and observed behaviour. - Missing information. - Suggested
investigation steps. - Source references and limitations.

Use the same IDs, timestamps, issue title, severity and facts in every
output.

## Template fields and content

Use typed fields for stable values. Use `prop.blocks()` for repeatable
content such as evidence entries, reproduction steps and timeline items.

Avoid broad unrestricted slots. If a slot is required, set the strictest
supported element and style allowlists.

Keep the template's fixed brand/layout elements in source-controlled
template code. The values passed into templates must be plain data, not
executable JSX from users or agents.

## Rules and checks

Use the rules supported by the installed version. Consider: - Required
fields. - Link domain allowlists where appropriate. - Valid URL
schemes. - Email lint rules for preview text, language, contrast, link
text and unsubscribe requirements when applicable to the email type. -
Page title and heading hierarchy. - Layout overflow. - Canvas image
overflow and text fit. - Image host and asset constraints when images
are included.

Do not add an unsubscribe link to an operational incident email unless
the delivery context requires it. Apply email lint rules appropriate to
the email's purpose.

## Template examples and tests

Each template must define a complete realistic `example`.

Test: - Critical issue with many evidence items. - Low severity issue
with minimal evidence. - Missing reproduction steps. - Unknown
affected-user count. - Long issue title. - Long route and service
names. - No screenshot available. - Multiple reproduction steps. -
Conflicting timestamps or missing telemetry. - Different status values.

The report must preserve unknown and missing values explicitly. Never
fill gaps with invented details.

## Versioning

Give each template a namespaced ID and semantic version. Bump the
template version when its contract changes. Follow the installed docs
for migrations.

## Email client testing

Use the Hyper Elements email-testing skill and
`@hyper-elements/email-clients` to preview the email output in supported
clients. Capture screenshots for the project README/demo.

## Important distinction

Hyper Elements handles template structure, validation and rendering. It
does not perform website scans, collect telemetry, group issues, store
application data, or send notifications. Those are ReproPack application
responsibilities.
