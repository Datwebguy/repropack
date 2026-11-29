# ReproPack Technical Architecture

## Architecture decision

Use a modular application with clear boundaries between scanning,
telemetry ingestion, issue processing, persistence, and report
rendering.

Do not add microservices unless the existing project requires them. A
modular monolith is sufficient for the MVP.

## Proposed modules

### Web application

Responsibilities: - Project management. - Scan configuration and
status. - Finding list and detail. - Evidence viewer. - Report preview
and export. - Integration settings.

### Scan worker

Responsibilities: - Validate and normalise target URL. - Enforce scan
scope. - Launch browser automation. - Crawl a bounded set of same-origin
pages. - Capture browser console and network events. - Run UI,
accessibility and performance checks. - Persist scan results.

### Telemetry ingestion

Responsibilities: - Accept frontend diagnostic events. - Accept selected
OpenTelemetry data or imported fixtures. - Validate payloads. - Scrub
sensitive values. - Attach project/environment metadata. - Preserve
source and timestamps.

### Issue processor

Responsibilities: - Normalise findings. - Calculate deterministic
fingerprints. - Group duplicates. - Correlate browser events with
telemetry where identifiers exist. - Assign severity using documented
rules. - Track evidence provenance. - Expose a canonical issue record.

### Report renderer

Responsibilities: - Load canonical issue data. - Map data into Hyper
Elements template values. - Check template values and design. - Render
Email, Page, Document and Canvas outputs. - Store or stream generated
artifacts.

## Suggested stack

Do not replace an existing working stack without a clear reason. If
starting from an empty repository, evaluate:

-   TypeScript.
-   React and the framework already chosen by the agent/user.
-   Playwright for browser automation.
-   axe-core for automated accessibility checks.
-   Lighthouse for performance and selected quality audits.
-   OpenTelemetry for backend telemetry interoperability.
-   SQLite or PostgreSQL for persistence, based on deployment needs.
-   Object storage or local development storage for screenshots and
    report artifacts.
-   Hyper Elements for the reporting templates and outputs.

Verify current versions and compatibility from official documentation
before installing.

## Data flow

``` text
Authorised project URL
        |
        v
Scan coordinator
        |
        v
Browser worker (Playwright)
        |
        +--> Page/navigation results
        +--> Console events
        +--> Network failures
        +--> Screenshots
        +--> Accessibility findings
        +--> Performance measurements
        |
        v
Normalisation and evidence store
        |
        +<-- Frontend SDK events
        |
        +<-- OpenTelemetry or imported telemetry
        |
        v
Issue grouping and correlation
        |
        v
Canonical issue record
        |
        +--> Dashboard
        |
        +--> Hyper Elements Email template
        +--> Hyper Elements Page template
        +--> Hyper Elements Document template
        +--> Hyper Elements Canvas template
```

## Canonical data model

Define types before building UI components.

### Project

-   `id`
-   `name`
-   `baseUrl`
-   `createdAt`
-   `authorisationConfirmedAt`
-   `scanConfig`
-   `environment`

### Scan

-   `id`
-   `projectId`
-   `status`
-   `startedAt`
-   `finishedAt`
-   `requestedBy`
-   `scope`
-   `pagesVisited`
-   `coverage`
-   `summary`
-   `limitations`

### Evidence

-   `id`
-   `projectId`
-   `scanId`
-   `sourceType`
-   `capturedAt`
-   `url`
-   `title`
-   `mimeType`
-   `storageRef`
-   `metadata`
-   `redactionState`

### DiagnosticEvent

-   `id`
-   `projectId`
-   `scanId`
-   `source`
-   `eventType`
-   `timestamp`
-   `environment`
-   `route`
-   `fingerprint`
-   `severity`
-   `message`
-   `metadata`
-   `evidenceIds`

### Issue

-   `id`
-   `projectId`
-   `fingerprint`
-   `title`
-   `category`
-   `severity`
-   `status`
-   `description`
-   `affectedRoutes`
-   `firstSeenAt`
-   `lastSeenAt`
-   `eventCount`
-   `affectedUserCount`
-   `confidence`
-   `verificationState`
-   `evidenceIds`
-   `reproductionSteps`
-   `expectedBehaviour`
-   `observedBehaviour`
-   `missingInformation`
-   `relatedIssueIds`
-   `owner`
-   `createdAt`
-   `updatedAt`

`affectedUserCount` must remain null unless user-level telemetry
supports a defensible count. Do not infer it from event count.

## Severity model

Use transparent, deterministic rules for the MVP.

Suggested dimensions: - User-facing impact. - Scope of affected
routes. - Frequency. - Failure of a critical user journey. -
Availability of a workaround. - Evidence confidence.

Keep severity separate from confidence. A critical-looking event with
weak evidence must show both facts.

Suggested severity labels: - Critical. - High. - Medium. - Low. -
Informational.

Document the exact rules. Avoid opaque AI-generated severity.

## Correlation rules

Start with deterministic matching: - Exact error fingerprint. - Same
project and environment. - Same route or service. - Time proximity. -
Shared request/trace ID when present.

Do not merge events solely because their text looks similar. Keep a link
to each original event and explain the grouping reason.

## API boundaries

Design API routes around product actions: - Create/list projects. -
Start/get scans. - List/get findings. - Update issue status. - Ingest
frontend events. - Ingest supported telemetry. - Generate report. -
Download report artifact.

Validate all inputs server-side. Add authentication and project
ownership checks before exposing private scan data.

## Persistence

Store structured records in a relational database. Store screenshots and
generated binary files separately, with metadata and access controls.

Never store secrets, cookies, authentication headers, or raw form
contents in diagnostic evidence by default.
