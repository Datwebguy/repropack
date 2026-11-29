# Agent Instructions for ReproPack

Read all files in `docs/product/` before implementation.

## Product goal

Build ReproPack: an application diagnostics and engineering handoff
product. It detects website/UI issues, ingests connected
frontend/backend telemetry, organises evidence, and generates
engineering reports using Hyper Elements.

## Required behaviour

-   Inspect the existing repository before changing it.
-   Follow the existing framework, package manager and architecture
    unless there is a documented reason to change.
-   Read the installed Hyper Elements `GUIDE.md` and `REFERENCE.md`
    before writing any Hyper Elements code.
-   Install and use the official Hyper Elements skill.
-   Use separate `Email`, `Page`, `Document` and `Canvas` template
    roots.
-   Feed the templates from one canonical report view model.
-   Validate, outline, render and visually inspect every template.
-   Use real website checks for the scanner. Mark fixtures and simulated
    telemetry clearly.
-   Do not invent diagnostic evidence or root causes.
-   Require authorisation for scans and implement server-side SSRF
    protections.
-   Keep scanning non-destructive and bounded.
-   Do not collect secrets or sensitive form contents.
-   Do not overbuild a full observability platform for the MVP.
-   Avoid generic AI dashboard patterns, oversized cards, decorative
    metrics, emojis and gratuitous gradients.
-   Prefer a compact, precise developer-tool interface.
-   Add tests for scanner scope, SSRF controls, issue grouping, evidence
    provenance and template validation.

## Delivery

Work in small runnable increments. After each phase, run relevant tests
and report exact results. Do not claim completion for unimplemented or
untested features.

## Product documents

-   `docs/product/00_START_HERE.md`
-   `docs/product/01_PRODUCT_BRIEF.md`
-   `docs/product/02_SCOPE_AND_REQUIREMENTS.md`
-   `docs/product/03_TECHNICAL_ARCHITECTURE.md`
-   `docs/product/04_HYPER_ELEMENTS_IMPLEMENTATION.md`
-   `docs/product/05_SCANNING_PRIVACY_AND_SECURITY.md`
-   `docs/product/06_BUILD_SEQUENCE_AND_QA.md`
-   `docs/product/07_RESOURCES_AND_CHALLENGE.md`
