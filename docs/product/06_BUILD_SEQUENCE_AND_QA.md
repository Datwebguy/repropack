# ReproPack Build Sequence and QA

## Build sequence

Build in vertical slices. Keep the app runnable after each phase.

### Phase 0: Repository and framework audit

-   Inspect existing files, package manager, framework, routes, styling,
    database and test setup.
-   Preserve existing implementation.
-   Read the Hyper Elements repository instructions and installed
    package guide.
-   Record exact dependency versions.
-   Create or update project-level `AGENTS.md` with this product brief
    and Hyper Elements requirements.

Deliverable: short architecture plan and verified development commands.

### Phase 1: Product foundation

-   Project model.
-   Scan model.
-   Issue and evidence models.
-   Persistence.
-   Basic project setup screen.
-   Seed data clearly labelled as sample data.

Deliverable: user creates a project and sees its empty state.

### Phase 2: Real website scan

-   URL validation.
-   Authorisation confirmation.
-   SSRF protections.
-   Playwright worker.
-   Bounded same-origin crawl.
-   Broken link/image checks.
-   Console and network error capture.
-   Responsive checks.
-   Accessibility checks.
-   Basic performance measurements.

Deliverable: scan a controlled test site and persist real findings.

### Phase 3: Issue intelligence

-   Normalise findings.
-   Fingerprint duplicates.
-   Group related events.
-   Severity rules.
-   Evidence viewer.
-   Missing information and confidence.
-   Issue status changes.

Deliverable: useful issue detail page with provenance.

### Phase 4: Hyper Elements reporting

-   Create the shared report view model.
-   Implement Email template.
-   Implement Page template.
-   Implement Document template.
-   Implement Canvas template.
-   Add rules, examples and tests.
-   Validate, outline, render and inspect each output.
-   Run email client previews.

Deliverable: one issue generates four consistent outputs.

### Phase 5: Telemetry connection

-   Add frontend event ingestion or an explicitly labelled fixture
    importer.
-   Add a minimal OpenTelemetry-compatible sample path or labelled
    backend fixture.
-   Correlate telemetry with scan findings when IDs/timestamps support
    it.
-   Clearly show connected versus unavailable sources.

Deliverable: demonstrate how deeper frontend/backend evidence enriches a
website finding.

### Phase 6: Submission quality

-   Polish core screens.
-   Add empty/loading/error states.
-   Check keyboard navigation and responsive behaviour.
-   Add README.
-   Capture screenshots and a short demo.
-   Verify a clean install and reproduction steps.
-   Prepare GitHub Discussion submission.

## QA checklist

### Scanner tests

-   Invalid URL rejected.
-   Non-HTTP schemes rejected.
-   Localhost and private network targets blocked.
-   Redirect to private network blocked.
-   Cross-origin links not crawled by default.
-   Page limit enforced.
-   Timeout enforced.
-   Broken image captured.
-   Broken link captured.
-   Console error captured.
-   Failed request captured.
-   Scan can stop safely.
-   Scan status updates correctly.

### Issue tests

-   Same fingerprint groups predictably.
-   Different fingerprints remain separate.
-   Every grouped event remains accessible.
-   Missing values remain missing.
-   Severity and confidence remain separate.
-   Affected user count is absent when not measured.
-   Status changes persist.

### Hyper Elements tests

-   Each template has one correct root.
-   Each template has a valid example.
-   Fields reject invalid values.
-   Blocks enforce approved structures.
-   Links and domains follow the rules.
-   Layout checks pass.
-   Canvas text fits and does not overflow.
-   PDF pages do not clip content.
-   Email previews are inspected in supported clients.
-   All four outputs share the same source facts.

### Product tests

-   Empty project.
-   Project with no scan.
-   Scan in progress.
-   Scan failed.
-   Scan with zero findings.
-   Scan with many findings.
-   Issue with no screenshot.
-   Issue with no reproduction steps.
-   Backend telemetry not connected.
-   Backend telemetry fixture connected.
-   Report generated from incomplete evidence.

## Final report to user

At the end of implementation, report: - What was built. - Which checks
are real. - Which data is sample data. - Which Hyper Elements templates
exist. - Exact validation/test commands and results. - Known
limitations. - How to run the app. - Where the README, screenshots and
demo are located.

Never claim a test passed unless it was executed.
