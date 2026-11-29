# ReproPack Scope and Requirements

## Release objective

Deliver a reliable demonstration of the complete ReproPack workflow.
Prioritise a real website scan and a polished Hyper Elements report
system. Do not attempt to reproduce a full commercial observability
suite.

## MVP scope

### A. Project setup

-   Create a project with a name and base URL.
-   Require the user to confirm authorisation to scan the target.
-   Validate URL syntax.
-   Show scan scope, scan start time, and scan completion time.
-   Store scan history.

### B. Website scanner

Use a browser automation engine to inspect a bounded set of pages.

Minimum checks: - Page loads successfully. - Navigation links resolve. -
Images load. - Browser console errors are captured. - Failed network
requests are recorded. - Page title and basic metadata exist. -
Responsive overflow is checked at selected viewport sizes. - Basic
accessibility checks run. - Page performance measurements are recorded
where supported.

Controls: - Configurable maximum page count. - Configurable same-origin
crawl depth. - Request timeout and total scan timeout. - Conservative
concurrency. - No form submission by default. - No destructive
interactions. - No authentication bypass. - No exploit payloads,
fuzzing, or stress testing. - Exclude logout, delete, payment, purchase,
and other state-changing routes from automatic interaction. - Respect
robots and rate limits where appropriate, and clearly disclose the
scanner's behaviour.

### C. Finding model

Every finding must contain: - Stable ID. - Project ID. - Scan ID or
telemetry source. - Title. - Category. - Severity. - Status. - Affected
URL or service. - First seen and last seen. - Evidence references. -
Detection method. - Confidence. - Verification state. - Description. -
Reproduction steps, if captured. - Expected behaviour, if known. -
Observed behaviour. - Missing information. - Related events.

Do not fabricate values. Use `unknown`, `not collected`, or
`not connected` where data is unavailable.

### D. Frontend telemetry

For MVP, support one of: - A simple browser SDK that records uncaught
errors, unhandled promise rejections, and selected failed requests, with
user consent and privacy controls. - A clearly labelled fixture importer
if implementing a full SDK would threaten delivery.

If implementing an SDK: - Do not collect form values, passwords, tokens,
cookies, or request bodies by default. - Scrub query parameters and
personal data. - Provide an opt-out. - Document exactly what is
collected.

### E. Backend telemetry

A URL scanner cannot inspect backend internals.

For MVP, use one of: - An OpenTelemetry-compatible ingestion path for a
small set of traces, metrics, and logs. - A documented sample telemetry
importer, clearly labelled as demo data.

Do not build an entire tracing backend. Do not invent backend
visibility.

### F. Issue intelligence

-   Group exact duplicates and obvious repeats.
-   Correlate events by URL, time window, error signature, and
    trace/request identifiers when present.
-   Display why records were grouped.
-   Allow a user to split or merge groups.
-   Keep source events available.
-   Show confidence and evidence count.
-   Allow status updates: open, investigating, resolved, ignored.
-   Never silently discard source evidence.

### G. Reporting

Implement four distinct Hyper Elements templates: 1. Email incident
update. 2. Responsive web engineering report. 3. Printable engineering
report as Document/PDF. 4. Compact visual issue card as Canvas image.

All four templates use the same canonical issue data and shared brand
tokens. Each has its own root and layout.

The report must include: - Issue title and severity. - Project and
affected route/service. - Summary. - Evidence and timestamps. -
Reproduction steps, if known. - Known impact. - Missing information. -
Suggested next investigation steps, labelled as suggestions. - Report
generation time. - Source scan or telemetry references.

### H. Dashboard

Required screens: - Projects. - Project overview. - New scan. - Scan
results. - Issue list. - Issue detail. - Report generation and
preview. - Integrations/settings.

Do not fill the dashboard with fake charts. Show only metrics derived
from stored scans and events.

## Explicitly out of scope for MVP

-   Full application performance monitoring platform.
-   Full distributed tracing backend.
-   Database query profiling.
-   Source-code vulnerability scanning.
-   Penetration testing.
-   Automated exploitation.
-   Production incident paging/on-call.
-   Automatic code fixes or pull requests.
-   Complex team permissions and billing.
-   Broad multi-browser cloud infrastructure.
-   Unlimited crawling.
-   Claims of complete backend coverage from a URL alone.

## Acceptance criteria

### Scanner

-   A user can scan an authorised test website.
-   The scanner visits only the configured scope.
-   It records page failures, broken links/images, console errors,
    failed requests, and selected UI/accessibility/performance checks.
-   Every finding points to its source page and scan.
-   The UI reports the actual scan coverage and limitations.

### Issue intelligence

-   Findings persist after refresh.
-   Duplicate grouping is explainable.
-   Source evidence remains accessible.
-   Missing information is not invented.

### Reports

-   Four separate Hyper Elements templates exist.
-   Templates have typed fields and examples.
-   Templates validate successfully.
-   Every output is generated from the same issue record.
-   Output values are consistent across formats.
-   PDF and image outputs are visually inspected.
-   Email output is previewed with the Hyper Elements email-client
    tooling.

### Submission

-   Public repository.
-   Complete source.
-   README with Hyper Elements explanation.
-   Screenshots or short demo video.
-   Setup and reproduction steps.
-   Submission to the official challenge discussion category.
