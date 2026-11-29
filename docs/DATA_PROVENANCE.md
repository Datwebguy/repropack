# Data provenance

Rule: every finding, metric and report statement traces to a stored source, and the product shows which statements are observed, correlated, inferred, suggested or unknown. Nothing is hard-coded, and no sample rows are ever inserted into a production database.

## Where each kind of data comes from

| Data | Origin | Stored as | Distinguished by |
|---|---|---|---|
| Scan status, pages visited, coverage, limitations | The scanner's real execution state | `scans`, `scan_pages` rows written as the scan runs | `status` changes only from the runner; coverage is computed from what was visited/skipped |
| Browser findings (console, runtime, network, assets, links, metadata, a11y, layout, performance) | Direct browser observation during a scan | `events` (what happened) + `evidence` (the raw observation) | `source = scanner`, `evidence.method` names the API used (e.g. `playwright:page.on('pageerror')`), `capturedAt`, `scan_id` |
| Screenshots | `page.screenshot` during a scan | PNG file under `data/evidence/<scanId>/`, row with `sha256` | `kind = screenshot`, hash recorded |
| Frontend SDK events | A user's browser running `repropack.js` | `events` + `evidence` | `source = frontend-sdk`; SDK version and anonymous session id recorded |
| Backend error spans / logs | OTLP/HTTP JSON exported by a service the user instruments | `events` + `evidence` (allowlisted fields) | `source = otlp-trace/otlp-log`; trace id recorded |
| Issues | Deterministic grouping of events by fingerprint | `issues` rows recomputed from events | `groupingReason` explains the fingerprint; every event keeps its `issue_id` and is never deleted by grouping |
| Severity | Documented rules (`docs/SEVERITY_AND_CONFIDENCE.md`) applied to events | `severity` + `severity_factors` | Shown as **inferred** in the UI; factors listed |
| Confidence | Separate rules on evidence quality | `confidence` + `confidence_factors` | Never derived from severity |
| Related findings | Shared trace id, or same URL path within 120 s across different sources | `issue_links` | Relation is always `correlated`, with the reason text; never "caused by" |
| Reproduction steps | Derived from what the scanner actually did | `issues.reproduction_steps` | Empty (state "not captured") for telemetry-only issues |
| Affected users | Not measured by any current source | `affected_user_count = NULL` | Always unknown; `affected_session_count` is separate and only counts anonymous SDK sessions |
| Reports | The stored issue/event/evidence rows at generation time | `reports.view_model` (the canonical record) | Identical facts feed all four formats |

## Statement labels

Observed (collected), Correlated (deterministic link), Inferred (rule-based hypothesis, e.g. severity), Suggested (investigation step, prefixed "Suggestion (not a confirmed cause)"), Unknown (not collected), Unavailable (integration not connected), Unverified (not confirmed).

## Preventing fabricated records

1. There is no seed or demo data path in the server. The database starts empty.
2. Empty states say what is missing and what action is required.
3. Synthetic material is confined to `fixtures/` and `src/server/reports/templates/example.ts`. The latter exists only because Hyper Elements requires every template to declare an `example`; it is never stored or shown as a finding.
4. Tests use an in-memory database. `scripts/demo-fixture.ts` scans two deliberately defective local test sites and generates telemetry through real HTTP traffic from them; the resulting projects are stored with `target_kind = test-fixture` and labelled "test fixture" in the UI and in every report format.
5. Private/loopback scan targets are refused unless `REPROPACK_ALLOW_PRIVATE_TARGETS=1` is set explicitly (needed only to scan the local fixtures).

## Sensitive data

Not collected: cookies, tokens, authorization headers, form values, request/response bodies, user ids, IP addresses. Scrubbed before storage: URL query values and fragments, embedded credentials, bearer tokens, JWTs, API-key shapes, e-mail addresses, long digit runs, `password=`-style assignments (`src/server/security/redact.ts`, tested in `tests/security.test.ts`). Response headers are limited to an allowlist. axe results store selectors, not element HTML. Evidence is deleted after 30 days (per project) and immediately when a project is deleted.
