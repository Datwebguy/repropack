# Scanning, Privacy and Security Requirements

## Authorised scanning only

ReproPack is for diagnosing websites and applications the user owns or
has explicit permission to test.

Before a scan: - Require an explicit authorisation confirmation. - Show
the exact target host and scan limits. - Restrict the scan to the
approved origin by default. - Make the scan user-initiated. - Record who
started it and when.

Do not provide arbitrary third-party scanning as an anonymous public
service.

## Safe scanner behaviour

The MVP scanner must be non-destructive.

-   Use ordinary page navigation and passive browser inspection.
-   Do not attempt authentication bypass.
-   Do not exploit vulnerabilities.
-   Do not fuzz endpoints.
-   Do not stress test or flood services.
-   Do not submit forms by default.
-   Do not click purchase, delete, logout, payment, or other
    state-changing actions.
-   Do not brute-force paths or credentials.
-   Use conservative concurrency and timeouts.
-   Enforce maximum page count and crawl depth.
-   Stop on repeated errors, rate limiting, or signs of instability.

## SSRF and network protections

A user-supplied URL is untrusted input.

The scanner service must: - Allow only HTTP and HTTPS. - Reject
localhost, loopback, link-local, private, reserved and internal network
addresses. - Resolve DNS and validate every resolved address. - Re-check
redirects and every navigation target. - Block redirects to internal
addresses. - Restrict ports to an explicit allowlist. - Prevent access
to cloud metadata endpoints. - Apply egress firewall rules where
possible. - Limit response size, download size, time and total
requests. - Avoid following links outside the approved origin unless the
user explicitly expands scope and confirms authorisation.

Do not rely on frontend validation for these protections. Enforce them
in the worker/network layer.

## Sensitive data handling

Do not collect by default: - Passwords. - Authentication tokens. -
Cookies. - Authorization headers. - Form field contents. - Payment
details. - Full request or response bodies. - Personal data unrelated to
the diagnostic event.

Scrub query parameters and known secret patterns. Redact evidence before
storage where possible.

Provide: - Data collection disclosure. - Retention policy. - Delete
project and evidence actions. - Opt-out for frontend telemetry. - Access
control for private reports.

## Evidence integrity

Every evidence item should record: - Capture source. - Capture time. -
Related scan/event. - URL or service. - Redaction state. - Hash or
stable storage reference where practical.

Never rewrite original evidence when generating a summary. Store
generated interpretations separately.

## Honest diagnostic language

Use labels consistently: - **Observed:** directly captured by the
scanner or telemetry. - **Correlated:** linked by a deterministic
matching rule. - **Inferred:** a hypothesis based on available
signals. - **Suggested:** a possible next investigation step. -
**Unknown:** the product lacks enough information. - **Not connected:**
the relevant integration is not configured.

Do not describe a suspected root cause as confirmed.

## Backend visibility

A public website scan does not provide private backend visibility.

Backend checks require one of: - Application instrumentation. -
OpenTelemetry traces, metrics or logs. - A supported monitoring
integration. - User-provided diagnostic exports.

The UI must state which source is connected and what it exposes. Do not
show fake backend coverage percentages.
