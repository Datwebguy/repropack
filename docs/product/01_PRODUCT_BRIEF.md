# ReproPack Product Brief

## One-line description

ReproPack detects application issues, organises the evidence, and turns
findings into engineering-ready reports.

## Product positioning

ReproPack is an application diagnostics and issue-handoff workspace for
developers, QA teams, agencies, and product teams.

It helps teams answer:

-   What is broken?
-   Where does it happen?
-   How severe is it for users?
-   What evidence supports the finding?
-   How can an engineer reproduce and investigate it?
-   What is known, missing, or still uncertain?

## The problem

Application problems often surface through fragmented signals:

-   A user reports a broken page without enough detail.
-   A QA tester records a visual defect but omits browser or device
    context.
-   A frontend exception appears in logs without a clear affected
    journey.
-   An API begins returning errors, but the frontend symptom is reported
    separately.
-   An engineer receives screenshots, copied console messages, and chat
    fragments with no unified record.

Teams spend time collecting context and reconstructing events before
they can investigate the underlying problem.

## The solution

ReproPack combines bounded website checks with connected application
telemetry and structured issue reporting.

It has three layers:

### 1. Detection

-   Public website inspection for authorised targets.
-   Browser-based page and interaction checks.
-   UI and responsive-layout checks.
-   Accessibility checks.
-   Performance measurements.
-   Frontend error ingestion.
-   Backend telemetry ingestion through an integration.

### 2. Issue intelligence

-   Group related events into issue records.
-   Show affected page, route, environment, browser and time.
-   Preserve screenshots, console output, network metadata and trace
    references where available.
-   Identify likely duplicates.
-   Rank issues using transparent severity criteria.
-   Separate verified evidence, inferred relationships and missing
    information.
-   Generate reproduction steps only when supported by captured evidence
    or user input.

### 3. Engineering handoff

Generate a complete report from one canonical issue record. The report
should include:

-   Summary.
-   Severity and user impact.
-   Affected environment and routes.
-   First seen and last seen timestamps.
-   Frequency and affected-user counts, only when measured.
-   Evidence references.
-   Reproduction steps.
-   Expected and observed behaviour, when known.
-   Related frontend/backend events.
-   Missing information.
-   Suggested investigation areas, clearly labelled as suggestions.
-   Current status and owner, when supplied.

## Target users

Primary: - Independent developers. - Small software teams. - QA
engineers. - Software agencies maintaining client websites.

Secondary: - Product managers who need a concise view of application
quality. - Support teams that need to pass reliable evidence to
engineering.

## Core user journey

1.  User creates a project.
2.  User enters a website URL and confirms they own or are authorised to
    test it.
3.  ReproPack runs a bounded, non-destructive browser scan.
4.  ReproPack displays findings with evidence and confidence.
5.  User opens a finding and reviews its details.
6.  User connects telemetry or imports sample diagnostic events for
    deeper correlation.
7.  User generates an engineering handoff.
8.  ReproPack renders a web report, PDF, email update and visual summary
    from the same canonical data.

## Differentiation

Do not claim that no competitors do monitoring, bug capture, or
reporting. Existing products are research references, not disqualifiers.

ReproPack's intended distinction is the workflow joining: - A first-pass
website check. - Evidence from browser and connected telemetry. -
Explicit confidence and evidence provenance. - Structured issue
grouping. - A reusable, validated engineering handoff generated through
Hyper Elements.

The product should prove this workflow in the demo rather than rely on
positioning language.

## Product principles

1.  Evidence before explanation.
2.  Clear separation between fact and inference.
3.  A finding should be actionable, not merely a score.
4.  Every issue needs a source and timestamp.
5.  One canonical record should feed all report formats.
6.  Users should understand what a scan did and did not inspect.
7.  Security and user consent are part of the product.
