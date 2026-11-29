# ReproPack: Agent Handoff

You are the engineering agent responsible for planning and building
ReproPack. Treat this folder as the product source of truth.

## Product decision

Build ReproPack, an application diagnostics and engineering handoff
product.

**Product promise:** Find application problems, understand their impact,
preserve evidence, and produce reports engineers can act on.

ReproPack has three connected capabilities:

1.  **Detect:** inspect a website's UI and browser behaviour, and ingest
    frontend/backend telemetry when connected.
2.  **Understand:** group related findings, show severity and impact,
    preserve evidence, and distinguish verified facts from assumptions.
3.  **Report:** create a useful engineering handoff and render
    consistent outputs using Hyper Elements.

Do not reduce ReproPack to a bug-report form. Do not turn it into a full
observability platform in the first release. Build a focused, convincing
product workflow.

## Required first actions

Before writing application code:

1.  Read every Markdown file in this handoff.

2.  Inspect the current project directory and existing Git state.
    Preserve existing work.

3.  Read the current Hyper Elements repository and documentation links
    in `07_RESOURCES_AND_CHALLENGE.md`.

4.  Install the official Hyper Elements skill:

    ``` bash
    npx skills add hyper-elements/hyper-elements
    ```

5.  Install the relevant `brand-templates` skill as well if available:

    ``` bash
    npx skills add hyper-elements/hyper-elements --skill brand-templates
    ```

    Confirm the actual CLI syntax from the skill installer before
    relying on it. The repository README lists `hyper-elements`,
    `email-testing`, and `brand-templates` skills.

6.  Install `@hyper-elements/react` with React and React DOM using the
    package manager already present in the project. Do not upgrade
    unrelated dependencies.

7.  Read the installed package's:

    -   `node_modules/@hyper-elements/react/GUIDE.md`
    -   `node_modules/@hyper-elements/react/REFERENCE.md`
    -   `node_modules/@hyper-elements/react/package.json`

8.  Confirm the installed package version and use APIs from that
    installed version. The repository currently reports
    `@hyper-elements/react` 0.5.0, but verify at build time.

9.  Inspect the repository's `AGENTS.md`, `CONTRIBUTING.md`, `.nvmrc`,
    README, package structure, templates, examples, and relevant tests.
    Do not assume this handoff replaces the official instructions.

10. Produce a short implementation plan with file paths and dependency
    choices. Then begin implementation without asking the user to
    restate the brief.

## Non-negotiable Hyper Elements rules

-   Hyper Elements must be used meaningfully, not added as a token
    integration.
-   Use its template system for the core report deliverable.
-   A template has one root: `Email`, `Page`, `Document`, or `Canvas`.
-   Create separate format-specific templates that share the same issue
    data, brand tokens, and reusable components. Do not claim one
    template root switches among all four roots.
-   Use typed fields for structured values.
-   Prefer `prop.blocks()` for repeatable, approved sections such as
    findings, evidence items, and reproduction steps.
-   Use `field.slot()` only when genuinely necessary. Keep slot
    allowlists strict.
-   Define an example for every template.
-   Add template rules for valid links/domains, required content,
    accessibility/lint requirements, and layout constraints supported by
    the installed version.
-   Run the Hyper Elements check command and fix all errors before
    rendering.
-   Review warnings and `review` diagnostics. Do not hide or suppress
    them to get a green check.
-   Inspect `outline()` output.
-   Render and inspect every output.
-   Use the email client emulator for the email output.
-   Keep templates in reviewed source files. Treat values files as
    untrusted data. Never allow user-provided values to execute TSX or
    arbitrary code.

## Product boundaries

-   A public URL scan cannot inspect private server code, databases,
    private API internals, or server logs.
-   Deeper backend diagnosis requires a telemetry integration, SDK,
    trace/log ingestion, or uploaded diagnostic data.
-   Do not label sample telemetry as live telemetry.
-   Do not claim an issue is confirmed when the evidence only suggests
    it.
-   Do not invent stack traces, request IDs, reproduction steps, or root
    causes.
-   Keep the first release small enough to complete and demonstrate
    reliably.

## Working style

-   Inspect before changing.
-   Build in vertical slices that run.
-   Prefer real working checks over decorative dashboard metrics.
-   Avoid generic AI-generated SaaS styling. No emoji-based UI. No
    oversized cards, excessive gradients, decorative charts, or
    meaningless metrics.
-   Use a restrained developer-tool visual language: compact,
    information-dense, precise, keyboard-friendly, and consistent.
-   Use icons only where they improve scanning. Prefer a coherent
    open-source icon set already in the stack.
-   Do not copy another product's branding or interface. Study
    open-source developer tools for interaction patterns and information
    hierarchy.
-   Keep all claims and demo data honest.
-   Run tests and report exactly what passed, failed, or remains
    unimplemented.

## Definition of done

A user can enter an authorised website URL, run a real bounded scan,
inspect findings with evidence, and generate a useful engineering
report. The report templates are implemented with Hyper Elements,
validated, rendered, and documented. The public repository contains
complete source and clear reproduction instructions.
